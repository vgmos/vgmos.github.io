(() => {
  "use strict";

  const figure = document.getElementById("pcb-stack");
  if (!figure) return;
  const scope = window.vgmosPageLifecycle?.scope?.(figure);
  const listeners = { signal: scope?.signal };
  const overview = figure.querySelector("[data-pcb-overview]");
  const panel = figure.querySelector("[data-bypass-panel]");
  const stage = panel.querySelector("[data-bypass-stage]");
  const selector = document.getElementById("lt-package-pin");
  const packageLink = document.querySelector("[data-bypass-to-board]");
  const fromBoard = figure.querySelector("[data-bypass-open]");
  const locator = figure.querySelector("[data-bypass-locator]");
  const backToPackage = panel.querySelector("[data-bypass-to-package]");
  const reset = panel.querySelector("[data-bypass-reset]");
  const description = panel.querySelector("[data-bypass-description]");
  const caps = [...panel.querySelectorAll("[data-cap]")];
  const surfaces = [...panel.querySelectorAll("[data-surface-view]")];
  const photos = new Map();
  const both = "input-loops";
  let active = both;
  let surface = "assembly";
  let photoRequest = 0;

  function pairFor(value) {
    return caps.find(({ dataset: { cap, vin, gnd } }) => [cap, vin, gnd].includes(value));
  }

  function selectPair(key) {
    const cap = pairFor(key);
    active = cap?.dataset.cap ?? both;
    stage.dataset.loop = active;
    for (const button of caps) button.setAttribute("aria-pressed", String(button === cap));
    reset.setAttribute("aria-pressed", String(!cap));
    const ref = cap?.dataset.ref;
    const pins = cap ? "pins " + cap.dataset.vin + "–" + cap.dataset.gnd : "package pins";
    const boardHash = "#pcb-" + active;
    for (const link of [fromBoard, locator, packageLink].filter(Boolean)) link.setAttribute("href", boardHash);
    if (packageLink) packageLink.firstChild.nodeValue = cap ? "Trace " + ref + " on the PCB " : "Trace input loops on PCB ";
    fromBoard.firstChild.nodeValue = cap ? "Trace " + ref + " " : "Trace input loops ";
    locator.style.left = (cap?.dataset.assemblyX ?? 49.6522) + "%";
    locator.style.top = (cap?.dataset.assemblyY ?? 53.6460) + "%";
    locator.firstElementChild.textContent = ref || "U1";
    locator.setAttribute("aria-label", cap ? "Inspect " + ref + " at U1" : "Inspect the input capacitors at U1");
    backToPackage.setAttribute("href", "#package-" + active);
    backToPackage.firstChild.nodeValue = "Inspect " + pins + (cap ? " on the package " : " ");
    const title = document.createElement("strong");
    title.textContent = cap ? ref + " · VIN " + cap.dataset.vin + " / GND " + cap.dataset.gnd + ". " : "C7 and C9. ";
    description.replaceChildren(title, cap
      ? "The arrows follow the external path from this 1µF capacitor into VIN and from GND back to the capacitor at high-side turn-on."
      : "Each 1µF capacitor bypasses its own VIN/GND pair. Select a capacitor to follow its path, or reveal the top copper to see the lands beneath U1.");
  }

  function selectPackage(key) {
    if (!selector || selector.value === key) return;
    selector.value = key;
    selector.dispatchEvent(new Event("change", { bubbles: true }));
  }

  async function showSurface(name) {
    surface = name;
    const request = ++photoRequest;
    const layer = stage.querySelector('[data-image="' + name + '"]');
    if (!photos.has(name)) {
      const image = new Image();
      image.src = layer.dataset.src;
      photos.set(name, image.decode().then(() => {
        layer.style.backgroundImage = 'url("' + image.src + '")';
      }));
    }
    const error = panel.querySelector("[data-bypass-error]");
    error.hidden = true;
    stage.setAttribute("aria-busy", "true");
    const loaded = photos.get(name);
    try {
      await loaded;
      if (scope?.signal.aborted || request !== photoRequest) return;
      stage.dataset.photo = name;
    } catch {
      if (photos.get(name) === loaded) photos.delete(name);
      if (scope?.signal.aborted || request !== photoRequest) return;
      error.hidden = false;
      surface = stage.dataset.photo || name;
    }
    for (const button of surfaces) button.setAttribute("aria-pressed", String(button.dataset.surfaceView === surface));
    stage.removeAttribute("aria-busy");
  }

  function boardKey(hash) {
    if (!hash.startsWith("#pcb-")) return null;
    const key = hash.slice(5);
    return key === both || caps.some(cap => cap.dataset.cap === key) ? key : null;
  }

  function readFragment() {
    const hash = window.location.hash;
    const target = boardKey(hash);
    if (target) {
      selectPair(target);
      if (selector && pairFor(selector.value)?.dataset.cap !== target && selector.value !== target) selectPackage(target);
      figure.dispatchEvent(new Event("pcb:detail"));
      overview.hidden = true;
      panel.hidden = false;
      showSurface(surface);
      panel.focus({ preventScroll: true });
      return;
    }
    if (overview.hidden) {
      panel.hidden = true;
      overview.hidden = false;
      if (hash === "#pcb-stack") {
        figure.dispatchEvent(new Event("pcb:layers"));
        overview.querySelector("input").focus({ preventScroll: true });
      }
    }
    if (hash.startsWith("#package-")) {
      const key = hash.slice(9);
      if (key === both || caps.some(cap => cap.dataset.cap === key)) {
        selectPackage(key);
        selector?.focus({ preventScroll: true });
      }
    }
  }

  function inspectFromBoard(key) {
    selectPair(key);
    selectPackage(key);
    if (boardKey(window.location.hash)) history.replaceState(history.state, "", "#pcb-" + key);
  }

  for (const cap of caps) cap.addEventListener("click", () => inspectFromBoard(cap.dataset.cap), listeners);
  reset.addEventListener("click", () => inspectFromBoard(both), listeners);
  for (const button of surfaces) button.addEventListener("click", () => showSurface(button.dataset.surfaceView), listeners);
  selector?.addEventListener("change", () => selectPair(selector.value), listeners);
  window.addEventListener("hashchange", readFragment, listeners);
  // Native links preserve Back, modified clicks, and deep links. A repeat click
  // on the current fragment still needs to restore its previously selected view.
  for (const link of [packageLink, fromBoard, locator, backToPackage, panel.querySelector("[data-bypass-back]")].filter(Boolean)) {
    link.addEventListener("click", event => {
      if (!event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
          link.hash === window.location.hash) readFragment();
    }, listeners);
  }

  if (packageLink) packageLink.hidden = false;
  fromBoard.hidden = locator.hidden = false;
  selectPair(selector?.value || both);
  readFragment();
})();
