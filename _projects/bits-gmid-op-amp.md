---
title: gm/ID Op-Amp Sizing
display_title: "<var>g</var><sub>m</sub>/<var>I</var><sub>D</sub> Op-Amp Sizing"
institution: BITS Pilani
period: 2017
role: Course project with Dr. Pravin Mane
date: 2017-08-27
summary: I used simulated transistor curves to size a single-stage amplifier in 45nm CMOS. For a given input transconductance, I could trade bias current for gate capacitance.
description: How I sized a single-stage OTA from simulated transistor curves and weighed the saving in drain current against the added gate capacitance.
---

The load capacitance and unity-gain bandwidth set the transconductance I needed from the input pair.

## Extracting the transistor curves {#why-gmid-replaces-overdrive-voltage}

For each channel length, I swept the gate voltage in Cadence Virtuoso. The slope of the drain current curve gives the transconductance, <var>g</var><sub>m</sub>.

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
  <p>I divided this slope by the drain current to get <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> at each bias point.<sup><a class="sidenote-mark" id="overdrive-ref" href="#overdrive-note" role="doc-noteref" aria-label="Read sidenote 1 on overdrive voltage">1</a></sup></p>
  <aside class="sidenote" id="overdrive-note" role="note" aria-label="Sidenote 1 on overdrive voltage" tabindex="-1"><sup><a class="sidenote-mark" href="#overdrive-ref" aria-label="Return to the overdrive-voltage reference">1</a></sup> For a long-channel MOSFET in strong inversion, the square law gives <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> ≈ 2/<var>V</var><sub>OV</sub>, where <var>V</var><sub>OV</sub> is the gate overdrive.</aside>
</div>

## From current to width {#turning-sizing-into-a-lookup-flow}

For a given <var>g</var><sub>m</sub>, doubling <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> halves the drain current. To find the transistor width, I divided the required current by the simulated current per unit width at that bias point.

Biasing the input pair closer to weak inversion saves current. At a fixed channel length, maintaining the same <var>g</var><sub>m</sub> usually requires wider transistors. The preceding stage must then drive more gate capacitance.

### Further reading

F. Silveira, D. Flandre and P. G. A. Jespers describe the [<span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> sizing method](https://doi.org/10.1109/4.535416) in the *IEEE Journal of Solid-State Circuits* (1996).
