// Two adjacent coarse intervals of an ideal 6 + 7 bit pipeline.
const spanMv = 2400;
const gain = 64;
const fineLevels = 128;
const coarseWidthMv = spanMv / gain;
const firstInterval = 38;

export default function mountTransfer(figure) {
  const slider = figure.querySelector("input");
  const marker = figure.querySelector("[data-marker]");
  const input = figure.querySelector("[data-input]");
  const residue = figure.querySelector("[data-residue]");
  const coarse = figure.querySelector("[data-coarse]");
  const fine = figure.querySelector("[data-fine]");
  const code = figure.querySelector("[data-code]");

  function update() {
    // Sample bin centers so even the two steps next to the boundary are unambiguous.
    const step = slider.valueAsNumber + 0.5;
    const inputMv = (firstInterval + step / fineLevels) * coarseWidthMv - spanMv / 2;
    const coarseCode = Math.floor((inputMv + spanMv / 2) / coarseWidthMv);
    const midpointMv = (coarseCode + 0.5) * coarseWidthMv - spanMv / 2;
    const amplifiedMv = (inputMv - midpointMv) * gain;
    const position = amplifiedMv / spanMv + 0.5;
    const fineCode = Math.floor(position * fineLevels);
    const outputCode = coarseCode * fineLevels + fineCode;

    marker.style.left = step / (2 * fineLevels) * 100 + "%";
    marker.style.bottom = position * 100 + "%";
    input.textContent = inputMv.toFixed(2) + " mV";
    residue.textContent = (amplifiedMv > 0 ? "+" : "−") + (Math.abs(amplifiedMv) / 1000).toFixed(3) + " V";
    coarse.textContent = coarseCode;
    fine.textContent = fineCode;
    code.textContent = outputCode;
    slider.setAttribute("aria-valuetext",
      input.textContent + ", coarse " + coarseCode + ", fine " + fineCode + ", output " + outputCode);
  }

  slider.addEventListener("input", update, { signal: figure.closest("main").vgmosSignal });
  update();
  slider.hidden = false;
}
