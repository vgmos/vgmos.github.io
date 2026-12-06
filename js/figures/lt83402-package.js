(() => {
  "use strict";

  const figure = document.getElementById("package");
  if (!figure || !CSS.supports("transform-style", "preserve-3d")) return;

  const ui = figure.querySelector("[data-package-interface]");
  const stage = figure.querySelector("[data-package-stage]");
  const chip = figure.querySelector("[data-package-chip]");
  const selector = figure.querySelector("#lt-package-pin");
  const detail = figure.querySelector("[data-package-detail]");
  const pins = JSON.parse(ui.querySelector("[data-package-pins]").textContent);
  const views = [...ui.querySelectorAll("[data-package-view]")];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scope = window.vgmosPageLifecycle?.scope?.(figure);
  const listeners = { signal: scope?.signal };
  const poses = { top: [28, -20], bottom: [180, 180] };
  const length = 300;
  const width = 200;
  const edges = [
    // Reflect the bottom-view coordinates into the four side faces.
    { face: "north", axis: 1, at: 0, length, reflect: true },
    { face: "south", axis: 1, at: width, length, reflect: true },
    { face: "east", axis: 0, at: 0, length: width, reflect: false },
    { face: "west", axis: 0, at: length, length: width, reflect: false },
  ];

  const bottom = chip.querySelector('[data-package-face="bottom"]');
  const sideFaces = new Map(edges.map(edge => [edge.face, chip.querySelector(`[data-package-face="${edge.face}"]`)]));
  const contacts = [];
  for (const { number, outline } of pins) {
    const pad = document.createElement("span");
    pad.className = "lt-package__contact";
    pad.dataset.packagePin = number;
    pad.style.clipPath = `polygon(${outline.map(([x, y]) => `${x / length * 100}% ${y / width * 100}%`).join(", ")})`;
    bottom.append(pad);
    contacts.push(pad);

    for (const edge of edges) {
      const stops = outline.filter(point => point[edge.axis] === edge.at)
        .map(point => edge.reflect ? edge.length - point[1 - edge.axis] : point[1 - edge.axis]);
      if (stops.length < 2) continue;
      const lo = Math.min(...stops);
      const hi = Math.max(...stops);
      const terminal = document.createElement("span");
      terminal.className = "lt-package__contact";
      terminal.dataset.packagePin = number;
      terminal.style.insetInlineStart = `${lo / edge.length * 100}%`;
      terminal.style.inlineSize = `${(hi - lo) / edge.length * 100}%`;
      sideFaces.get(edge.face).append(terminal);
      contacts.push(terminal);
    }
  }

  let pose = poses.top;
  let turn = 0;
  let drag = null;

  function draw(pitch, yaw) {
    pose = [pitch, yaw];
    chip.style.setProperty("--package-pitch", `${pitch}deg`);
    chip.style.setProperty("--package-yaw", `${yaw}deg`);
  }

  function markView(name) {
    for (const button of views) button.setAttribute("aria-pressed", String(button.dataset.packageView === name));
  }

  function turnTo(name) {
    cancelAnimationFrame(turn);
    markView(name);
    const target = poses[name];
    if (motion.matches) {
      draw(...target);
      return;
    }
    const start = pose;
    const delta = target.map((angle, i) => ((((angle - start[i]) % 360) + 540) % 360) - 180);
    const startedAt = performance.now();
    function tick(now) {
      const t = Math.min((now - startedAt) / 380, 1);
      const eased = t * t * (3 - 2 * t);
      draw(start[0] + delta[0] * eased, start[1] + delta[1] * eased);
      if (t < 1) turn = requestAnimationFrame(tick);
      else draw(...target);
    }
    turn = requestAnimationFrame(tick);
  }

  function inspect(value) {
    let title = "";
    let description = "";
    let selected = [];
    if (value === "input-loops") {
      title = "Pins 4–5 and 8–7";
      description = "Each VIN pad sits beside its own ground return. Placing a bypass capacitor across each pair keeps the two pulsed current loops short.";
      selected = [4, 5, 7, 8];
    } else if (value) {
      const pin = pins.find(item => item.number === Number(value));
      title = `Pin ${pin.number} · ${pin.name}`;
      description = pin.description;
      selected = [pin.number];
    }
    for (const pad of contacts) pad.toggleAttribute("data-selected", selected.includes(Number(pad.dataset.packagePin)));
    detail.replaceChildren();
    if (selected.length === 0) return;

    const label = document.createElement("strong");
    label.textContent = title + ". ";
    detail.append(label, description);
    turnTo("bottom");
  }

  for (const button of views) {
    button.addEventListener("click", () => turnTo(button.dataset.packageView), listeners);
  }
  selector.addEventListener("change", () => inspect(selector.value), listeners);
  motion.addEventListener("change", event => {
    if (!event.matches) return;
    const active = views.find(button => button.getAttribute("aria-pressed") === "true");
    if (active) turnTo(active.dataset.packageView);
  }, listeners);
  stage.addEventListener("pointerdown", event => {
    if (drag || event.button !== 0 || !chip.contains(event.target)) return;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      pin: event.target.closest("[data-package-pin]")?.dataset.packagePin,
    };
    stage.setPointerCapture(event.pointerId);
  }, listeners);
  stage.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.pose) {
      if (Math.hypot(dx, dy) < 4) return;
      cancelAnimationFrame(turn);
      drag.pose = pose;
      stage.setAttribute("data-dragging", "");
      markView("");
    }
    draw(drag.pose[0] - dy * 0.7, drag.pose[1] + dx * 0.7);
  }, listeners);
  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    // Touch can transfer implicit capture from a pad to the stage.
    if (event.type === "lostpointercapture" && event.target !== stage) return;
    const pin = !drag.pose && event.type === "pointerup" ? drag.pin : null;
    drag = null;
    stage.removeAttribute("data-dragging");
    if (pin) {
      selector.value = pin;
      inspect(pin);
    }
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    stage.addEventListener(type, endDrag, listeners);
  }
  stage.addEventListener("keydown", event => {
    const step = {
      ArrowUp: [15, 0], ArrowDown: [-15, 0],
      ArrowRight: [0, 15], ArrowLeft: [0, -15],
    }[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    cancelAnimationFrame(turn);
    markView("");
    draw(pose[0] + step[0], pose[1] + step[1]);
  }, listeners);

  scope?.onCleanup(() => cancelAnimationFrame(turn));
  figure.querySelector("[data-package-fallback]").remove();
  ui.hidden = false;
})();
