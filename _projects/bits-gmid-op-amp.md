---
title: gm/ID Op-Amp Sizing
display_title: "<var>g</var><sub>m</sub>/<var>I</var><sub>D</sub> Op-Amp Sizing"
institution: BITS Pilani
period: 2017
role: Undergraduate course project (EEE F366)
date: 2017-08-27
summary: How much bias current does it take to get 1mS of transconductance?
description: How I used simulated gm/ID and current density curves in Cadence Virtuoso to size a single-stage OTA in the 45nm GPDK.
---

Suppose I need 1mS from an input transistor. At <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> = 10V<sup>−1</sup>, I need 100µA. At 20V<sup>−1</sup>, I need only 50µA. Why spend the extra 50µA?

In Dr. Pravin Mane’s EEE F366 course at BITS Pilani, I sized a single-stage OTA from NMOS and PMOS curves I simulated in Cadence Virtuoso with the 45nm GPDK. I planned to extend it to a compensated two-stage op-amp.

## What the bias current buys {#why-gmid-replaces-overdrive-voltage}

Transconductance <var>g</var><sub>m</sub> tells me how much the drain current changes for a small change in gate voltage. I hold the drain, source and body voltages fixed.

<div class="project-equation" role="region" aria-label="Transconductance equation" tabindex="0">
  <math display="block">
    <msub><mi mathvariant="normal">g</mi><mi mathvariant="normal">m</mi></msub><mo>=</mo>
    <msub>
      <mrow>
        <mo>(</mo>
        <mfrac>
          <mrow><mo>∂</mo><msub><mi mathvariant="normal">I</mi><mi mathvariant="normal">D</mi></msub></mrow>
          <mrow><mo>∂</mo><msub><mi mathvariant="normal">V</mi><mi mathvariant="normal">GS</mi></msub></mrow>
        </mfrac>
        <mo>)</mo>
      </mrow>
      <mrow><msub><mi mathvariant="normal">V</mi><mi mathvariant="normal">DS</mi></msub><mo>,</mo><msub><mi mathvariant="normal">V</mi><mi mathvariant="normal">BS</mi></msub></mrow>
    </msub>
  </math>
</div>

<div class="sidenote-group">
  <p>Dividing by <var>I</var><sub>D</sub> gives the <a href="https://doi.org/10.1109/4.535416">transconductance per unit of bias current</a>. For a long-channel device in strong inversion, the square law gives <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub> ≈ 2/<var>V</var><sub>OV</sub></span>. In 45nm CMOS, velocity saturation and mobility degradation make that estimate less useful. I read the ratio from a simulated device curve.<sup><a class="sidenote-mark" id="overdrive-ref" href="#overdrive-note" role="doc-noteref" aria-label="Read sidenote 1 on overdrive voltage">1</a></sup></p>
  <aside class="sidenote" id="overdrive-note" role="note" aria-label="Sidenote 1 on overdrive voltage" tabindex="-1"><sup><a class="sidenote-mark" href="#overdrive-ref" aria-label="Return to the overdrive-voltage reference">1</a></sup> <span class="math-inline"><var>V</var><sup>*</sup> = 2/(<var>g</var><sub>m</sub>/<var>I</var><sub>D</sub>)</span> equals the overdrive voltage in the square-law model. I can still calculate it from the simulated curve in moderate inversion.</aside>
</div>

Back to the 50µA device. At a given channel length, moving toward weak inversion raises <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> but lowers the current per unit width. To get the same 1mS, I generally need a wider transistor. Its extra gate capacitance loads the preceding stage and lowers <span class="math-inline"><var>f</var><sub>T</sub> ≈ <var>g</var><sub>m</sub>/(2π<var>C</var><sub>gg</sub>)</span>.

## From current to width {#turning-sizing-into-a-lookup-flow}

1. **Choose a length.** I compare intrinsic gain <span class="math-inline"><var>g</var><sub>m</sub><var>r</var><sub>o</sub></span> and transit frequency <var>f</var><sub>T</sub> at the expected drain voltage.
2. **Set the current.** For the input pair, the load capacitance and unity-gain bandwidth set the required <var>g</var><sub>m</sub>. Dividing by the chosen <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> gives <var>I</var><sub>D</sub>.
3. **Read the width.** At that same bias point, the device sweep gives <span class="math-inline"><var>I</var><sub>D</sub>/<var>W</var></span>. Dividing <var>I</var><sub>D</sub> by this current density gives the width.

I’d choose a different ratio for a current mirror. At a fixed gate voltage, a threshold mismatch <span class="math-inline">Δ<var>V</var><sub>TH</sub></span> produces a fractional current error of about <span class="math-inline">(<var>g</var><sub>m</sub>/<var>I</var><sub>D</sub>)&thinsp;|Δ<var>V</var><sub>TH</sub>|</span>. For the same mismatch, the 20V<sup>−1</sup> device has twice the error of the 10V<sup>−1</sup> device.

## Further reading

- F. Silveira, D. Flandre, and P. G. A. Jespers, ["A <var>g</var><sub>m</sub>/<var>I</var><sub>D</sub> based methodology for the design of CMOS analog circuits and its application to the synthesis of a silicon-on-insulator micropower OTA,"](https://doi.org/10.1109/4.535416) IEEE Journal of Solid-State Circuits, vol. 31, no. 9, pp. 1314–1319, 1996.
