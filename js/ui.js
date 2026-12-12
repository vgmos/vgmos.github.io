// Navigation preserves history, page lifecycles, and a native-load fallback.
(function () {
  "use strict";

  var root = document.documentElement;
  var motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduce = motionPreference.matches;
  var navInFlight = false;
  var pendingNavigation = null;
  var activeNavigation = null;
  var mountedURL = new URL(window.location.href);
  var pageEntryMotion = null;
  var historyEntrySequence = 0;
  var prefetched = {};
  var pageStyleLoads = {};
  var fallbackNavigationTimer = 0;
  var fallbackNavigationUrl = null;
  var scrollSaveTimer = 0;
  var scrollSaveDelayMs = 250;
  var scriptHydrationSequence = 0;
  var pageController = startPage(document.querySelector("main.page-content"));

  var syncMotionPreference = function (event) {
    reduce = event.matches;
    setScrollRestoration();
    if (reduce) cancelPageEntryMotion();
  };
  if (motionPreference.addEventListener) motionPreference.addEventListener("change", syncMotionPreference);
  else if (motionPreference.addListener) motionPreference.addListener(syncMotionPreference);

  // Each <main> owns its listeners and in-flight work. Deferred page modules
  // read its signal at startup, before any asynchronous initialization.
  function startPage(main) {
    var controller = new AbortController();
    main.vgmosSignal = controller.signal;
    return controller;
  }

  function setScrollRestoration() {
    if ("scrollRestoration" in history) history.scrollRestoration = reduce ? "auto" : "manual";
  }
  setScrollRestoration();

  function currentScrollPosition() {
    return {
      x: window.pageXOffset || document.documentElement.scrollLeft || 0,
      y: window.pageYOffset || document.documentElement.scrollTop || 0
    };
  }

  function makeHistoryState(state, scroll) {
    var next = Object.assign({}, state);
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

  var entryScroll = scrollFromState(history.state);
  var initialScroll = reduce ? null : entryScroll;
  if (initialScroll) scrollToPosition(initialScroll);

  if ("onscrollend" in window) {
    window.addEventListener("scrollend", finishScroll, { passive: true });
  } else {
    window.addEventListener("scroll", scheduleScrollSave, { passive: true });
  }
  window.addEventListener("load", function () {
    if (reduce || !initialScroll || Math.abs((window.pageYOffset || document.documentElement.scrollTop || 0) - initialScroll.y) <= 4) return;
    scrollToPosition(initialScroll);
    saveCurrentScroll();
  });
  function saveDocumentScroll() {
    // During native history traversal WebKit can already expose the incoming entry.
    if (!reduce) flushScrollSave();
  }
  window.addEventListener("pagehide", saveDocumentScroll);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") saveDocumentScroll();
  });

  // Current navigation section
  var nav = document.querySelector(".site-nav");
  var header = nav && nav.closest(".site-header");
  var navLinks = nav ? Array.prototype.slice.call(nav.querySelectorAll(".page-link")) : [];
  var projectsLink = nav && nav.querySelector(".page-link--projects");
  var current = nav && nav.querySelector("[aria-current]");
  var projectIndex = null;
  var sectionSelection = null;
  var sectionFrame = 0;
  var nativeProjectFocusKey = "vgmos-projects-keyboard";

  function setCurrent(link) {
    if (link === current) return;
    current = link;
    navLinks.forEach(function (a) {
      var isCurrent = a === link;
      a.classList.toggle("page-link--active", isCurrent);
      if (isCurrent) a.setAttribute("aria-current", a === projectsLink ? "location" : "page");
      else a.removeAttribute("aria-current");
    });
  }

  function cleanPath(pathname) {
    return pathname.replace(/\/index\.html$/, "/");
  }

  function hashTarget(hash) {
    var id = (hash || "").replace(/^#/, "");
    try { id = decodeURIComponent(id); } catch (error) {}
    return id ? document.getElementById(id) : null;
  }

  function projectTargetForHash(hash) {
    var target = hashTarget(hash);
    return projectIndex && projectIndex.contains(target) ? target : null;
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

  function selectProjectIndex(target, position, scrolling) {
    sectionSelection = { target: target, position: position, scrolling: scrolling };
    setCurrent(projectsLink);
  }

  function syncCurrentFromLocation(restoreScroll) {
    if (projectIndex) {
      var target = projectTargetForHash(window.location.hash);
      var position = currentScrollPosition().y;
      if (target && (!restoreScroll || Math.abs(position - sectionScrollPosition(target)) <= 1)) {
        selectProjectIndex(target, position, false);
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
    // pushState skips the browser's native fragment reveal for closed disclosures.
    for (var parent = target; parent; parent = parent.parentElement) {
      if (parent.matches("details")) parent.open = true;
    }
    target.scrollIntoView({ behavior: "instant", block: "start" });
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

  function focusFirstProjectLink() {
    var link = projectIndex && projectIndex.querySelector(".list-item--project h3 a");
    if (!link) return false;
    link.focus({ preventScroll: true });
    return true;
  }

  function rememberNativeProjectFocus(keyboard) {
    try {
      if (keyboard) {
        var source = new URL(window.location.href);
        source.hash = "";
        window.sessionStorage.setItem(nativeProjectFocusKey, source.href);
      } else {
        window.sessionStorage.removeItem(nativeProjectFocusKey);
      }
    } catch (error) {}
  }

  function consumeNativeProjectFocus() {
    try {
      var source = window.sessionStorage.getItem(nativeProjectFocusKey);
      if (!source) return false;
      window.sessionStorage.removeItem(nativeProjectFocusKey);
      var entry = window.performance.getEntriesByType("navigation")[0];
      return source === document.referrer && (!entry || entry.type === "navigate");
    } catch (error) {
      return false;
    }
  }

  function focusNativeProjectIndex() {
    window.addEventListener("pageshow", function (event) {
      if (event.persisted) return;
      window.requestAnimationFrame(function () {
        // Native fragment placement resets focus before pageshow.
        if (window.location.hash === "#projects" &&
            (document.activeElement === document.body || document.activeElement === projectIndex)) {
          focusFirstProjectLink();
        }
      });
    }, { once: true });
  }

  function yieldNavigationToProjects() {
    cancelPageEntryMotion();
    if (!activeNavigation) return;
    pendingNavigation = null;
    if (!activeNavigation.committed) {
      activeNavigation.cancel();
      return;
    }
    // Home can already be mounted while its hydration promise is resolving.
    activeNavigation.projectsSelected = true;
    var main = projectIndex.closest("main.page-content");
    main.inert = false;
    main.removeAttribute("inert");
  }

  document.addEventListener("click", function (event) {
    var a = event.target && event.target.closest ? event.target.closest("a[data-scroll]") : null;
    if (!followsInSameTab(a, event) || a.origin !== window.location.origin ||
        cleanPath(a.pathname) !== cleanPath(window.location.pathname)) return;

    var target = projectTargetForHash(a.hash);
    if (!target) return;

    event.preventDefault();
    yieldNavigationToProjects();
    var position = sectionScrollPosition(target);
    var smooth = !reduce && Math.abs(currentScrollPosition().y - position) > 1;
    preserveHashInAddress(a, position);
    selectProjectIndex(target, position, smooth);
    if (event.detail === 0) focusFirstProjectLink();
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

  function copyAttributes(from, to) {
    for (const attr of from.attributes) to.setAttribute(attr.name, attr.value);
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

  function runMainScripts(main) {
    return Array.from(main.querySelectorAll('script:not([type]), script[type="module"], script[type="text/javascript"]')).reduce(function (ready, oldScript) {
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
      "meta[property='og:image']",
      "meta[property='article:published_time']",
      "meta[name='twitter:card']",
      "meta[property='twitter:title']",
      "meta[property='twitter:image']",
      "script[type='application/ld+json']"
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

  function cancelPageEntryMotion() {
    if (!pageEntryMotion) return;
    pageEntryMotion.cancel();
    pageEntryMotion = null;
  }

  function playPageEntryMotion(main, anchored) {
    if (reduce || document.hidden || typeof main.animate !== "function") return;
    var frames = anchored
      ? [{ opacity: 0.9 }, { opacity: 1 }]
      : [{ opacity: 0.86, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }];
    var motion = main.animate(frames, {
      duration: 180,
      easing: "cubic-bezier(0.22, 0.8, 0.3, 1)"
    });
    pageEntryMotion = motion;
    motion.addEventListener("finish", function () {
      if (pageEntryMotion === motion) pageEntryMotion = null;
    }, { once: true });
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
    sectionSelection = null;
    projectIndex = projectsLink && document.querySelector(".home-shell > section#projects");
  }

  function syncCurrentFromScroll() {
    var scrollRoot = document.scrollingElement;
    var position = scrollRoot.scrollTop;
    if (sectionSelection) {
      if (sectionSelection.scrolling || Math.abs(position - sectionSelection.position) <= 1) return;
      // Loading the article fonts or rotating a phone can move a selected anchor.
      if (Math.abs(position - sectionScrollPosition(sectionSelection.target)) <= 1) {
        sectionSelection.position = position;
        return;
      }
      sectionSelection = null;
    }

    if (!projectIndex || position <= 0) {
      setCurrent(null);
      return;
    }
    var readingLine = Math.max(pageScrollPadding(), header.getBoundingClientRect().bottom) + 1;
    var top = projectIndex.getBoundingClientRect().top;
    // On a tall viewport the index can be visible before it can reach the header.
    var atBottom = position >= scrollRoot.scrollHeight - scrollRoot.clientHeight - 1;
    setCurrent(top <= readingLine || (atBottom && top < scrollRoot.clientHeight) ? projectsLink : null);
  }

  function queueCurrentFromScroll() {
    if (!projectIndex || sectionFrame || navInFlight) return;
    sectionFrame = window.requestAnimationFrame(function () {
      sectionFrame = 0;
      if (projectIndex && !navInFlight) syncCurrentFromScroll();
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
    mountedURL = url;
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
    pageController = startPage(replacementMain);
    document.dispatchEvent(new CustomEvent("vgmos:mainchange", { detail: { main: replacementMain } }));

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
      committed: false,
      projectsSelected: false,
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
    options
  ) {
    options = options || {};
    // Once a soft navigation has fallen back, finish with a native load. A
    // newer request may supersede its destination, but must not race the old
    // queued redirect or restart work before the native load.
    if (fallbackNavigationTimer) {
      fallbackNavigate(url, false);
      return;
    }
    cancelPageEntryMotion();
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
        destinationState: options.destinationState,
        hasDestinationState: !!options.hasDestinationState,
        freshReplace: !!options.freshReplace,
        focusProjects: !!options.focusProjects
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
    var fallbackStarted = false;
    var departingMain = document.querySelector("main.page-content");
    var keepHomeInteractive = projectIndex && departingMain && departingMain.contains(projectIndex);

    function unmountDepartingMain() {
      pageController.abort();
      if (departingMain) {
        departingMain.setAttribute("inert", "");
        departingMain.inert = true;
      }
    }

    // The home index and board remain usable while a destination is fetched.
    // Tools still release history-writing handlers before a traversal changes entries.
    if (!keepHomeInteractive) unmountDepartingMain();

    navigation.race(fetchDocument(url)).then(function (doc) {
      if (pendingNavigation) return Promise.reject(navigationSuperseded);
      if (!doc.querySelector("main.page-content")) {
        fallbackStarted = true;
        fallbackNavigate(url, !replaceHistory);
        return Promise.reject(navigationFallback);
      }

      return navigation.race(preparePageStyles(doc)).then(function (styles) {
        if (pendingNavigation) return Promise.reject(navigationSuperseded);
        expectedPageStyles = styles;
        if (keepHomeInteractive) unmountDepartingMain();

        var main = completeNavigation(
          url,
          doc,
          replaceHistory,
          restoreScroll,
          options.destinationState,
          !!options.hasDestinationState,
          !!options.freshReplace
        );
        if (!main) {
          fallbackStarted = true;
          fallbackNavigate(url, !replaceHistory);
          return Promise.reject(navigationFallback);
        }
        navigation.committed = true;
        ownsTransientEntry = !replaceHistory || !!options.freshReplace;
        if (ownsTransientEntry) {
          committedHistoryUrl = window.location.href;
          committedHistoryEntryId = history.state && history.state.softEntryId;
        }

        var hydrated = runMainScripts(main);
        if (restoreScroll && interruptedSectionScroll && !document.hidden) {
          // Let the interrupted smooth scroll's last frame finish before restoring history.
          hydrated = hydrated.then(function () {
            return new Promise(function (resolve) { window.requestAnimationFrame(resolve); });
          });
        }
        return navigation.race(hydrated).then(function () {
          finalizePageStyles(expectedPageStyles);
          if (restoreScroll && !navigation.projectsSelected) {
            scrollToPosition(restoreScroll);
            syncCurrentFromLocation(restoreScroll);
            saveCurrentScroll();
          }
          if (!pendingNavigation && main && main.isConnected) {
            main.inert = false;
            main.removeAttribute("inert");
            if (!navigation.projectsSelected) {
              // Figure scripts can change the height above a linked passage.
              var target = !restoreScroll && hashTarget(url.hash);
              if (target && main.contains(target) && !projectTargetForHash(url.hash)) {
                scrollToHash(url.hash);
                saveCurrentScroll();
              }
              if (target && main.contains(target) && target.hasAttribute("tabindex")) {
                target.focus({ preventScroll: true });
              } else if (!options.focusProjects || !focusFirstProjectLink()) {
                focusMain(main);
              }
              playPageEntryMotion(main, !!(restoreScroll || url.hash));
            }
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
          nextNavigation
        );
      } else if (!navigation.committed && departingMain && departingMain.isConnected) {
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
    if (a && a.closest(".project-contents") && followsInSameTab(a, event)) {
      flushScrollSave();
      return; // Native fragment navigation also sets the keyboard reading position.
    }
    if (reduce && a === projectsLink && followsInSameTab(a, event)) {
      rememberNativeProjectFocus(event.detail === 0);
      return;
    }
    var url = transitionableLink(a, event);
    if (!url) return;

    event.preventDefault();
    if (fallbackNavigationTimer) {
      fallbackNavigate(url, false);
      return;
    }
    flushScrollSave();
    softNavigate(url, false, null, { focusProjects: a === projectsLink && event.detail === 0 });
  });

  function prefetchFromEvent(event) {
    var link = event.target.closest?.("a[href]");
    if (link) prefetchLink(link);
  }
  document.addEventListener("pointerenter", prefetchFromEvent, true);
  document.addEventListener("focusin", prefetchFromEvent);
  document.addEventListener("touchstart", prefetchFromEvent, { passive: true });

  window.addEventListener("popstate", function (event) {
    var destinationState = Object.assign({}, event.state);
    var destination = new URL(window.location.href);
    var scroll = scrollFromState(destinationState);
    // Article section history shares one document, including the entry with no fragment.
    if (!navInFlight && destination.pathname === mountedURL.pathname &&
        destination.search === mountedURL.search && document.querySelector(".project-contents")) {
      if (!reduce && scroll) scrollToPosition(scroll);
      return;
    }
    softNavigate(
      destination,
      true,
      scroll,
      { destinationState: destinationState, hasDestinationState: true }
    );
  });

  setupScrollSpy();
  if (!reduce && !initialScroll && projectTargetForHash(window.location.hash)) scrollToHash(window.location.hash);
  syncCurrentFromLocation(entryScroll);
  if (consumeNativeProjectFocus() && window.location.hash === "#projects") focusNativeProjectIndex();
  if (!reduce) saveCurrentScroll();
})();
