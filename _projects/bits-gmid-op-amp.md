---
title: gm/ID Op-Amp Sizing
display_title: "<var>g</var><sub>m</sub>/<var>I</var><sub>D</sub> Op-Amp Sizing"
institution: BITS Pilani
period: 2017
role: Undergraduate course project (EEE F366)
kind: project
featured: false
topics:
  - analog design
  - gm/ID
  - Cadence Virtuoso
  - CMOS
status: Course project, 2017
date: 2017-08-27
summary: Square-law hand equations fail in 45nm CMOS. This project sizes an OTA from simulated transconductance-efficiency curves instead.
description: A BITS Pilani study of gm/ID transistor sizing in Cadence Virtuoso, explaining why square-law sizing breaks in 45nm CMOS and how transconductance efficiency governs OTA tradeoffs.
---

Textbook analog sizing begins with the long-channel square-law equation: pick an overdrive voltage, solve for <span class="math-inline"><var>W</var>/<var>L</var></span>, and iterate in SPICE. In a 45nm CMOS process, this recipe fails. Velocity saturation, mobility degradation, and drain-induced barrier lowering distort the quadratic <span class="math-inline"><var>I</var><sub>D</sub>–<var>V</var><sub>OV</sub></span> curve. Moreover, power-constrained analog stages often operate in **moderate inversion**, between the weak- and strong-inversion asymptotes of the textbook.

In 2017, for EEE F366 with Dr. Pravin Mane at BITS Pilani, I studied the <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> methodology in Cadence Virtuoso using the 45nm GPDK. I sized a single-stage OTA (operational transconductance amplifier) from pre-characterized device sweeps; extending the stage into a compensated two-stage unbuffered op-amp remained the follow-on design goal.

## Why <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> replaces overdrive voltage

A transistor's small-signal transconductance measures how strongly drain current responds to a gate-source perturbation at fixed drain-source and body-source voltages.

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
  <p>Transconductance sets amplifier gain, gain-bandwidth product, and input-referred thermal noise. Dividing by bias current yields <strong>transconductance efficiency</strong>, <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span>, the transconductance obtained per microamp of bias current (<a href="https://doi.org/10.1109/4.535416">Silveira, Flandre, and Jespers, 1996</a>).<sup><a class="sidenote-mark" id="overdrive-ref" href="#overdrive-note" role="doc-noteref" aria-label="Read sidenote 1 on overdrive voltage">1</a></sup></p>
  <aside class="sidenote" id="overdrive-note" role="note" aria-label="Sidenote 1 on overdrive voltage" tabindex="-1"><sup><a class="sidenote-mark" href="#overdrive-ref" aria-label="Return to the overdrive-voltage reference">1</a></sup> <span class="math-inline"><var>V</var><sup>*</sup> = 2/(<var>g</var><sub>m</sub>/<var>I</var><sub>D</sub>)</span> serves as a model-independent proxy for overdrive voltage.</aside>
</div>

<span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> tracks channel inversion smoothly from weak through strong inversion and does not depend on device width. It therefore exposes the core analog tradeoff:

- **Higher <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> (weak to moderate inversion)** maximizes current efficiency and lowers the drain-source saturation voltage (preserving output swing headroom), **at the cost of** wide transistors, large parasitic gate capacitance <var>C</var><sub>gg</sub>, and lower transit frequency <span class="math-inline"><var>f</var><sub>T</sub> ≈ <var>g</var><sub>m</sub>/(2π<var>C</var><sub>gg</sub>)</span>.
- **Lower <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> (strong inversion)** gives compact devices and higher <var>f</var><sub>T</sub> for speed, **at the cost of** higher bias current and tighter voltage headroom.

## Turning sizing into a lookup flow

Pre-characterizing NMOS and PMOS devices in Cadence across channel length <var>L</var> and inversion level turns OTA sizing from trial and error into a repeatable three-step sequence:

1. Choose each transistor's channel length <var>L</var> to balance intrinsic gain (<span class="math-inline"><var>g</var><sub>m</sub><var>r</var><sub>o</sub></span>) and matching area against speed (<var>f</var><sub>T</sub>).
2. Choose <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> by circuit role: higher for an input differential pair where current efficiency and low input-referred thermal-noise power spectral density (<span class="math-inline">∝ 1/<var>g</var><sub>m</sub></span>) dominate; lower for current mirrors and active loads to reduce output current-noise power spectral density (<span class="math-inline">∝ <var>g</var><sub>m</sub></span>) and fractional current error at fixed <var>V</var><sub>GS</sub> (<span class="math-inline">|Δ<var>I</var><sub>D</sub>|/<var>I</var><sub>D</sub></span> ≈ <span class="math-inline">(<var>g</var><sub>m</sub>/<var>I</var><sub>D</sub>)&thinsp;|Δ<var>V</var><sub>TH</sub>|</span>), as well as on high-speed nodes where parasitic capacitance dominates.
3. Combine the required <var>g</var><sub>m</sub> (set by gain-bandwidth and load capacitance) with <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> to fix bias current <var>I</var><sub>D</sub>, read normalized current density <span class="math-inline"><var>I</var><sub>D</sub>/<var>W</var></span> from the simulated curves, and obtain device width as <span class="math-inline"><var>W</var> = <var>I</var><sub>D</sub>/(<var>I</var><sub>D</sub>/<var>W</var>)</span>.

Even with exact device lookup tables, <span class="math-inline"><var>g</var><sub>m</sub>/<var>I</var><sub>D</sub></span> does not remove the circuit tradeoffs. Gain, gain-bandwidth product, slew rate, self-loading capacitance, and swing still trade against one another. The method makes each tradeoff visible on the first pass instead of hiding it in repeated SPICE iterations.

## Further reading

- F. Silveira, D. Flandre, and P. G. A. Jespers, ["A <var>g</var><sub>m</sub>/<var>I</var><sub>D</sub> based methodology for the design of CMOS analog circuits and its application to the synthesis of a silicon-on-insulator micropower OTA,"](https://doi.org/10.1109/4.535416) IEEE Journal of Solid-State Circuits, vol. 31, no. 9, pp. 1314–1319, 1996.
