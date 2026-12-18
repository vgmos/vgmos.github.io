---
title: Two-Stage Pipeline SAR ADC
display_title: '<span class="title-compound">Two-Stage</span> Pipeline SAR ADC'
institution: Georgia Tech
period: Spring 2020 · ECE 6414
role: Capacitive DACs, SAR logic, StrongARM comparator and clock distribution
index_note: 25MS/s simulation
date: 2020-04-30
summary: Avinash Dinesh Shylaja and I designed a 25MS/s converter in 45nm CMOS. Every 40ns, the first stage takes a new sample while the second finishes converting the previous one.
description: A two-stage SAR ADC in 45nm CMOS. Explore how a 6-bit coarse code and a 7-bit fine code combine, and how interstage gain reduces input-referred noise.
stylesheets:
  - /css/figures/pipeline-sar.css
---

## From six bits to thirteen {#coarse-and-fine}

<div class="sidenote-group">
  <p>The first successive approximation register (SAR) finds the interval that contains the sample.<sup><a class="sidenote-mark" id="interval-ref" href="#interval-note" role="doc-noteref" aria-label="Read sidenote 1 on interval width">1</a></sup> Its capacitive DAC sets the midpoint of that interval. The difference between the sampled input and the midpoint is the <strong>residue</strong>.</p>
  <aside class="sidenote" id="interval-note" role="note" aria-label="Sidenote 1 on interval width" tabindex="-1"><sup><a class="sidenote-mark" href="#interval-ref" aria-label="Return to the interval reference">1</a></sup> The 6-bit stage divides the differential input range of −1.2V to +1.2V into 64 intervals of 37.5mV each.</aside>
</div>

We amplified the residue by 64 to span the full range of the second SAR. Its seven bits divide each coarse interval into 128 finer steps.

{% include pipeline-sar.html %}

## Scaling the capacitor arrays {#capacitor-sizing}

I used common-mode switching in both capacitive DACs to simplify the SAR logic. The two DAC voltages together give an estimate of the input.

<div class="project-equation" role="region" aria-label="Input reconstruction equation" tabindex="0">
  <math display="block">
    <msub><mi mathvariant="normal">V</mi><mi mathvariant="normal">in</mi></msub>
    <mo>≈</mo>
    <msub><mi mathvariant="normal">V</mi><mi mathvariant="normal">coarse</mi></msub>
    <mo>+</mo>
    <mfrac>
      <msub><mi mathvariant="normal">V</mi><mi mathvariant="normal">fine</mi></msub>
      <mn>64</mn>
    </mfrac>
  </math>
</div>

Every 64µV of noise at the second stage corresponds to just 1µV at the converter input. That let us use 5fF unit capacitors in the second DAC, down from 55fF in the first.

## Simulated performance {#simulation}

Our system simulation used ideal input switches and an ideal interstage amplifier. We characterized the transistor-level amplifier separately.

With a 195kHz input, the signal-to-noise-and-distortion ratio (SNDR) was 71.8dB, or 11.6 effective bits. At 12.3MHz, just below Nyquist, SNDR fell to 70.0dB. Each spectrum used 128 samples.
