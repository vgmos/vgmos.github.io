(() => {
  "use strict";

  const figure = document.getElementById("pcb-stack");
  if (!figure) return;
  const scope = window.vgmosPageLifecycle?.scope?.(figure);
  const signal = scope?.signal;
  const assembled = figure.querySelector("[data-pcb-assembled]");
  const separated = figure.querySelector("[data-pcb-separated-template]").content.firstElementChild;
  const film = figure.querySelector("[data-pcb-film]");
  const labels = figure.querySelector("[data-pcb-labels]");
  const order = figure.querySelector("[data-pcb-order]");
  const opener = figure.querySelector("[data-pcb-open]");
  const controls = figure.querySelector("#pcb-stack-controls");
  const closer = figure.querySelector("[data-pcb-close]");
  const slider = controls.querySelector("input");
  const readout = controls.querySelector("[data-pcb-value]");
  const status = figure.querySelector("[data-pcb-status]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const frameDuration = 1 / 24;

  let opened = false;
  let playback = 0;
  let frame = 0;
  let seeking = false;

  function show(media) {
    if (media === assembled) assembled.removeAttribute("aria-hidden");
    else assembled.setAttribute("aria-hidden", "true");
    film.hidden = media !== film;
    separated.hidden = media !== separated;
    labels.hidden = order.hidden = media !== separated;
  }

  function setPosition(percent) {
    const position = Math.min(100, Math.max(0, Math.round(percent)));
    const label = position === 0 ? "Assembled" : position === 100 ? "Fully separated" : `${position}%`;
    slider.value = position;
    slider.setAttribute("aria-valuetext", label);
    readout.textContent = position === 100 ? "Separated" : label;
  }

  function stopPlayback() {
    playback += 1;
    seeking = false;
    film.pause();
    cancelAnimationFrame(frame);
  }

  function loadFilm() {
    if (film.hasAttribute("src")) return;
    film.preload = "auto";
    film.src = film.dataset.src;
  }

  function lastFrameTime() {
    return film.duration - frameDuration;
  }

  function showStill() {
    setPosition(100);
    show(separated);
  }

  function seekFrame() {
    if (!opened || !seeking || !Number.isFinite(film.duration)) return;
    const time = lastFrameTime() * slider.valueAsNumber / 100;
    if (Math.abs(time - film.currentTime) > 0.001 || film.seeking) {
      film.currentTime = time;
    } else if (film.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      show(film);
    }
  }

  function followFilm() {
    if (!opened || film.paused) return;
    setPosition(film.currentTime / lastFrameTime() * 100);
    frame = requestAnimationFrame(followFilm);
  }

  function staticFallback() {
    if (!opened) return;
    stopPlayback();
    showStill();
    slider.disabled = true;
    if (document.activeElement === slider) closer.focus({ preventScroll: true });
    status.textContent = "Video unavailable. Showing the four separated copper layers.";
  }

  opener.addEventListener("click", () => {
    opened = true;
    opener.setAttribute("aria-expanded", "true");
    opener.hidden = true;
    controls.hidden = false;
    if (!separated.isConnected) film.after(separated);
    slider.disabled = false;
    slider.focus({ preventScroll: true });
    status.textContent = "";
    if (!film.canPlayType("video/mp4")) {
      staticFallback();
      return;
    }
    if (reducedMotion.matches) {
      showStill();
      return;
    }

    const request = ++playback;
    readout.textContent = "Loading";
    loadFilm();
    if (film.readyState >= HTMLMediaElement.HAVE_METADATA) film.currentTime = 0;
    film.play().then(() => {
      if (playback !== request || !opened || film.paused) return;
      show(film);
      followFilm();
    }).catch(() => {
      if (playback === request && opened) showStill();
    });
  }, { signal });

  slider.addEventListener("input", () => {
    stopPlayback();
    if (slider.valueAsNumber === 0) show(assembled);
    else if (slider.valueAsNumber === 100) show(separated);
    else {
      seeking = true;
      loadFilm();
      seekFrame();
    }
    setPosition(slider.valueAsNumber);
  }, { signal });

  closer.addEventListener("click", () => {
    opened = false;
    stopPlayback();
    setPosition(0);
    show(assembled);
    controls.hidden = true;
    opener.hidden = false;
    opener.setAttribute("aria-expanded", "false");
    opener.focus({ preventScroll: true });
    status.textContent = "";
    if (film.error) {
      film.removeAttribute("src");
      film.load();
    }
  }, { signal });

  film.addEventListener("loadedmetadata", seekFrame, { signal });
  film.addEventListener("loadeddata", seekFrame, { signal });
  film.addEventListener("seeked", () => {
    if (opened && seeking && !film.seeking) show(film);
  }, { signal });
  film.addEventListener("ended", () => {
    if (opened && !seeking) showStill();
  }, { signal });
  film.addEventListener("error", staticFallback, { signal });
  reducedMotion.addEventListener("change", event => {
    if (event.matches && opened && !film.paused) {
      stopPlayback();
      showStill();
    }
  }, { signal });

  scope?.onCleanup(() => {
    opened = false;
    stopPlayback();
    film.removeAttribute("src");
    film.load();
  });
  opener.hidden = false;
})();
