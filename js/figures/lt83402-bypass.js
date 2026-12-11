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
  const heading = panel.querySelector("#bypass-title");
  const marker = stage.querySelector("[data-contact-marker]");
  const contacts = new Map([...stage.querySelectorAll("[data-contact]")].map(pad => [pad.dataset.contact, pad]));
  const photos = new Map();
  const both = "input-loops";
  let surface = "assembly";
  let photoRequest = 0;

  function pairFor(value) {
    return caps.find(({ dataset: { cap, vin, gnd } }) => [cap, vin, gnd].includes(value));
  }

  function markContact(pad) {
    // The package outlines and the marker share one placement transform.
    const points = [...pad.points];
    const center = new DOMPoint(
      points.reduce((sum, point) => sum + point.x, 0) / points.length,
      points.reduce((sum, point) => sum + point.y, 0) / points.length
    ).matrixTransform(pad.parentNode.transform.baseVal.getItem(0).matrix);
    // Lead away from the package so the line doesn't cross neighboring pads.
    const left = center.x <= 140;
    const bottom = center.y > 145;
    const vertical = bottom || pad.dataset.contact === "6";
    const end = vertical ? center.x : left ? 73 : 207;
    const y = vertical ? (bottom ? 175 : 63) : center.y;
    for (const path of marker.querySelectorAll("path")) {
      path.setAttribute("d", `M${center.x} ${center.y} L${end} ${y}`);
    }
    const dot = marker.querySelector("circle");
    dot.setAttribute("cx", center.x);
    dot.setAttribute("cy", center.y);
    const label = marker.querySelector("text");
    label.setAttribute("text-anchor", vertical ? "middle" : left ? "end" : "start");
    label.setAttribute("x", vertical ? end : left ? 69 : 211);
    label.setAttribute("y", vertical ? (bottom ? 187 : 57) : y + 3);
    label.textContent = pad.dataset.name;
  }

  function selectTarget(key) {
    const cap = pairFor(key);
    const pin = cap ? null : contacts.get(key);
    const active = cap?.dataset.cap ?? (pin ? key : both);
    const label = cap?.dataset.ref ?? pin?.dataset.name;
    stage.dataset.loop = active;
    stage.toggleAttribute("data-single", Boolean(pin));
    heading.textContent = pin ? "Pin " + key + " at U1" : "Input bypass at U1";
    for (const button of caps) {
      button.setAttribute("aria-pressed", String(button === cap));
      for (const number of [button.dataset.vin, button.dataset.gnd]) {
        const pad = contacts.get(number);
        if (active === both || button === cap) pad.dataset.highlight = button.dataset.cap;
        else delete pad.dataset.highlight;
      }
    }
    for (const pad of contacts.values()) pad.toggleAttribute("data-selected", pad === pin);
    reset.setAttribute("aria-pressed", String(active === both));

    const title = document.createElement("strong");
    let action, back;
    if (pin) {
      markContact(pin);
      action = "Locate " + label;
      back = "Inspect pin " + key + " on the package";
      title.textContent = label + " · Pin " + key + ". ";
      description.replaceChildren(title, "Viewed from above, pin 1 is at the lower right. The outlines show where the package contacts meet the top copper.");
    } else if (cap) {
      const { vin, gnd } = cap.dataset;
      action = "Trace " + label;
      back = "Inspect pins " + vin + "–" + gnd + " on the package";
      title.textContent = label + " · VIN " + vin + " / GND " + gnd + ". ";
      description.replaceChildren(title, "The arrows show the change in current at high-side turn-on, from " + label + " to VIN and from GND back to " + label + ".");
    } else {
      action = "Trace input loops";
      back = "Inspect package pins";
      title.textContent = "C7 and C9. ";
      description.replaceChildren(title, "Each 1µF capacitor bypasses one VIN/GND pair. The arrows show the change in current at high-side turn-on.");
    }

    for (const link of [fromBoard, locator, packageLink].filter(Boolean)) link.href = "#pcb-" + active;
    if (packageLink) packageLink.firstChild.nodeValue = action + (label ? " on the PCB " : " on PCB ");
    fromBoard.firstChild.nodeValue = action + " ";
    locator.style.left = (cap?.dataset.assemblyX ?? 49.6522) + "%";
    locator.style.top = (cap?.dataset.assemblyY ?? 53.6460) + "%";
    locator.firstElementChild.textContent = cap?.dataset.ref ?? "U1";
    locator.setAttribute("aria-label", "Inspect " + (label ?? "the input capacitors") + " at U1");
    backToPackage.href = "#package-" + active;
    backToPackage.firstChild.nodeValue = back + " ";
  }

  function selectPackage(key) {
    if (!selector) return;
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
    return key === both || contacts.has(key) || pairFor(key) ? key : null;
  }

  function readFragment() {
    const hash = window.location.hash;
    const target = boardKey(hash);
    if (target) {
      if (selector && pairFor(selector.value)?.dataset.cap !== target && selector.value !== target) selectPackage(target);
      else selectTarget(target);
      figure.dispatchEvent(new Event("pcb:detail"));
      overview.hidden = true;
      panel.hidden = false;
      showSurface(stage.hasAttribute("data-single") ? "copper" : surface);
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
      if (key === both || contacts.has(key) || pairFor(key)) {
        selectPackage(key);
        selector?.focus({ preventScroll: true });
      }
    }
  }

  function inspectFromBoard(key) {
    if (selector) selectPackage(key);
    else selectTarget(key);
    if (boardKey(window.location.hash)) history.replaceState(history.state, "", "#pcb-" + key);
  }

  for (const cap of caps) cap.addEventListener("click", () => inspectFromBoard(cap.dataset.cap), listeners);
  reset.addEventListener("click", () => inspectFromBoard(both), listeners);
  for (const button of surfaces) button.addEventListener("click", () => showSurface(button.dataset.surfaceView), listeners);
  selector?.addEventListener("change", () => selectTarget(selector.value), listeners);
  window.addEventListener("hashchange", readFragment, listeners);
  // Native links preserve Back, modified clicks, and deep links. A repeat click
  // on the current fragment still needs to restore its previously selected view.
  for (const link of [packageLink, fromBoard, locator, backToPackage, panel.querySelector("[data-bypass-back]"), document.querySelector("[data-circuit-pin]")].filter(Boolean)) {
    link.addEventListener("click", event => {
      if (!event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
          link.hash === window.location.hash) readFragment();
    }, listeners);
  }

  if (packageLink) packageLink.hidden = false;
  fromBoard.hidden = locator.hidden = false;
  selectTarget(selector?.value || both);
  readFragment();
})();
