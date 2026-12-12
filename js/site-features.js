// Page media is remounted after soft navigation and leaves static figures usable without JavaScript.
(function () {
  "use strict";

  var root = document.documentElement;
  var boardAtRest = false;
  var pcbVisible = false;
  var copperLayerIndex = 0;

  function enhanceBoardTurntable(main, signal) {
    var figure = main.querySelector("[data-board-turntable]");
    if (!figure) return;

    var video = figure.querySelector("video[data-video-src]");
    var source = figure.querySelector("[data-board-link]");
    var picture = figure.querySelector("picture");
    var still = picture.querySelector("img");
    var angle = picture.querySelector("[data-board-angle]");
    var pcbButton = figure.querySelector("[data-board-pcb]");
    var boardButton = figure.querySelector("[data-board-return]");
    var copperControls = figure.querySelector("[data-board-copper-controls]");
    var layerSet = figure.querySelector("[data-board-layers]");
    var layerChoices = Array.prototype.slice.call(layerSet.querySelectorAll("input[type='radio']"));
    var copper = figure.querySelector("[data-board-copper]");
    var status = figure.querySelector("[data-board-pcb-status]");
    var canPlay = Boolean(video.canPlayType("video/mp4"));
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var observer = null;
    var inView = !window.IntersectionObserver;
    var playbackVersion = 0;
    var bufferTimer;
    var layerRequest = 0;
    var layerFades = new Set();
    var layerMarker = document.createElement("i");
    var markerMotion = null;
    layerMarker.className = "home-hero__layer-marker";
    layerMarker.setAttribute("aria-hidden", "true");

    if (motion.matches || !canPlay) boardAtRest = true;
    if (boardAtRest) angle.media = "not all";
    checkLayer(copperLayerIndex);

    function checkLayer(index) {
      var choice = layerChoices[index];
      choice.checked = true;
      layerChoices.forEach(function (input) {
        input.tabIndex = input.checked ? 0 : -1;
      });
      var label = choice.labels[0];
      if (layerMarker.parentElement === label) return;

      // Start from the visible position, including a transition interrupted by another selection.
      var canMove = layerMarker.isConnected && !copperControls.hidden && !document.hidden &&
        !motion.matches && typeof layerMarker.animate === "function";
      var from = canMove && layerMarker.getBoundingClientRect();
      if (markerMotion) markerMotion.cancel();
      label.appendChild(layerMarker);
      if (from && from.width) {
        var to = layerMarker.getBoundingClientRect();
        if (to.width) {
          var offset = "translate(" + (from.left - to.left) + "px, " + (from.top - to.top) + "px)";
          markerMotion = layerMarker.animate([
            { transform: offset + " scaleX(" + (from.width / to.width) + ")" },
            { transform: "none" }
          ], { duration: 215, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
        }
      }
    }

    function syncControls() {
      source.hidden = pcbVisible || canPlay;
      pcbButton.hidden = pcbVisible || !boardAtRest;
      copperControls.hidden = !pcbVisible;
      if (pcbVisible) picture.setAttribute("aria-hidden", "true");
      else picture.removeAttribute("aria-hidden");
    }

    function releaseVideo() {
      playbackVersion += 1;
      clearBufferTimer();
      video.pause();
      video.hidden = true;
      video.removeAttribute("data-board-frame");
      if (!video.hasAttribute("src")) return;
      video.removeAttribute("src");
      video.load();
    }

    function settleOnBoard() {
      boardAtRest = true;
      angle.media = "not all";
      releaseVideo();
      syncControls();
    }

    function clearBufferTimer() {
      window.clearTimeout(bufferTimer);
      bufferTimer = undefined;
    }

    function skipUnavailableVideo() {
      canPlay = false;
      settleOnBoard();
    }

    function watchBuffer() {
      // Keep the copper available even if a media request stops making progress.
      if (!boardAtRest && inView && !document.hidden && bufferTimer === undefined) {
        bufferTimer = window.setTimeout(skipUnavailableVideo, 3000);
      }
    }

    function playVideo() {
      var version = ++playbackVersion;
      video.hidden = false;
      if (!video.hasAttribute("src")) video.src = video.dataset.videoSrc;
      watchBuffer();
      video.play().catch(function (error) {
        if (signal.aborted || version !== playbackVersion || error.name === "AbortError") return;
        skipUnavailableVideo();
      });
    }

    function revealOverheadStill() {
      if (!video.ended || still.currentSrc !== still.src || !video.hasAttribute("data-board-frame")) return;
      var version = playbackVersion;
      var imageSource = still.currentSrc;
      still.decode().then(function () {
        if (!signal.aborted && version === playbackVersion && video.ended && still.currentSrc === imageSource) {
          video.removeAttribute("data-board-frame");
        }
      }, function () {});
    }

    function syncVisibility() {
      if (pcbVisible || !inView || document.hidden) {
        clearBufferTimer();
        video.pause();
      } else if (!boardAtRest && video.paused) {
        playVideo();
      }
    }

    function showCopper() {
      copper.removeAttribute("aria-busy");
      copper.removeAttribute("aria-hidden");
      figure.setAttribute("data-copper-visible", "");
    }

    function settleLayers() {
      if (markerMotion) markerMotion.cancel();
      markerMotion = null;
      layerFades.forEach(function (animation) { animation.cancel(); });
      layerFades.clear();
      if (copper.childElementCount > 1) copper.replaceChildren(copper.lastElementChild);
    }

    function presentLayer(image, index) {
      var previous = copper.lastElementChild;
      copperLayerIndex = index;
      if (previous && figure.hasAttribute("data-copper-visible") && !motion.matches && typeof image.animate === "function") {
        // A new selection can dissolve over an earlier one while it is still moving.
        previous.setAttribute("aria-hidden", "true");
        copper.appendChild(image);
        var animation = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
        layerFades.add(animation);
        animation.addEventListener("finish", function () {
          layerFades.delete(animation);
          while (image.previousElementSibling) image.previousElementSibling.remove();
        }, { signal: signal, once: true });
      } else {
        copper.replaceChildren(image);
      }
      showCopper();
    }

    function loadLayer() {
      var index = layerChoices.findIndex(function (choice) { return choice.checked; });
      checkLayer(index);
      var request = ++layerRequest;
      status.textContent = "";
      if (copper.firstElementChild && index === copperLayerIndex) {
        showCopper();
        return;
      }

      var choice = layerChoices[index];
      var image = new Image(960, 640);
      image.alt = choice.labels[0].textContent.trim() + " copper layer of the LT83402 evaluation board, viewed from above.";
      copper.setAttribute("aria-busy", "true");
      image.src = choice.value;

      function isCurrent() {
        return !signal.aborted && pcbVisible && request === layerRequest;
      }

      image.decode().then(function () {
        if (!isCurrent()) return;
        presentLayer(image, index);
      }, function () {
        if (!isCurrent()) return;
        var previous = layerChoices[copperLayerIndex];
        checkLayer(copperLayerIndex);
        if (document.activeElement === choice) previous.focus({ preventScroll: true });
        copper.removeAttribute("aria-busy");
        status.textContent = "Copper layer unavailable.";
      });
    }

    pcbButton.addEventListener("click", function () {
      pcbVisible = true;
      syncControls();
      loadLayer();
      layerChoices[copperLayerIndex].focus({ preventScroll: true });
    }, { signal: signal });
    layerSet.addEventListener("change", loadLayer, { signal: signal });
    figure.addEventListener("pointerdown", function () {
      layerSet.dataset.focusInput = "pointer";
    }, { passive: true, signal: signal });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Tab" || figure.contains(event.target)) layerSet.dataset.focusInput = "keyboard";
    }, { signal: signal });
    boardButton.addEventListener("click", function () {
      pcbVisible = false;
      layerRequest += 1;
      checkLayer(copperLayerIndex);
      figure.removeAttribute("data-copper-visible");
      copper.removeAttribute("aria-busy");
      copper.setAttribute("aria-hidden", "true");
      status.textContent = "";
      syncControls();
      pcbButton.focus({ preventScroll: true });
    }, { signal: signal });

    video.addEventListener("waiting", watchBuffer, { signal: signal });
    video.addEventListener("playing", function () {
      clearBufferTimer();
      if (!video.paused) video.setAttribute("data-board-frame", "");
    }, { signal: signal });
    still.addEventListener("load", revealOverheadStill, { signal: signal });
    video.addEventListener("ended", function () {
      clearBufferTimer();
      boardAtRest = true;
      angle.media = "not all";
      revealOverheadStill();
      syncControls();
    }, { signal: signal });
    video.addEventListener("error", function () {
      if (!video.hasAttribute("src")) return;
      skipUnavailableVideo();
    }, { signal: signal });
    motion.addEventListener("change", function () {
      if (motion.matches) {
        if (!boardAtRest) settleOnBoard();
        settleLayers();
      } else {
        syncVisibility();
      }
      syncControls();
    }, { signal: signal });
    document.addEventListener("visibilitychange", syncVisibility, { signal: signal });

    signal.addEventListener("abort", function () {
      if (observer) observer.disconnect();
      if (video.hasAttribute("src")) boardAtRest = true;
      settleLayers();
      releaseVideo();
    }, { once: true });
    syncControls();
    if (pcbVisible) loadLayer();
    if (window.IntersectionObserver) {
      var visibilityThreshold = 0.25;
      observer = new window.IntersectionObserver(function (entries) {
        if (signal.aborted) return;
        inView = entries[entries.length - 1].intersectionRatio >= visibilityThreshold;
        syncVisibility();
      }, { threshold: visibilityThreshold });
      observer.observe(figure);
    } else {
      syncVisibility();
    }
  }

  function figureName(figure, image) {
    var captionLead = figure.querySelector("figcaption strong, figcaption b");
    var label = captionLead ? captionLead.textContent.trim() : "";
    if (!label) label = (image.getAttribute("alt") || "technical figure").trim();
    return label.replace(/\s+/g, " ").replace(/[.\s]+$/, "");
  }

  function enhanceFigures(main, signal) {
    var frames = Array.prototype.slice.call(
      main.querySelectorAll(".project-body .source-figure > .source-figure__frame")
    );
    if (!frames.length) return;
    var inspector = createInspectorController(main, signal);
    if (!inspector) return;
    signal.addEventListener("abort", function () {
      inspector.close(false);
      inspector.dialog.remove();
    }, { once: true });

    frames.forEach(function (frame) {
      if (frame.hasAttribute("data-figure-inspector-ready")) return;
      var art = frame.querySelector(":scope > img, :scope > [data-figure-art]");
      var image = art && (art.matches("img") ? art : art.querySelector("img"));
      if (!image) return;

      var figure = frame.closest(".source-figure");
      var trigger = document.createElement("button");
      var stage = document.createElement("span");
      var hint = document.createElement("span");

      trigger.type = "button";
      trigger.className = "figure-inspect";
      trigger.setAttribute("data-figure-inspect", "");
      trigger.setAttribute("aria-haspopup", "dialog");
      trigger.setAttribute("aria-controls", inspector.dialog.id);
      trigger.setAttribute("aria-label", "Inspect figure: " + figureName(figure, image));

      stage.className = "figure-inspect__stage";

      hint.className = "figure-inspect__hint";
      hint.setAttribute("aria-hidden", "true");
      hint.innerHTML = "<svg viewBox=\"0 0 20 20\" focusable=\"false\"><path d=\"M8 3H3v5M12 3h5v5M17 12v5h-5M8 17H3v-5\"/></svg>";
      hint.appendChild(document.createTextNode("Inspect figure"));

      frame.insertBefore(trigger, art);
      stage.appendChild(art);
      trigger.appendChild(stage);
      trigger.appendChild(hint);
      frame.setAttribute("data-figure-inspector-ready", "");
    });

    main.addEventListener("click", function (event) {
      var trigger = event.target && event.target.closest
        ? event.target.closest("[data-figure-inspect]")
        : null;
      if (!trigger || !main.contains(trigger) || event.defaultPrevented || event.button !== 0 ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (inspector.open(trigger)) event.preventDefault();
    }, { signal: signal });
  }

  function createInspectorController(main, signal) {
    var template = main.querySelector("[data-figure-inspector-template]");
    if (!template || !window.HTMLDialogElement) return null;
    var dialog = template.content.firstElementChild.cloneNode(true);
    if (typeof dialog.showModal !== "function") return null;
    document.body.appendChild(dialog);

    var viewport = dialog.querySelector("[data-figure-inspector-viewport]");
    var caption = dialog.querySelector("[data-figure-inspector-caption]");
    var closeButton = dialog.querySelector("[data-figure-inspector-close]");
    var sourceTrigger = null;
    var scrollY = 0;

    function focusElement(element) {
      if (!element || !element.isConnected) return;
      try { element.focus({ preventScroll: true }); }
      catch (error) { element.focus(); }
    }

    function open(trigger) {
      if (!trigger || dialog.open) return false;
      var image = trigger.querySelector("img");
      if (!image) return false;
      sourceTrigger = trigger;
      scrollY = window.pageYOffset || 0;
      // An annotated figure keeps its selected path at inspection scale.
      var selected = trigger.querySelector("[data-figure-art] [data-active]");
      var art = selected && selected.closest("[data-figure-art]");
      var content = (art || image).cloneNode(true);
      var copy = art ? content.querySelector("img") : content;
      copy.removeAttribute("id");
      copy.removeAttribute("loading");
      copy.className = "figure-inspector__image";
      copy.setAttribute("data-figure-inspector-image", "");
      viewport.replaceChildren(content);
      var sourceFigure = trigger.closest("figure");
      var sourceCaption = sourceFigure && sourceFigure.querySelector("figcaption");
      caption.replaceChildren();
      if (sourceCaption) {
        dialog.setAttribute("aria-describedby", caption.id);
        Array.prototype.forEach.call(sourceCaption.childNodes, function (node) {
          caption.appendChild(node.cloneNode(true));
        });
      } else {
        dialog.removeAttribute("aria-describedby");
      }
      root.classList.add("has-modal-dialog");
      try { dialog.showModal(); }
      catch (error) {
        root.classList.remove("has-modal-dialog");
        viewport.replaceChildren();
        caption.replaceChildren();
        sourceTrigger = null;
        return false;
      }
      dialog.setAttribute("data-figure-inspector-state", "open");
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
      if (art && viewport.scrollWidth > viewport.clientWidth) {
        var selection = content.querySelector("[data-active]").getBoundingClientRect();
        viewport.scrollLeft = selection.left + selection.width / 2 - viewport.getBoundingClientRect().left - viewport.clientWidth / 2;
      }
      caption.scrollTop = 0;
      focusElement(closeButton);
      return true;
    }

    function close(restoreFocus) {
      if (!dialog.open) return;
      var trigger = sourceTrigger;
      dialog.close();
      dialog.setAttribute("data-figure-inspector-state", "closed");
      root.classList.remove("has-modal-dialog");
      viewport.replaceChildren();
      caption.replaceChildren();
      sourceTrigger = null;
      window.scrollTo({ top: scrollY, left: 0, behavior: "auto" });
      if (restoreFocus) focusElement(trigger && trigger.isConnected ? trigger : document.querySelector("main.page-content"));
    }

    closeButton.addEventListener("click", function () { close(true); }, { signal: signal });
    dialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      close(true);
    }, { signal: signal });
    dialog.addEventListener("keydown", function (event) {
      if (event.key !== "Tab" || !dialog.open) return;
      var focusable = Array.prototype.slice.call(dialog.querySelectorAll(
        "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])"
      )).filter(function (element) {
        return element.getClientRects().length > 0 && !element.hasAttribute("inert");
      });
      if (!focusable.length) return;

      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }, { signal: signal });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) close(true);
    }, { signal: signal });

    return {
      dialog: dialog,
      open: open,
      close: close
    };
  }

  function createNoiseFrame(image) {
    var canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.className = "noise-figure__highlight";
    canvas.setAttribute("aria-hidden", "true");

    try {
      var context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return null;
      context.drawImage(image, 0, 0);
      var original = context.getImageData(0, 0, canvas.width, canvas.height);
      var pixels = original.data;
      var offsets = { "0A": [], "1A": [], "2.5A": [] };
      // Stay inside the printed chart rectangle and leave its lower-left test conditions untouched.
      for (var i = 0; i < pixels.length; i += 4) {
        var red = pixels[i];
        var green = pixels[i + 1];
        var blue = pixels[i + 2];
        if (Math.max(red, green, blue) - Math.min(red, green, blue) < 18) continue;
        var pixel = i / 4;
        var column = pixel % canvas.width;
        var row = Math.floor(pixel / canvas.width);
        var inTestConditions = column <= 630 && row >= 464;
        if (column < 110 || column > 751 || row < 15 || row > 535 || inTestConditions) continue;
        var trace = red > green && red > blue ? "0A" : blue > green ? "1A" : "2.5A";
        offsets[trace].push(i);
      }
      var output = context.createImageData(canvas.width, canvas.height);
      var plot = document.createElement("span");
      plot.className = "noise-figure__plot";
      image.replaceWith(plot);
      plot.append(image, canvas);
      return { canvas: canvas, context: context, original: original, output: output, offsets: offsets };
    } catch (error) {
      return null;
    }
  }

  function paintNoiseTrace(frame, selected) {
    var pixels = frame.output.data;
    pixels.set(frame.original.data);
    Object.keys(frame.offsets).forEach(function (trace) {
      if (trace === selected) return;
      frame.offsets[trace].forEach(function (i) {
        var gray = 0.21 * pixels[i] + 0.72 * pixels[i + 1] + 0.07 * pixels[i + 2];
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 100 + 0.60 * gray;
      });
    });
    frame.context.putImageData(frame.output, 0, 0);
  }

  function enhanceNoiseFigure(main, signal) {
    var figure = main.querySelector("[data-noise-figure]");
    if (!figure) return;
    var image = figure.querySelector("img");
    var choices = Array.from(figure.querySelectorAll("[data-noise-trace]"));
    var reset = figure.querySelector("[data-noise-reset]");
    var status = figure.querySelector("[data-noise-status]");
    var allTraces = status.textContent;
    var path = window.location.pathname;
    var frame = null;
    var selected = null;
    var observer = null;
    var saved = choices.find(function (choice) {
      return history.state && choice.dataset.noiseTrace === history.state.lt83402NoiseTrace;
    });

    function setSelection(choice) {
      selected = choice;
      choices.forEach(function (option) {
        option.setAttribute("aria-pressed", String(option === selected));
      });
      reset.disabled = !choice;
      status.textContent = choice ? choice.dataset.noiseTrace + " load trace emphasized." : allTraces;
    }

    function leaveOriginalVisible() {
      var inspector = figure.querySelector("[data-figure-inspect]");
      if (inspector && choices.includes(document.activeElement)) inspector.focus({ preventScroll: true });
      setSelection(null);
      choices.forEach(function (choice) { choice.disabled = true; });
      reset.hidden = true;
      status.textContent = "Trace selection unavailable. Showing all three load traces.";
    }

    function choose(choice, remember) {
      if (remember) {
        saved = null;
        if (observer) observer.disconnect();
        observer = null;
      }
      var trace = choice && choice.dataset.noiseTrace;
      if (choice) {
        if (!frame) frame = createNoiseFrame(image);
        if (!frame) {
          leaveOriginalVisible();
          return;
        }
        paintNoiseTrace(frame, trace);
      }
      if (frame) frame.canvas.hidden = !choice;
      setSelection(choice);

      if (remember && window.location.pathname === path) {
        try {
          var state = Object.assign({}, history.state);
          if (trace) state.lt83402NoiseTrace = trace;
          else delete state.lt83402NoiseTrace;
          history.replaceState(state, "");
        } catch (error) {}
      }
    }

    function restoreWhenVisible() {
      if (!saved || observer || !image.naturalWidth) return;
      var choice = saved;
      saved = null;
      choose(choice, false);
    }

    function enableChoices() {
      if (!image.naturalWidth) return;
      choices.forEach(function (choice) { choice.disabled = false; });
      reset.hidden = false;
      restoreWhenVisible();
    }

    // Back restores the reader's selection even when the chart is below the fold.
    // The original image remains in place until its highlight is needed.
    if (saved) setSelection(saved);
    if (saved && typeof window.IntersectionObserver === "function") {
      observer = new window.IntersectionObserver(function (entries) {
        if (!observer || !entries.some(function (entry) { return entry.isIntersecting; })) return;
        observer.disconnect();
        observer = null;
        restoreWhenVisible();
      }, { rootMargin: "160px 0px" });
      observer.observe(figure);
    }
    if (image.complete) enableChoices();
    else image.addEventListener("load", enableChoices, { once: true, signal: signal });
    choices.forEach(function (choice) {
      choice.addEventListener("click", function () {
        choose(choice === selected ? null : choice, true);
      }, { signal: signal });
    });
    reset.addEventListener("click", function () {
      if (selected && document.activeElement === reset) selected.focus({ preventScroll: true });
      choose(null, true);
    }, { signal: signal });
    signal.addEventListener("abort", function () {
      if (observer) observer.disconnect();
      observer = null;
      if (frame) frame.canvas.remove();
    }, { once: true });
  }

  function enhanceProjectContents(main, signal) {
    var nav = main.querySelector(".project-contents");
    if (!nav) return;
    var details = nav.querySelector("details");
    var notes = nav.closest(".project-notes");
    var settings = main.querySelector(".project-settings");
    var links = Array.from(nav.querySelectorAll("a[href^='#']"));
    var headings = links.map(function (link) {
      var heading = document.getElementById(link.getAttribute("href").slice(1));
      if (heading) heading.tabIndex = -1; // Allow native section jumps to move keyboard focus here.
      return heading;
    });
    var wide = window.matchMedia("(min-width: 961px)");
    var current = null;
    var requested = null;
    var frame = 0;

    function syncDisclosure() {
      details.open = wide.matches;
    }

    function markSection() {
      frame = 0;
      if (!details.open) return;
      var inset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
      var active = null;
      var atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 2;
      // The last few headings can share a scroll position on short articles.
      if (atBottom && requested) {
        var target = document.getElementById(requested.getAttribute("href").slice(1));
        var top = target.getBoundingClientRect().top;
        if (top >= inset - 2 && top < window.innerHeight) active = requested;
      } else if (current && current === requested) {
        requested = null;
      }
      for (var i = headings.length - 1; !active && i >= 0; i -= 1) {
        var heading = headings[i];
        if (heading && (atBottom || heading.getBoundingClientRect().top <= inset + 2)) {
          active = links[i];
          break;
        }
      }
      if (active === current) return;
      if (current) current.removeAttribute("aria-current");
      if (active) active.setAttribute("aria-current", "location");
      current = active;
    }

    function scheduleUpdate() {
      if (details.open && (!notes || notes.open) && !frame) frame = requestAnimationFrame(markSection);
    }

    function readFragment() {
      var target = document.getElementById(window.location.hash.slice(1));
      // A fragment may point into a table inside the design notes.
      if (target && notes?.contains(target)) notes.open = true;
      if (target && settings?.contains(target)) settings.open = true;
      requested = links.find(function (link) { return link.hash === window.location.hash; });
      scheduleUpdate();
    }

    function remember(disclosure, key) {
      if (!disclosure) return;
      // Back restores the reader’s place. A new visit starts with the short version.
      if (history.state?.[key] === disclosure.id) disclosure.open = true;
      disclosure.addEventListener("toggle", function () {
        scheduleUpdate();
        try {
          var state = Object.assign({}, history.state, { [key]: disclosure.open ? disclosure.id : null });
          history.replaceState(state, "");
        } catch (error) {}
      }, { signal: signal });
    }
    remember(notes, "expandedSection");
    remember(settings, "expandedSettings");
    syncDisclosure();
    readFragment();
    nav.addEventListener("click", function (event) {
      var link = event.target.closest("a[href^='#']");
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      requested = link;
      scheduleUpdate();
    }, { signal: signal });
    window.addEventListener("hashchange", readFragment, { signal: signal });
    wide.addEventListener("change", syncDisclosure, { signal: signal });
    details.addEventListener("toggle", scheduleUpdate, { signal: signal });
    window.addEventListener("scroll", scheduleUpdate, { passive: true, signal: signal });
    window.addEventListener("resize", scheduleUpdate, { signal: signal });
    signal.addEventListener("abort", function () { cancelAnimationFrame(frame); }, { once: true });
  }

  function mountMain(main) {
    if (!main) return;
    // Navigation owns one lifetime for the page, including media and listeners.
    var signal = main.vgmosSignal || new AbortController().signal;
    enhanceProjectContents(main, signal);
    enhanceBoardTurntable(main, signal);
    enhanceFigures(main, signal);
    enhanceNoiseFigure(main, signal);
    // WebKit does not consistently scroll a focused overflow region with arrow keys.
    main.addEventListener("keydown", function (event) {
      if (!event.target.matches(".project-table, .project-equation") || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target.scrollWidth <= event.target.clientWidth + 1) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      event.target.scrollLeft += event.key === "ArrowRight" ? 48 : -48;
    }, { signal: signal });
  }

  document.addEventListener("vgmos:mainchange", function (event) {
    mountMain(event.detail.main);
  });
  mountMain(document.querySelector("main.page-content"));
}());
