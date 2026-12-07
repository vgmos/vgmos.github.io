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
  const poses = {
    top: new DOMMatrix().rotateAxisAngle(1, 0, 0, 28).rotateAxisAngle(0, 0, 1, -20),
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
  let turn;
  let namedView = "top";
  let drag = null;
  let frame = 0;

  function draw(matrix) {
    pose = matrix;
    chip.style.transform = matrix.toString();
  }

  function markView(name) {
    namedView = name;
    for (const button of views) button.setAttribute("aria-pressed", String(button.dataset.packageView === name));
  }

  function stopTurn() {
    if (!turn) return;
    const visible = new DOMMatrix(getComputedStyle(chip).transform);
    turn.cancel();
    turn = null;
    draw(visible);
  }

  function turnTo(name) {
    if (namedView === name) return;
    stopTurn();
    const from = pose.toString();
    markView(name);
    draw(poses[name]);
    if (motion.matches) return;
    // Matrix interpolation takes the shortest rotation and runs on the compositor.
    const animation = chip.animate([{ transform: from }, { transform: pose.toString() }],
      { duration: 360, easing: "cubic-bezier(.3, 0, .2, 1)" });
    turn = animation;
    animation.onfinish = () => { if (turn === animation) turn = null; };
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
    turn?.cancel();
    cancelAnimationFrame(frame);
  });
  figure.querySelector("[data-package-fallback]").remove();
  ui.hidden = false;
})();
