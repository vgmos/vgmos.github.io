// Navigation preserves history, page lifecycles, and a native-load fallback.
(function () {
  "use strict";

  var root = document.documentElement;
  var motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduce = motionPreference.matches;
  var mathDelimiters = [
    { left: "$$", right: "$$", display: true },
    { left: "\\(", right: "\\)", display: false }
  ];
  var navInFlight = false;
  var pendingNavigation = null;
  var activeNavigation = null;
  var historyEntrySequence = 0;
  var prefetched = {};
  var pageStyleLoads = {};
  var fallbackNavigationTimer = 0;
  var fallbackNavigationUrl = null;
  var scrollSaveTimer = 0;
  var scrollSaveDelayMs = 250;
  var pageScopes = new WeakMap();
  var activePageScope = null;
  var scriptHydrationSequence = 0;
  var lifecycleBootstrap = window.vgmosPageLifecycle;
  var queuedPageCleanups = lifecycleBootstrap && Array.isArray(lifecycleBootstrap.queue)
    ? lifecycleBootstrap.queue.slice()
    : [];
  root.classList.add("js-on");

  var syncMotionPreference = function (event) { reduce = event.matches; };
  if (motionPreference.addEventListener) motionPreference.addEventListener("change", syncMotionPreference);
  else if (motionPreference.addListener) motionPreference.addListener(syncMotionPreference);

  // swapped-page lifecycle
  function mainForOwner(owner) {
    if (owner && owner.nodeType === 1) {
      if (owner.matches && owner.matches("main.page-content")) return owner;
      if (owner.closest) {
        var parentMain = owner.closest("main.page-content");
        if (parentMain) return parentMain;
      }
    }
    return activePageScope && activePageScope.main && activePageScope.main.isConnected
      ? activePageScope.main
      : document.querySelector("main.page-content");
  }

  function makePageScope(main) {
    var controller = new AbortController();
    var cleanups = [];
    var destroyed = false;
    var scope = {
      main: main,
      signal: controller.signal,
      onCleanup: function (cleanup) {
        if (typeof cleanup !== "function") return function () {};
        if (destroyed || controller.signal.aborted) {
          try { cleanup(); } catch (error) {}
          return function () {};
        }
        cleanups.push(cleanup);
        return function () {
          var index = cleanups.indexOf(cleanup);
          if (index >= 0) cleanups.splice(index, 1);
        };
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        controller.abort();
        cleanups.slice().reverse().forEach(function (cleanup) {
          try { cleanup(); } catch (error) {}
        });
        cleanups = [];
        if (activePageScope === scope) activePageScope = null;
      }
    };
    pageScopes.set(main, scope);
    return scope;
  }

  function pageScopeFor(owner) {
    var main = mainForOwner(owner);
    if (!main) return null;
    var scope = pageScopes.get(main);
    if (!scope) {
      if (!main.isConnected) return null;
      scope = makePageScope(main);
    }
    if (main.isConnected && !scope.signal.aborted) activePageScope = scope;
    return scope;
  }

  function registerPageCleanup(cleanup, owner) {
    var scope = pageScopeFor(owner);
    if (scope) return scope.onCleanup(cleanup);
    if (typeof cleanup === "function") {
      try { cleanup(); } catch (error) {}
    }
    return function () {};
  }

  window.vgmosPageLifecycle = {
    scope: pageScopeFor,
    register: registerPageCleanup
  };

  pageScopeFor(document.querySelector("main.page-content"));
  queuedPageCleanups.forEach(function (entry) {
    if (!entry || entry.cancelled) return;
    entry.unregister = registerPageCleanup(entry.cleanup, entry.owner);
  });
  queuedPageCleanups.length = 0;
  if (lifecycleBootstrap && Array.isArray(lifecycleBootstrap.queue)) {
    lifecycleBootstrap.queue.length = 0;
  }

  // colour theme
  var themeStorageKey = "vgmos-theme";
  var themeQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function readStoredTheme() {
    try {
      var stored = window.localStorage.getItem(themeStorageKey);
      return stored === "dark" || stored === "light" ? stored : null;
    } catch (error) {
      return null;
    }
  }

  function preferredTheme() {
    return themeQuery && themeQuery.matches ? "dark" : "light";
  }

  function updateThemeToggle(theme) {
    var isDark = theme === "dark";
    var label = isDark ? "Switch to light mode" : "Switch to dark mode";
    Array.prototype.slice.call(document.querySelectorAll(".theme-toggle")).forEach(function (button) {
      button.setAttribute("aria-pressed", isDark ? "true" : "false");
      button.setAttribute("aria-label", label);

      var labelNode = button.querySelector(".theme-toggle__label");
      if (labelNode) labelNode.textContent = label;
    });
  }

  function setTheme(theme, persist) {
    var next = theme === "dark" || theme === "light" ? theme : preferredTheme();
    root.setAttribute("data-theme", next);
    updateThemeToggle(next);

    try {
      document.dispatchEvent(new CustomEvent("vgmos:themechange", {
        detail: { theme: next, persisted: !!persist }
      }));
    } catch (error) {}

    if (!persist) return;
    try {
      window.localStorage.setItem(themeStorageKey, next);
    } catch (error) {}
  }

  setTheme(readStoredTheme() || preferredTheme(), false);

  document.addEventListener("click", function (event) {
    var button = event.target && event.target.closest ? event.target.closest(".theme-toggle") : null;
    if (!button) return;

    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    setTheme(next, true);

  });

  if (themeQuery) {
    var syncSystemTheme = function () {
      if (!readStoredTheme()) setTheme(preferredTheme(), false);
    };

    if (themeQuery.addEventListener) {
      themeQuery.addEventListener("change", syncSystemTheme);
    } else if (themeQuery.addListener) {
      themeQuery.addListener(syncSystemTheme);
    }
  }

  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  function currentScrollPosition() {
    return {
      x: window.pageXOffset || document.documentElement.scrollLeft || 0,
      y: window.pageYOffset || document.documentElement.scrollTop || 0
    };
  }

  function copyState(state) {
    var next = {};
    if (!state || typeof state !== "object") return next;
    Object.keys(state).forEach(function (key) {
      next[key] = state[key];
    });
    return next;
  }

  function makeHistoryState(state, scroll) {
    var next = copyState(state);
    next.soft = true;
    next.scroll = scroll || { x: 0, y: 0 };
    return next;
  }

  function nextSoftEntryId() {
    historyEntrySequence += 1;
    return "vgmos-" + Date.now().toString(36) + "-" + historyEntrySequence.toString(36);
  }

  function scrollFromState(state) {
    var scroll = state && state.scroll;
    if (!scroll || typeof scroll.y !== "number") return null;
    return {
      x: typeof scroll.x === "number" ? scroll.x : 0,
      y: scroll.y
    };
  }

  function scrollToPosition(scroll) {
    if (!scroll) return;
    window.scrollTo({
      top: Math.max(0, scroll.y),
      left: Math.max(0, scroll.x),
      behavior: "instant"
    });
  }

  function saveCurrentScroll() {
    if (!history.replaceState) return;
    try {
      history.replaceState(
        makeHistoryState(history.state, currentScrollPosition()),
        "",
        window.location.href
      );
    } catch (error) {}
  }

  function scheduleScrollSave() {
    if (navInFlight) return;
    if (scrollSaveTimer) {
      if (!sectionSelection || !sectionSelection.scrolling) return;
      window.clearTimeout(scrollSaveTimer);
    }
    scrollSaveTimer = window.setTimeout(finishScroll, scrollSaveDelayMs);
  }

  function flushScrollSave() {
    if (scrollSaveTimer) {
      window.clearTimeout(scrollSaveTimer);
      scrollSaveTimer = 0;
    }
    saveCurrentScroll();
  }

  function finishScroll() {
    if (navInFlight) return;
    if (sectionSelection && sectionSelection.scrolling) {
      sectionSelection.scrolling = false;
      syncCurrentFromScroll();
    }
    flushScrollSave();
  }

  var initialScroll = scrollFromState(history.state);
  if (initialScroll) scrollToPosition(initialScroll);

  if ("onscrollend" in window) {
    window.addEventListener("scrollend", finishScroll, { passive: true });
  } else {
    window.addEventListener("scroll", scheduleScrollSave, { passive: true });
  }
  window.addEventListener("load", function () {
    if (!initialScroll || Math.abs((window.pageYOffset || document.documentElement.scrollTop || 0) - initialScroll.y) <= 4) return;
    scrollToPosition(initialScroll);
    saveCurrentScroll();
  });
  window.addEventListener("pagehide", flushScrollSave);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flushScrollSave();
  });

  function hashOf(a) {
    var h = a.getAttribute("href") || "";
    var i = h.indexOf("#");
    return i >= 0 ? h.slice(i + 1) : "";
  }

  // Current navigation section
  var nav = document.querySelector(".site-nav");
  var header = nav && nav.closest(".site-header");
  var trigger = nav && nav.querySelector(".trigger");
  var navLinks = trigger ? Array.prototype.slice.call(trigger.querySelectorAll(".page-link")) : [];
  var current = navLinks.filter(function (a) { return a.classList.contains("page-link--active"); })[0] || null;
  var homeSections = [];
  var sectionSelection = null;
  var sectionFrame = 0;

  function setCurrent(link) {
    if (link === current) return;
    current = link;
    navLinks.forEach(function (a) {
      var isCurrent = a === link;
      a.classList.toggle("page-link--active", isCurrent);
      if (isCurrent) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });
  }

  function cleanPath(pathname) {
    return pathname.replace(/\/index\.html$/, "/");
  }

  function hashTarget(hash) {
    var id = (hash || "").replace(/^#/, "");
    var target = id ? document.getElementById(id) : null;
    if (target && target.classList.contains("anchor-compat")) return target.nextElementSibling;
    return target;
  }

  function homeSectionForHash(hash) {
    var target = hashTarget(hash);
    return homeSections.find(function (section) { return section.target === target; });
  }

  function pageScrollPadding() {
    return parseFloat(window.getComputedStyle(root).scrollPaddingTop) || 0;
  }

  function sectionScrollPosition(target) {
    var scrollRoot = document.scrollingElement;
    var margin = parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
    var top = target.getBoundingClientRect().top + scrollRoot.scrollTop - pageScrollPadding() - margin;
    return Math.max(0, Math.min(top, scrollRoot.scrollHeight - scrollRoot.clientHeight));
  }

  function selectSection(link, position, scrolling) {
    sectionSelection = { position: position, scrolling: scrolling };
    setCurrent(link);
  }

  function syncCurrentFromLocation(restoreScroll) {
    if (homeSections.length) {
      var section = homeSectionForHash(window.location.hash);
      var position = currentScrollPosition().y;
      if (section && (!restoreScroll || Math.abs(position - sectionScrollPosition(section.target)) <= 1)) {
        selectSection(section.link, position, false);
      } else {
        syncCurrentFromScroll();
      }
      return;
    }

    var main = document.querySelector("main[data-nav-section]");
    var active = main && navLinks.find(function (a) {
      return a.classList.contains("page-link--" + main.dataset.navSection);
    });
    setCurrent(active || null);
  }

  function scrollToHash(hash) {
    var target = hashTarget(hash);
    if (!target) return false;
    target.scrollIntoView({ behavior: "auto", block: "start" });
    return true;
  }

  function preserveHashInAddress(a, position) {
    if (!history.pushState) return;
    var next;
    try {
      next = new URL(a.href, window.location.href);
    } catch (error) {
      return;
    }
    if (!next.hash || next.hash === window.location.hash) return;
    flushScrollSave();
    history.pushState(
      makeHistoryState(null, { x: currentScrollPosition().x, y: position }),
      "",
      next.pathname + next.search + next.hash
    );
  }

  function followsInSameTab(a, event) {
    return a && !event.defaultPrevented && event.button === 0 &&
      !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey &&
      !a.hasAttribute("download") && (!a.target || a.target === "_self");
  }

  document.addEventListener("click", function (event) {
    var a = event.target && event.target.closest ? event.target.closest("a[data-scroll]") : null;
    if (!followsInSameTab(a, event) || a.origin !== window.location.origin ||
        cleanPath(a.pathname) !== cleanPath(window.location.pathname)) return;

    var section = homeSectionForHash(hashOf(a));
    if (!section) return;

    event.preventDefault();
    var position = sectionScrollPosition(section.target);
    var smooth = !reduce && Math.abs(currentScrollPosition().y - position) > 1;
    preserveHashInAddress(a, position);
    selectSection(section.link, position, smooth);
    if (event.detail === 0) {
      var heading = section.target.querySelector("h2");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    window.scrollTo({ top: position, behavior: smooth ? "smooth" : "auto" });
  });

  // Same-origin page navigation
  function transitionableLink(a, event) {
    if (reduce || !followsInSameTab(a, event)) return null;

    var url;
    try {
      url = new URL(a.href, window.location.href);
    } catch (error) {
      return null;
    }

    if (url.origin !== window.location.origin) return null;
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.pathname === window.location.pathname &&
        url.search === window.location.search &&
        url.hash) return null;
    if (url.href === window.location.href) return null;

    return url;
  }

  function fetchDocument(url) {
    var key = url.origin + url.pathname + url.search;
    if (!prefetched[key]) {
      prefetched[key] = window.fetch(key, {
        credentials: "same-origin",
        headers: { "Accept": "text/html" }
      }).then(function (response) {
        if (!response.ok) throw new Error("Navigation failed");
        var type = response.headers.get("content-type") || "";
        if (type.indexOf("text/html") === -1) throw new Error("Not an HTML page");
        return response.text();
      }).then(function (html) {
        return new DOMParser().parseFromString(html, "text/html");
      }).catch(function (error) {
        delete prefetched[key];
        throw error;
      });
    }
    return prefetched[key];
  }

  function pageNeedsNormalLoad(doc) {
    if (!doc || !doc.querySelector("main.page-content")) return true;
    return false;
  }

  function hasHeadAsset(tag, attr, value) {
    return Array.prototype.slice.call(document.head.querySelectorAll(tag)).some(function (node) {
      return node[attr] === value;
    });
  }

  function copyAttributes(from, to, skip) {
    Array.prototype.slice.call(from.attributes || []).forEach(function (attr) {
      if (!skip || skip.indexOf(attr.name) === -1) to.setAttribute(attr.name, attr.value);
    });
  }

  function ensureStylesheet(link) {
    if (!link || !link.href || hasHeadAsset("link", "href", link.href)) return;
    var next = document.createElement("link");
    copyAttributes(link, next);
    document.head.appendChild(next);
  }

  function pageStyleHrefs(doc) {
    return Array.prototype.slice.call(doc.querySelectorAll("link[data-vgmos-page-style][rel='stylesheet']"))
      .map(function (link) { return link.href; })
      .filter(function (href, index, hrefs) { return hrefs.indexOf(href) === index; });
  }

  function pageStyleNode(href) {
    return Array.prototype.slice.call(document.head.querySelectorAll("link[data-vgmos-page-style][rel='stylesheet']"))
      .filter(function (link) { return link.href === href; })[0] || null;
  }

  function pageStyleReady(link) {
    if (!link) return false;
    try {
      return !!link.sheet;
    } catch (error) {
      // A stylesheet whose rules are not inspectable can still be fully loaded.
      return true;
    }
  }

  function waitForPageStyle(source) {
    var href = source.href;
    var existing = pageStyleNode(href);
    var record = pageStyleLoads[href];

    if (record && (!record.node.isConnected || record.node !== existing)) {
      delete pageStyleLoads[href];
      record = null;
    }
    if (record) {
      if (record.status === "loading" && pageStyleReady(record.node)) record.resolve();
      return record.promise;
    }

    var node = existing;
    if (!node) {
      node = document.createElement("link");
      copyAttributes(source, node);
    }

    record = {
      node: node,
      status: pageStyleReady(node) ? "loaded" : "loading",
      promise: null,
      resolve: function () {},
      reject: function () {}
    };
    record.promise = new Promise(function (resolve, reject) {
      function cleanup() {
        node.removeEventListener("load", loaded);
        node.removeEventListener("error", failed);
      }
      function loaded() {
        if (record.status !== "loading") return;
        record.status = "loaded";
        cleanup();
        resolve();
      }
      function failed() {
        if (record.status !== "loading") return;
        record.status = "error";
        cleanup();
        if (pageStyleLoads[href] === record) delete pageStyleLoads[href];
        if (node.parentNode) node.parentNode.removeChild(node);
        reject(new Error("Page stylesheet failed to load"));
      }
      record.resolve = loaded;
      record.reject = failed;
      if (record.status === "loaded") resolve();
      else {
        node.addEventListener("load", loaded, { once: true });
        node.addEventListener("error", failed, { once: true });
      }
    });
    pageStyleLoads[href] = record;
    if (!existing) document.head.appendChild(node);
    return record.promise;
  }

  function preparePageStyles(doc) {
    var expected = pageStyleHrefs(doc);
    var loads = Array.prototype.slice.call(doc.querySelectorAll("link[data-vgmos-page-style][rel='stylesheet']"))
      .filter(function (link) { return !!link.href; })
      .map(waitForPageStyle);

    return Promise.all(loads).then(function () { return expected; });
  }

  function finalizePageStyles(expected) {
    var keep = expected || [];
    Array.prototype.slice.call(document.head.querySelectorAll("link[data-vgmos-page-style][rel='stylesheet']"))
      .forEach(function (link) {
        if (keep.indexOf(link.href) !== -1) return;
        var record = pageStyleLoads[link.href];
        if (record && record.node === link) {
          delete pageStyleLoads[link.href];
          if (record.status === "loading") record.reject();
        }
        if (link.parentNode) link.parentNode.removeChild(link);
      });
  }

  function ensureScript(script) {
    if (!script || !script.src || hasHeadAsset("script", "src", script.src)) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var next = document.createElement("script");
      copyAttributes(script, next, ["onload"]);
      next.async = false;
      next.onload = resolve;
      next.onerror = reject;
      document.head.appendChild(next);
    });
  }

  function waitForMathReady() {
    if (typeof window.renderMathInElement === "function") return Promise.resolve();
    return new Promise(function (resolve) {
      var tries = 0;
      var timer = window.setInterval(function () {
        tries += 1;
        if (typeof window.renderMathInElement === "function" || tries >= 40) {
          window.clearInterval(timer);
          resolve();
        }
      }, 50);
    });
  }

  function ensureMathAssets(doc) {
    if (!doc || !doc.querySelector("link[href*='katex'], script[src*='katex']")) {
      return Promise.resolve();
    }

    Array.prototype.slice.call(doc.querySelectorAll("link[href*='katex']")).forEach(ensureStylesheet);

    return Array.prototype.slice.call(doc.querySelectorAll("script[src*='katex'], script[src*='auto-render']"))
      .reduce(function (ready, script) {
        return ready.then(function () { return ensureScript(script); });
      }, Promise.resolve())
      .then(waitForMathReady);
  }

  var mathResizeBound = false;

  function updateMathOverflow(scope) {
    var container = scope && scope.querySelectorAll ? scope : document;
    Array.prototype.slice.call(container.querySelectorAll(".katex-display")).forEach(function (display) {
      if (display.scrollWidth > display.clientWidth + 1) display.tabIndex = 0;
      else display.removeAttribute("tabindex");
    });
  }

  function renderMath(main) {
    if (typeof window.renderMathInElement === "function") {
      try {
        window.renderMathInElement(main || document.body, {
          delimiters: mathDelimiters,
          throwOnError: false
        });
      } catch (error) {}
    }

    var update = function () { updateMathOverflow(main || document); };
    window.requestAnimationFrame(update);
    window.setTimeout(update, 250);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
    if (!mathResizeBound) {
      mathResizeBound = true;
      window.addEventListener("resize", function () {
        updateMathOverflow(document.querySelector("main.page-content") || document);
      }, { passive: true });
    }
  }

  function runMainScripts(main) {
    if (!main) return Promise.resolve();
    return Array.prototype.slice.call(main.querySelectorAll("script")).reduce(function (ready, oldScript) {
      return ready.then(function () {
        return new Promise(function (resolve, reject) {
          var next = document.createElement("script");
          var inlineModule = oldScript.type === "module" && !oldScript.src;
          var waitsForEvaluation = inlineModule || !!oldScript.src;
          var settled = false;
          var timeout = 0;
          var token = inlineModule ? "module-" + (++scriptHydrationSequence) : "";

          function finish(error) {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeout);
            if (inlineModule) window.removeEventListener("vgmos:inline-module-ready", moduleReady);
            if (error) reject(error);
            else resolve();
          }

          function moduleReady(event) {
            if (event.detail && event.detail.token === token) finish();
          }

          copyAttributes(oldScript, next);
          if (waitsForEvaluation) {
            next.addEventListener("load", function () { finish(); }, { once: true });
            next.addEventListener("error", function () {
              finish(new Error("Page script failed to load"));
            }, { once: true });
          }
          if (inlineModule) {
            window.addEventListener("vgmos:inline-module-ready", moduleReady);
            next.text = (oldScript.text || oldScript.textContent || "") +
              "\nwindow.dispatchEvent(new CustomEvent('vgmos:inline-module-ready',{detail:{token:" +
              JSON.stringify(token) + "}}));";
          } else {
            next.text = oldScript.text || oldScript.textContent || "";
          }
          if (waitsForEvaluation) {
            timeout = window.setTimeout(function () {
              finish(new Error("Page script hydration timed out"));
            }, 15000);
          }
          oldScript.replaceWith(next);
          if (!waitsForEvaluation) finish();
        });
      });
    }, Promise.resolve());
  }

  function hydratePage(doc, main) {
    return runMainScripts(main).then(function () {
      return ensureMathAssets(doc).catch(function () {});
    }).then(function () {
      renderMath(main);
    });
  }

  function dispatchMainLifecycle(name, main) {
    try {
      document.dispatchEvent(new CustomEvent(name, {
        detail: { main: main || null }
      }));
    } catch (error) {}
  }

  function syncHead(doc) {
    var nextTitle = doc.querySelector("title");
    if (nextTitle) document.title = nextTitle.textContent;

    [
      "meta[name='description']",
      "link[rel='canonical']",
      "meta[property='og:title']",
      "meta[property='og:description']",
      "meta[property='og:url']",
      "meta[property='og:type']",
      "meta[name='twitter:card']",
      "meta[property='twitter:title']"
    ].forEach(function (selector) {
      var currentNode = document.head.querySelector(selector);
      var nextNode = doc.head.querySelector(selector);
      if (currentNode && nextNode) currentNode.replaceWith(nextNode.cloneNode(true));
      else if (!currentNode && nextNode) document.head.appendChild(nextNode.cloneNode(true));
      else if (currentNode && !nextNode) currentNode.remove();
    });
  }

  function focusMain(main) {
    if (!main) return;
    main.setAttribute("tabindex", "-1");
    try {
      main.focus({ preventScroll: true });
    } catch (error) {
      main.focus();
    }
  }

  function fallbackNavigate(url, saveScroll) {
    if (saveScroll !== false) flushScrollSave();
    fallbackNavigationUrl = new URL(url.href);
    if (fallbackNavigationTimer) window.clearTimeout(fallbackNavigationTimer);
    fallbackNavigationTimer = window.setTimeout(function () {
      var destination = fallbackNavigationUrl;
      fallbackNavigationTimer = 0;
      fallbackNavigationUrl = null;
      if (destination) window.location.href = destination.href;
    }, 0);
  }

  function setupScrollSpy() {
    homeSections = [];
    sectionSelection = null;
    var home = document.querySelector(".home-shell");
    if (!home) return;

    navLinks.forEach(function (link) {
      var target = link.hasAttribute("data-scroll") && hashTarget(hashOf(link));
      if (target && home.contains(target)) homeSections.push({ link: link, target: target });
    });
  }

  function syncCurrentFromScroll() {
    var scrollRoot = document.scrollingElement;
    var position = scrollRoot.scrollTop;

    if (sectionSelection) {
      if (sectionSelection.scrolling || Math.abs(position - sectionSelection.position) <= 1) return;
      sectionSelection = null;
    }

    if (!homeSections.length || position <= 0) {
      setCurrent(null);
      return;
    }
    // The last section can be too close to the footer to reach the reading line.
    if (position >= scrollRoot.scrollHeight - scrollRoot.clientHeight - 1) {
      setCurrent(homeSections[homeSections.length - 1].link);
      return;
    }

    var readingLine = Math.max(pageScrollPadding(), header.getBoundingClientRect().bottom) + 1;
    var section = null;
    for (var index = homeSections.length - 1; index >= 0; index -= 1) {
      if (homeSections[index].target.getBoundingClientRect().top <= readingLine) {
        section = homeSections[index];
        break;
      }
    }
    setCurrent(section ? section.link : null);
  }

  function queueCurrentFromScroll() {
    if (!homeSections.length || sectionFrame || navInFlight) return;
    sectionFrame = window.requestAnimationFrame(function () {
      sectionFrame = 0;
      if (homeSections.length && !navInFlight) syncCurrentFromScroll();
    });
  }

  window.addEventListener("scroll", queueCurrentFromScroll, { passive: true });
  window.addEventListener("resize", queueCurrentFromScroll, { passive: true });

  function completeNavigation(
    url,
    doc,
    replaceHistory,
    restoreScroll,
    destinationState,
    hasDestinationState,
    freshReplace
  ) {
    var nextMain = doc.querySelector("main.page-content");
    var currentMain = document.querySelector("main.page-content");
    var historyUrl = url.href;
    var nextScroll = restoreScroll || { x: 0, y: 0 };

    if (!nextMain || !currentMain) return null;

    syncHead(doc);
    var replacementMain = nextMain.cloneNode(true);
    replacementMain.setAttribute("inert", "");
    replacementMain.inert = true;
    currentMain.replaceWith(replacementMain);
    if (replaceHistory) {
      var stateSource = freshReplace
        ? null
        : hasDestinationState ? destinationState : history.state;
      var replacedState = makeHistoryState(stateSource, nextScroll);
      if (freshReplace) replacedState.softEntryId = nextSoftEntryId();
      history.replaceState(replacedState, "", historyUrl);
    } else {
      var pushedState = makeHistoryState(null, nextScroll);
      pushedState.softEntryId = nextSoftEntryId();
      history.pushState(pushedState, "", historyUrl);
    }
    activePageScope = pageScopeFor(replacementMain);
    dispatchMainLifecycle("vgmos:mainchange", replacementMain);

    setupScrollSpy();
    if (restoreScroll) {
      scrollToPosition(restoreScroll);
    } else if (!scrollToHash(url.hash)) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
    syncCurrentFromLocation(restoreScroll);
    saveCurrentScroll();
    return replacementMain;
  }

  var navigationFallback = {};
  var navigationSuperseded = {};

  function makeNavigationAttempt() {
    var rejectCancellation;
    var cancelled = false;
    var cancellation = new Promise(function (_, reject) {
      rejectCancellation = reject;
    });

    return {
      cancel: function () {
        if (cancelled) return;
        cancelled = true;
        rejectCancellation(navigationSuperseded);
      },
      race: function (operation) {
        return Promise.race([operation, cancellation]);
      }
    };
  }

  function softNavigate(
    url,
    replaceHistory,
    restoreScroll,
    destinationState,
    hasDestinationState,
    freshReplace
  ) {
    // Once a soft navigation has fallen back, finish with a native load. A
    // newer request may supersede its destination, but must not race the old
    // queued redirect or restart work before the native load.
    if (fallbackNavigationTimer) {
      fallbackNavigate(url, false);
      return;
    }
    var interruptedSectionScroll = sectionSelection && sectionSelection.scrolling;
    if (interruptedSectionScroll) {
      sectionSelection.scrolling = false;
      scrollToPosition(currentScrollPosition());
    }
    if (replaceHistory) {
      if (scrollSaveTimer) {
        window.clearTimeout(scrollSaveTimer);
        scrollSaveTimer = 0;
      }
    } else {
      flushScrollSave();
    }
    if (navInFlight) {
      pendingNavigation = {
        url: new URL(url.href),
        replaceHistory: replaceHistory,
        restoreScroll: restoreScroll,
        destinationState: destinationState,
        hasDestinationState: !!hasDestinationState,
        freshReplace: !!freshReplace
      };
      // The address bar changes before popstate fires. Do not leave a Back or
      // Forward destination queued behind an earlier page's fetch or hydration:
      // stop awaiting that work and drain the newest
      // request immediately. The underlying promise may still settle, but its
      // stale continuation can no longer swap the document.
      if (activeNavigation) activeNavigation.cancel();
      return;
    }
    navInFlight = true;
    var navigation = makeNavigationAttempt();
    activeNavigation = navigation;

    var expectedPageStyles = [];
    var ownsTransientEntry = false;
    var committedHistoryUrl = null;
    var committedHistoryEntryId = null;
    var didSwapMain = false;
    var fallbackStarted = false;
    var departingMain = document.querySelector("main.page-content");
    dispatchMainLifecycle("vgmos:beforemainchange", departingMain);
    if (activePageScope) activePageScope.destroy();
    if (departingMain) {
      departingMain.setAttribute("inert", "");
      departingMain.inert = true;
    }

    navigation.race(fetchDocument(url)).then(function (doc) {
      if (pendingNavigation) return Promise.reject(navigationSuperseded);
      if (pageNeedsNormalLoad(doc)) {
        fallbackStarted = true;
        fallbackNavigate(url, !replaceHistory);
        return Promise.reject(navigationFallback);
      }

      return navigation.race(preparePageStyles(doc)).then(function (styles) {
        if (pendingNavigation) return Promise.reject(navigationSuperseded);
        expectedPageStyles = styles;

        var main = completeNavigation(
          url,
          doc,
          replaceHistory,
          restoreScroll,
          destinationState,
          !!hasDestinationState,
          !!freshReplace
        );
        if (!main) {
          fallbackStarted = true;
          fallbackNavigate(url, !replaceHistory);
          return Promise.reject(navigationFallback);
        }
        didSwapMain = true;
        ownsTransientEntry = !replaceHistory || !!freshReplace;
        if (ownsTransientEntry) {
          committedHistoryUrl = window.location.href;
          committedHistoryEntryId = history.state && history.state.softEntryId;
        }

        var hydrated = hydratePage(doc, main);
        if (restoreScroll && interruptedSectionScroll && !document.hidden) {
          // Let the interrupted smooth scroll's last frame finish before restoring history.
          hydrated = hydrated.then(function () {
            return new Promise(function (resolve) { window.requestAnimationFrame(resolve); });
          });
        }
        return navigation.race(hydrated).then(function () {
          finalizePageStyles(expectedPageStyles);
          if (restoreScroll) {
            scrollToPosition(restoreScroll);
            syncCurrentFromLocation(restoreScroll);
            saveCurrentScroll();
          }
          if (!pendingNavigation && main && main.isConnected) {
            main.inert = false;
            main.removeAttribute("inert");
            focusMain(main);
          }
        });
      });
    }).catch(function (error) {
      if (error !== navigationFallback && error !== navigationSuperseded) {
        if (pendingNavigation) error = navigationSuperseded;
        else {
          fallbackStarted = true;
          fallbackNavigate(url, !replaceHistory);
        }
      }
    }).then(function () {
      if (activeNavigation === navigation) activeNavigation = null;
      navInFlight = false;
      if (fallbackStarted) {
        pendingNavigation = null;
        return;
      }
      if (pendingNavigation) {
        var nextNavigation = pendingNavigation;
        pendingNavigation = null;
        var currentHistoryState = history.state;
        var stillOnCommittedEntry = ownsTransientEntry &&
          window.location.href === committedHistoryUrl &&
          currentHistoryState &&
          currentHistoryState.softEntryId === committedHistoryEntryId;
        if (stillOnCommittedEntry && !nextNavigation.replaceHistory) {
          nextNavigation.replaceHistory = true;
          nextNavigation.freshReplace = true;
          nextNavigation.destinationState = null;
          nextNavigation.hasDestinationState = false;
        }
        softNavigate(
          nextNavigation.url,
          nextNavigation.replaceHistory,
          nextNavigation.restoreScroll,
          nextNavigation.destinationState,
          nextNavigation.hasDestinationState,
          nextNavigation.freshReplace
        );
      } else if (!didSwapMain && departingMain && departingMain.isConnected) {
        departingMain.inert = false;
        departingMain.removeAttribute("inert");
      }
    });
  }

  window.vgmosNavigation = {
    navigate: function (href, options) {
      var url;
      try {
        url = new URL(href, window.location.href);
      } catch (error) {
        return false;
      }

      if (url.origin !== window.location.origin ||
          (url.protocol !== "http:" && url.protocol !== "https:")) {
        window.location.assign(url.href);
        return false;
      }
      if (fallbackNavigationTimer) {
        fallbackNavigate(url, false);
        return true;
      }
      if (url.href === window.location.href) return true;
      if (reduce) {
        window.location.assign(url.href);
        return true;
      }

      flushScrollSave();
      softNavigate(url, !!(options && options.replace), null);
      return true;
    }
  };

  function prefetchLink(a) {
    var url = transitionableLink(a, { defaultPrevented: false, button: 0 });
    if (!url) return;
    if (navigator.connection && navigator.connection.saveData) return;
    fetchDocument(url).catch(function () {});
  }

  document.addEventListener("click", function (event) {
    var a = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    var url = transitionableLink(a, event);
    if (!url) return;

    event.preventDefault();
    if (fallbackNavigationTimer) {
      fallbackNavigate(url, false);
      return;
    }
    flushScrollSave();
    softNavigate(url, false);
  });

  document.addEventListener("pointerenter", function (event) {
    var a = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (a) prefetchLink(a, event);
  }, true);
  document.addEventListener("focusin", function (event) {
    var a = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (a) prefetchLink(a, { defaultPrevented: false, button: 0 });
  });
  document.addEventListener("touchstart", function (event) {
    var a = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (a) prefetchLink(a, { defaultPrevented: false, button: 0 });
  }, { passive: true });

  window.addEventListener("popstate", function (event) {
    var destinationState = copyState(event.state);
    softNavigate(
      new URL(window.location.href),
      true,
      scrollFromState(destinationState),
      destinationState,
      true,
      false
    );
  });

  setupScrollSpy();
  if (!initialScroll && homeSectionForHash(window.location.hash)) scrollToHash(window.location.hash);
  syncCurrentFromLocation(initialScroll);
  saveCurrentScroll();
})();
