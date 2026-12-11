(() => {
  "use strict";

  const figure = document.getElementById("package");
  if (!figure || !CSS.supports("transform-style", "preserve-3d")) return;

  const ui = figure.querySelector("[data-package-interface]");
  const stage = figure.querySelector("[data-package-stage]");
  const chip = figure.querySelector("[data-package-chip]");
  const hint = figure.querySelector("#lt-package-drag");
  const selector = figure.querySelector("#lt-package-pin");
  const detail = figure.querySelector("[data-package-detail]");
  const pins = JSON.parse(ui.querySelector("[data-package-pins]").textContent);
  const views = [...ui.querySelectorAll("[data-package-view]")];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const scope = window.vgmosPageLifecycle?.scope?.(figure);
  const listeners = { signal: scope?.signal };
  const poses = {
    top: new DOMMatrix().rotateAxisAngle(1, 0, 0, 34).rotateAxisAngle(0, 1, 0, 25).rotateAxisAngle(0, 0, 1, -30),
    bottom: new DOMMatrix().rotateAxisAngle(0, 1, 0, 180),
  };
  const length = 300;
  const width = 200;
  const edges = [
    // Reflect the bottom-view coordinates into the four side faces.
    { face: "north", axis: 1, at: 0, length, reflect: true },
    { face: "south", axis: 1, at: width, length, reflect: true },
    { face: "east", axis: 0, at: 0, length: width, reflect: false },
    { face: "west", axis: 0, at: length, length: width, reflect: false },
  ];

  const top = chip.querySelector(".lt-package__top");
  const bottom = chip.querySelector('[data-package-face="bottom"]');
  const sideFaces = new Map(edges.map(edge => [edge.face, chip.querySelector(`[data-package-face="${edge.face}"]`)]));
  const pairs = new Map();
  for (const option of selector.querySelectorAll("option[data-ref]")) {
    for (const pin of option.dataset.pins.split(" ")) pairs.set(pin, option.value);
  }

  // Use each pad's bounds so that the numbers follow the package drawing at any size.
  function pinNumber(number, outline) {
    const label = document.createElement("span");
    label.className = "lt-package__number";
    label.dataset.packagePin = number;
    label.textContent = number;
    const xs = outline.map(([x]) => x);
    const ys = outline.map(([, y]) => y);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const y = (Math.min(...ys) + Math.max(...ys)) / 2;
    label.style.left = `${x / length * 100}%`;
    label.style.top = `${y / width * 100}%`;
    if (ys.includes(0)) label.style.top = "-16px";
    else if (ys.includes(width)) label.style.top = "calc(100% + 16px)";
    else if (xs.includes(0)) label.style.left = "-16px";
    else if (xs.includes(length)) label.style.left = "calc(100% + 16px)";
    else label.classList.add("lt-package__number--center");
    return label;
  }

  const contacts = [];
  for (const { number, outline } of pins) {
    const pad = document.createElement("span");
    pad.className = "lt-package__contact";
    pad.dataset.packagePin = number;
    pad.style.clipPath = `polygon(${outline.map(([x, y]) => `${x / length * 100}% ${y / width * 100}%`).join(", ")})`;
    bottom.append(pad, pinNumber(number, outline));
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
  for (const pad of contacts) {
    const pair = pairs.get(pad.dataset.packagePin);
    if (pair) pad.dataset.pair = pair;
  }

  let pose = poses.top;
  let turn;
  let namedView = "top";
  let drag = null;
  let frame = 0;

  function draw(matrix) {
    pose = matrix;
    chip.style.setProperty("--pose", matrix.toString());
    // Express the fixed upper-left light in package coordinates. Opposing
    // faces have opposite normals, including when the part is upside down.
    const light = matrix.inverse().transformPoint({ x: -0.48, y: -0.6, z: 0.64, w: 0 });
    function shade(face, incidence, facing) {
      face.style.setProperty("--shade", (0.38 * (1 - Math.max(0, incidence))).toFixed(3));
      // WebKit can flatten preserve-3d layers. Cull the rear faces explicitly.
      face.style.visibility = facing > 1e-6 ? "visible" : "hidden";
    }
    shade(top, light.z, matrix.m33);
    shade(bottom, -light.z, -matrix.m33);
    shade(sideFaces.get("east"), light.x, matrix.m13);
    shade(sideFaces.get("west"), -light.x, -matrix.m13);
    shade(sideFaces.get("south"), light.y, matrix.m23);
    shade(sideFaces.get("north"), -light.y, -matrix.m23);
    const span = Math.abs(matrix.m11) + width / length * Math.abs(matrix.m21) + 0.25 * Math.abs(matrix.m31);
    stage.style.setProperty("--shadow-scale", span.toFixed(3));
  }

  function markView(name) {
    namedView = name;
    stage.dataset.view = name;
    hint.textContent = name === "bottom" ? "Select a pin or drag to rotate" : "Drag to rotate";
    for (const button of views) button.setAttribute("aria-pressed", String(button.dataset.packageView === name));
  }

  function stopTurn() {
    cancelAnimationFrame(turn);
    turn = 0;
    stage.removeAttribute("data-turning");
  }

  // Rotate the whole package about one axis, including when a turn starts
  // partway through a drag. All six faces share one pose and light per frame.
  function rotationBetween(from, to) {
    const r = to.multiply(from.inverse());
    const angle = Math.acos(Math.max(-1, Math.min(1, (r.m11 + r.m22 + r.m33 - 1) / 2)));
    let axis = [r.m23 - r.m32, r.m31 - r.m13, r.m12 - r.m21];
    // At exactly half a turn the skew part vanishes. Any nonzero column
    // of R + I then points along the rotation axis.
    if (Math.PI - angle < 1e-6) {
      if (r.m11 >= r.m22 && r.m11 >= r.m33) axis = [1 + r.m11, r.m12, r.m13];
      else if (r.m22 >= r.m33) axis = [r.m21, 1 + r.m22, r.m23];
      else axis = [r.m31, r.m32, 1 + r.m33];
    }
    return { axis, degrees: angle * 180 / Math.PI };
  }

  function turnTo(name) {
    if (namedView === name) return;
    stopTurn();
    markView(name);
    const from = pose;
    const to = poses[name];
    const { axis, degrees } = rotationBetween(from, to);
    if (motion.matches || degrees < 0.01) return draw(to);

    const start = performance.now();
    stage.setAttribute("data-turning", "");
    function tick(now) {
      const t = Math.max(0, (now - start) / 360);
      if (t >= 1) {
        draw(to);
        stopTurn();
        return;
      }
      const rotation = new DOMMatrix().rotateAxisAngle(...axis, degrees * t * t * (3 - 2 * t));
      draw(rotation.multiply(from));
      turn = requestAnimationFrame(tick);
    }
    turn = requestAnimationFrame(tick);
  }

  function inspect(value) {
    let title = "";
    let description = "";
    let selected = [];
    const option = selector.selectedOptions[0];
    if (value === "input-loops") {
      title = "Pins 4–5 and 8–7";
      description = "C7 and C9 each connect a VIN pad to its adjacent ground return on the evaluation board.";
      selected = option.dataset.pins.split(" ").map(Number);
    } else if (option?.dataset.pins) {
      selected = option.dataset.pins.split(" ").map(Number);
      title = `VIN ${selected[0]} and GND ${selected[1]}`;
      description = `${option.dataset.ref} is the 1µF input bypass capacitor across this pair on the evaluation board.`;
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

  const circuit = document.getElementById("lt83402-circuit");
  if (circuit) {
    const controls = circuit.querySelector(".lt-circuit__controls");
    const link = controls.querySelector("[data-circuit-pin]");
    const buttons = controls.querySelectorAll("[data-net]");
    const wires = circuit.querySelectorAll("[data-wire]");
    for (const button of buttons) {
      button.addEventListener("click", () => {
        const active = button.getAttribute("aria-pressed") !== "true";
        const { net, pin } = button.dataset;
        for (const item of buttons) item.setAttribute("aria-pressed", String(active && item === button));
        for (const wire of wires) wire.toggleAttribute("data-active", active && wire.dataset.wire === net);
        link.hidden = !active;
        link.href = "#package-" + pin;
        link.textContent = "Pin " + pin + " ↓";
        link.setAttribute("aria-label", "Inspect pin " + pin + " (" + net + ") on the package");
      }, listeners);
    }
    controls.hidden = false;
  }
  motion.addEventListener("change", event => {
    if (event.matches && turn) {
      stopTurn();
      draw(poses[namedView]);
    }
  }, listeners);
  stage.addEventListener("pointerdown", event => {
    if (drag || event.button !== 0 || !chip.contains(event.target)) return;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      degreesPerPixel: 155 / chip.offsetWidth,
      pin: event.target.closest("[data-package-pin]")?.dataset.packagePin,
    };
    stage.setPointerCapture(event.pointerId);
  }, listeners);
  function paintDrag() {
    frame = 0;
    if (!drag?.pose) return;
    // Rotate about screen axes so a horizontal pull also turns an upside-down part.
    const { dx, dy } = drag;
    const rotation = new DOMMatrix().rotateAxisAngle(-dy, dx, 0, Math.hypot(dx, dy) * drag.degreesPerPixel);
    draw(rotation.multiply(drag.pose));
  }
  stage.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.pose) {
      if (Math.hypot(dx, dy) < 4) return;
      stopTurn();
      drag.pose = pose;
      stage.setAttribute("data-dragging", "");
      markView("");
    }
    drag.dx = dx;
    drag.dy = dy;
    if (!frame) frame = requestAnimationFrame(paintDrag);
  }, listeners);
  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    // Touch can transfer implicit capture from a pad to the stage.
    if (event.type === "lostpointercapture" && event.target !== stage) return;
    if (frame) {
      cancelAnimationFrame(frame);
      paintDrag();
    }
    const pin = !drag.pose && event.type === "pointerup" ? drag.pin : null;
    drag = null;
    stage.removeAttribute("data-dragging");
    if (pin) {
      selector.value = pin;
      selector.dispatchEvent(new Event("change", { bubbles: true }));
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
    stopTurn();
    markView("");
    draw(new DOMMatrix().rotate(step[0], step[1], 0).multiply(pose));
  }, listeners);

  scope?.onCleanup(() => {
    stopTurn();
    cancelAnimationFrame(frame);
  });
  figure.querySelector("[data-package-fallback]").remove();
  draw(poses.top);
  markView("top");
  ui.hidden = false;
})();
