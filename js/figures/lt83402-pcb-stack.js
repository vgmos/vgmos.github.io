(() => {
  "use strict";

  const figure = document.getElementById("pcb-stack");
  if (!figure) return;
  const scope = window.vgmosPageLifecycle?.scope?.(figure);
  const listeners = { signal: scope?.signal };
  const overview = figure.querySelector("[data-pcb-overview]");
  const stage = overview.querySelector("[data-pcb-stage]");
  const assembly = stage.querySelector("[data-pcb-assembly]");
  const shadow = stage.querySelector(".pcb-stack__shadow");
  const sheets = stage.querySelector("[data-pcb-sheets]");
  const labels = stage.querySelector("[data-pcb-labels]");
  const order = overview.querySelector("[data-pcb-order]");
  const opener = overview.querySelector("[data-pcb-open]");
  const controls = overview.querySelector("#pcb-stack-controls");
  const closer = controls.querySelector("[data-pcb-close]");
  const slider = controls.querySelector("input");
  const readout = controls.querySelector("[data-pcb-value]");
  const status = overview.querySelector("[data-pcb-status]");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let layers = [];
  let loading;
  let still;
  let opened = false;
  let generation = 0;
  let position = 0;
  let pending = 0;
  let frame = 0;
  let opening = false;
  let drag;

  function setPosition(value) {
    position = Math.max(0, Math.min(100, value));
    const rounded = Math.round(position);
    const label = rounded === 0 ? "Assembled" : rounded === 100 ? "Fully separated" : rounded + "%";
    if (slider.valueAsNumber !== rounded) slider.value = rounded;
    if (slider.getAttribute("aria-valuetext") !== label) {
      slider.setAttribute("aria-valuetext", label);
      readout.textContent = rounded === 100 ? "Separated" : label;
    }
    const fraction = position / 100;
    // All five passes share one orthographic camera. Z projects only onto screen Y.
    assembly.style.transform = "translate3d(0," + (Number(assembly.dataset.travel) * fraction) + "%,0)";
    for (const { image, travel } of layers) {
      image.style.transform = "translate3d(0," + (travel * (fraction - 1)) + "%,0)";
    }
    sheets.style.opacity = Math.min(1, fraction * 12);
    shadow.style.transform = "translate3d(0," + (fraction * 96) + "%,0)";
    labels.hidden = position < 99.5;
    order.hidden = !opened;
  }

  function stop() {
    generation++;
    opening = false;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function displayStill() {
    if (!still) {
      still = document.importNode(stage.querySelector("[data-pcb-still-template]").content.firstElementChild, true);
      stage.insertBefore(still, labels);
    }
    still.hidden = false;
    stage.setAttribute("data-still", "");
    setPosition(100);
  }

  function displayLayers() {
    if (still) still.hidden = true;
    stage.removeAttribute("data-still");
  }

  function loadLayers() {
    if (loading) return loading;
    const fragment = document.importNode(stage.querySelector("[data-pcb-sheets-template]").content, true);
    const images = [...fragment.children];
    loading = Promise.all(images.map(image => image.decode())).then(() => {
      if (scope?.signal.aborted) return;
      layers = images.map(image => ({ image, travel: Number(image.dataset.travel) }));
      sheets.replaceChildren(fragment);
    }).catch(error => {
      loading = null;
      throw error;
    });
    return loading;
  }

  function fallback() {
    opening = false;
    displayStill();
    slider.disabled = true;
    if (document.activeElement === slider) closer.focus({ preventScroll: true });
    status.textContent = "Layer images unavailable. Showing the separated board.";
  }

  function playOpen() {
    const start = performance.now();
    const from = position;
    function tick(now) {
      const t = Math.max(0, Math.min((now - start) / 760, 1));
      setPosition(from + (100 - from) * t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(tick);
      else { frame = 0; opening = false; }
    }
    frame = requestAnimationFrame(tick);
  }

  function openLayers(animate, focus) {
    stop();
    const request = generation;
    opened = true;
    stage.setAttribute("data-open", "");
    opener.setAttribute("aria-expanded", "true");
    opener.hidden = true;
    controls.hidden = false;
    slider.disabled = false;
    status.textContent = "";
    if (focus) slider.focus({ preventScroll: true });
    if (!animate || motion.matches) {
      if (layers.length) { displayLayers(); setPosition(100); }
      else displayStill();
      return;
    }
    opening = true;
    loadLayers().then(() => {
      if (request !== generation || scope?.signal.aborted) return;
      displayLayers();
      playOpen();
    }).catch(() => { if (request === generation) fallback(); });
  }

  function scrub(value) {
    pending = Math.max(0, Math.min(100, value));
    if (opening) stop();
    if (!layers.length) {
      const request = ++generation;
      if (pending === 0) { displayLayers(); setPosition(0); return; }
      if (pending === 100) { displayStill(); return; }
      loadLayers().then(() => {
        if (request !== generation || scope?.signal.aborted) return;
        displayLayers();
        setPosition(pending);
      }).catch(() => { if (request === generation) fallback(); });
      return;
    }
    displayLayers();
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      setPosition(pending);
    });
  }

  opener.addEventListener("click", () => openLayers(true, true), listeners);
  slider.addEventListener("input", () => scrub(slider.valueAsNumber), listeners);
  stage.addEventListener("pointerdown", event => {
    if (!opened || slider.disabled || drag || !event.isPrimary || event.button !== 0 || event.target.closest("a")) return;
    stop();
    drag = { id: event.pointerId, y: event.clientY, from: position, distance: stage.clientHeight * 0.5 };
    stage.setPointerCapture(event.pointerId);
    stage.setAttribute("data-dragging", "");
  }, listeners);
  stage.addEventListener("pointermove", event => {
    if (drag?.id === event.pointerId) scrub(drag.from + 100 * (drag.y - event.clientY) / drag.distance);
  }, listeners);
  function endDrag(event) {
    if (drag?.id !== event.pointerId || (event.type === "lostpointercapture" && event.target !== stage)) return;
    drag = null;
    stage.removeAttribute("data-dragging");
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(type, endDrag, listeners);

  closer.addEventListener("click", () => {
    stop();
    opened = false;
    stage.removeAttribute("data-open");
    displayLayers();
    setPosition(0);
    controls.hidden = true;
    opener.hidden = false;
    opener.setAttribute("aria-expanded", "false");
    opener.focus({ preventScroll: true });
    status.textContent = "";
  }, listeners);
  figure.addEventListener("pcb:detail", () => {
    stop();
    if (opened) setPosition(position);
  }, listeners);
  figure.addEventListener("pcb:layers", () => { openLayers(false, false); }, listeners);
  motion.addEventListener("change", event => {
    if (event.matches && opening) {
      stop();
      if (layers.length) { displayLayers(); setPosition(100); }
      else displayStill();
    }
  }, listeners);
  scope?.onCleanup(stop);
  opener.hidden = false;
})();
