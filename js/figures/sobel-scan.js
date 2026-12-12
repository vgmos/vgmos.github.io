// The 18 × 12 example has 16 × 10 valid centers for a 3 × 3 window.
export function mountScan(figure) {
  if (!figure) return;
  const controls = figure.querySelector(".scan-example__controls");
  const play = controls.querySelector("button");
  const slider = controls.querySelector("input");
  const cursor = figure.querySelector("[data-scan-window]");
  const mask = figure.querySelector("[data-unprocessed]");
  const last = Number(slider.max);
  let timer;

  function draw() {
    const x = 1 + slider.valueAsNumber % 16;
    const y = 1 + Math.floor(slider.valueAsNumber / 16);
    cursor.setAttribute("transform", `translate(${x} ${y})`);
    // Reveal completed rows and the current row up to the window center.
    mask.setAttribute("d", `M${x + 1} ${y}H17V11H1V${y + 1}H${x + 1}Z`);
    slider.setAttribute("aria-valuetext", `Row ${y} of 10, column ${x} of 16`);
  }

  function pause() {
    clearInterval(timer);
    timer = null;
    play.textContent = slider.valueAsNumber === last ? "Replay" : "Run scan";
  }

  play.addEventListener("click", () => {
    if (timer) return pause();
    if (slider.valueAsNumber === last) slider.value = "0";
    play.textContent = "Pause";
    draw();
    timer = setInterval(() => {
      slider.stepUp();
      draw();
      if (slider.valueAsNumber === last) pause();
    }, 65);
  });
  // Home at the first pixel and End at the last need not fire an input event.
  slider.addEventListener("pointerdown", pause);
  slider.addEventListener("keydown", event => {
    if (/^(Arrow(Left|Right|Up|Down)|Home|End|Page(Up|Down))$/.test(event.key)) pause();
  });
  slider.addEventListener("input", () => { pause(); draw(); });
  const signal = figure.closest("main").vgmosSignal;
  signal?.addEventListener("abort", pause, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  }, { signal });
  draw();
  cursor.removeAttribute("visibility");
  controls.hidden = false;
}
