// Page media is remounted after soft navigation and leaves static figures usable without JavaScript.
(function () {
  "use strict";

  var root = document.documentElement;
  var activeMount = null;
  var boardAutoplay = true;
  var boardAtRest = false;
  var boardCompleted = false;
  var pcbVisible = false;
  var copperLayerIndex = 0;

  function enhanceBoardTurntable(main, mount) {
    var figure = main.querySelector("[data-board-turntable]");
    if (!figure) return;

    var video = figure.querySelector("video[data-video-src]");
    var control = figure.querySelector("[data-board-control]");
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
    var signal = mount.controller.signal;
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var observer = null;
    var inView = !window.IntersectionObserver;
    var playbackVersion = 0;
    var layerRequest = 0;
    var layerFade = null;
    var queuedLayer = null;

    if (boardAtRest || !canPlay) angle.media = "not all";
    checkLayer(copperLayerIndex);

    function checkLayer(index) {
      layerChoices[index].checked = true;
      layerChoices.forEach(function (choice) {
        choice.tabIndex = choice.checked ? 0 : -1;
      });
    }

    function syncControls() {
      var loaded = video.hasAttribute("src");
      var settled = video.ended || (boardAtRest && !loaded);
      var replay = video.ended || (boardCompleted && !loaded);
      var state = replay ? "ended" : video.paused ? "paused" : "playing";
      if (control.dataset.state !== state) {
        var action = { ended: "Replay", paused: "Play", playing: "Pause" }[state];
        control.dataset.state = state;
        control.setAttribute("aria-label", action + " LT83402 board rotation");
      }
      control.hidden = pcbVisible || !canPlay;
      source.hidden = pcbVisible || canPlay;
      pcbButton.hidden = pcbVisible || (canPlay && !settled && !motion.matches);
      copperControls.hidden = !pcbVisible;
      if (pcbVisible) picture.setAttribute("aria-hidden", "true");
      else picture.removeAttribute("aria-hidden");
    }

    function releaseVideo() {
      playbackVersion += 1;
      video.pause();
      video.hidden = true;
      video.removeAttribute("data-board-frame");
      if (!video.hasAttribute("src")) return;
      video.removeAttribute("src");
      video.load();
    }

    function playVideo() {
      playbackVersion += 1;
      video.hidden = false;
      if (!video.hasAttribute("src")) video.src = video.dataset.videoSrc;
      if (video.ended) video.currentTime = 0;
      video.play().catch(function (error) {
        if (signal.aborted || error.name === "AbortError") return;
        boardAutoplay = false;
        syncControls();
      });
      syncControls();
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
        video.pause();
      } else if (boardAutoplay && !motion.matches && video.paused && !video.ended && canPlay) {
        playVideo();
      }
    }

    function showCopper() {
      copper.removeAttribute("aria-busy");
      copper.removeAttribute("aria-hidden");
      figure.setAttribute("data-copper-visible", "");
    }

    function finishLayerFade(event) {
      if (!layerFade || (event && event.target !== layerFade.animation)) return;
      layerFade.previous.remove();
      layerFade.animation.cancel();
      layerFade = null;
      var next = queuedLayer;
      queuedLayer = null;
      if (pcbVisible && next && next.request === layerRequest) presentLayer(next);
    }

    function presentLayer(candidate) {
      if (layerFade) {
        queuedLayer = candidate;
        return;
      }

      var image = candidate.image;
      var previous = copper.lastElementChild;
      copperLayerIndex = candidate.index;
      if (previous && figure.hasAttribute("data-copper-visible") && !motion.matches && typeof image.animate === "function") {
        // Keep the previous board opaque under the registered incoming layer.
        previous.setAttribute("aria-hidden", "true");
        copper.appendChild(image);
        var animation = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease" });
        layerFade = { previous: previous, animation: animation };
        animation.addEventListener("finish", finishLayerFade, { signal: signal, once: true });
      } else {
        copper.replaceChildren(image);
      }
      showCopper();
    }

    function loadLayer() {
      var index = layerChoices.findIndex(function (choice) { return choice.checked; });
      checkLayer(index);
      var request = ++layerRequest;
      queuedLayer = null;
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
        presentLayer({ image: image, index: index, request: request });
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
      boardAtRest = true;
      boardAutoplay = false;
      angle.media = "not all";
      if (!video.ended) releaseVideo();
      syncControls();
      loadLayer();
      layerChoices[copperLayerIndex].focus({ preventScroll: true });
    }, { signal: signal });
    layerSet.addEventListener("change", loadLayer, { signal: signal });
    boardButton.addEventListener("click", function () {
      pcbVisible = false;
      layerRequest += 1;
      queuedLayer = null;
      checkLayer(copperLayerIndex);
      figure.removeAttribute("data-copper-visible");
      copper.removeAttribute("aria-busy");
      copper.setAttribute("aria-hidden", "true");
      status.textContent = "";
      syncControls();
      pcbButton.focus({ preventScroll: true });
    }, { signal: signal });

    control.addEventListener("click", function () {
      boardAutoplay = false;
      if (video.paused || video.ended) playVideo();
      else video.pause();
      syncControls();
    }, { signal: signal });
    video.addEventListener("play", syncControls, { signal: signal });
    video.addEventListener("playing", function () {
      if (!video.paused) video.setAttribute("data-board-frame", "");
    }, { signal: signal });
    video.addEventListener("pause", syncControls, { signal: signal });
    still.addEventListener("load", revealOverheadStill, { signal: signal });
    video.addEventListener("ended", function () {
      boardAutoplay = false;
      boardAtRest = true;
      boardCompleted = true;
      angle.media = "not all";
      revealOverheadStill();
      syncControls();
    }, { signal: signal });
    video.addEventListener("error", function () {
      if (!video.hasAttribute("src")) return;
      var hadFocus = document.activeElement === control;
      canPlay = false;
      boardAutoplay = false;
      angle.media = "not all";
      releaseVideo();
      syncControls();
      if (hadFocus) source.focus({ preventScroll: true });
    }, { signal: signal });
    motion.addEventListener("change", function () {
      if (motion.matches) {
        video.pause();
        if (video.ended) revealOverheadStill();
        else video.removeAttribute("data-board-frame");
        finishLayerFade();
      } else {
        syncVisibility();
      }
      syncControls();
    }, { signal: signal });
    document.addEventListener("visibilitychange", syncVisibility, { signal: signal });

    signal.addEventListener("abort", function () {
      if (observer) observer.disconnect();
      if (layerFade) layerFade.animation.cancel();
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

  function enhanceFigures(main, mount) {
    var frames = Array.prototype.slice.call(
      main.querySelectorAll(".project-body .source-figure > .source-figure__frame")
    );
    if (!frames.length) return;
    var inspector = createInspectorController(main, mount.controller.signal);
    if (!inspector) return;
    mount.inspector = inspector;

    frames.forEach(function (frame) {
      if (frame.hasAttribute("data-figure-inspector-ready")) return;
      var image = frame.querySelector(":scope > img");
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

      frame.insertBefore(trigger, image);
      stage.appendChild(image);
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
    }, { signal: mount.controller.signal });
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
      var copy = image.cloneNode(false);
      copy.removeAttribute("id");
      copy.removeAttribute("loading");
      copy.className = "figure-inspector__image";
      copy.setAttribute("data-figure-inspector-image", "");
      viewport.replaceChildren(copy);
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
        focusElement(last);
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        focusElement(first);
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

  function unmountMain() {
    if (!activeMount) return;
    if (activeMount.inspector) {
      activeMount.inspector.close(false);
      activeMount.inspector.dialog.remove();
    }
    activeMount.controller.abort();
    activeMount = null;
  }

  function mountMain(main) {
    if (!main) return;
    unmountMain();

    var mount = {
      controller: new AbortController(),
      inspector: null
    };
    activeMount = mount;
    enhanceBoardTurntable(main, mount);
    enhanceFigures(main, mount);
    // WebKit does not consistently scroll a focused overflow region with arrow keys.
    main.addEventListener("keydown", function (event) {
      if (!event.target.matches(".project-table") || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      event.target.scrollLeft += event.key === "ArrowRight" ? 48 : -48;
    }, { signal: mount.controller.signal });
  }

  document.addEventListener("vgmos:beforemainchange", unmountMain);

  document.addEventListener("vgmos:mainchange", function (event) {
    mountMain(event.detail && event.detail.main
      ? event.detail.main
      : document.querySelector("main.page-content"));
  });

  mountMain(document.querySelector("main.page-content"));
}());
