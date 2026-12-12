---
title: High-Order Noise-Shaping SAR ADC
display_title: '<span class="title-compound">High-Order</span> <span class="title-compound">Noise-Shaping</span> SAR ADC'
institution: Georgia Tech
period: Fall 2019
papers:
  - venue: IEEE ISSCC
    full_venue: IEEE International Solid-State Circuits Conference
    month: "2021-02"
    doi: 10.1109/ISSCC42613.2021.9365990
  - venue: IEEE JSSC
    full_venue: IEEE Journal of Solid-State Circuits
    month: "2021-12"
    doi: 10.1109/JSSC.2021.3108620
role: Behavioral modeling and architecture exploration, GAMMA group (Prof. Shaolan Li)
date: 2021-09-09
summary: In one of my 9-bit SAR models, raising the feedback gain by about 6% cost me 4dB of margin.
description: Seven noise-shaping SAR ADC loops modeled at Georgia Tech. How conversion residue, NTF zero placement and feedback gain affect in-band quantization noise.
candidates:
  - loop: 2nd-order EF
    osr4: "75.08"
    osr8: "89.86"
    settings: '<var>K</var><sub>EF</sub> = 1.6647 / 1.9034'
  - loop: 3rd-order EF
    osr4: "77.56"
    osr8: "96.47"
    settings: '<var>K</var><sub>EF</sub> = 2.7012 / 2.9786'
  - loop: 3rd-order EF, optimized taps
    osr4: "83.53"
    osr8: "104.02"
    settings: '<var>K</var><sub>EF</sub> = 2.5736 / 2.8893<br>(<var>k</var><sub>2</sub>, <var>k</var><sub>3</sub>) = (0.9754, 0.3581) / (0.9935, 0.3393)'
  - loop: 3rd-order EF–EF
    osr4: "81.10"
    osr8: "102.82"
    settings: '(<var>K</var><sub>1</sub>, <var>K</var><sub>2</sub>) = (0.8974, 1.5057) / (0.9838, 1.8373)'
  - loop: 3rd-order CIFF–EF
    osr4: "80.92"
    osr8: "100.17"
    settings: '<var>K</var><sub>2</sub> = 1.5265 / 1.8688<br><var>p</var> = 0.8 at both ratios'
  - loop: 4th-order 2EF–2EF
    osr4: "87.70"
    osr8: "115.23"
    settings: '(<var>K</var><sub>1</sub>, <var>K</var><sub>2</sub>) = (1.58, 1.58) / (1.81, 1.95)'
  - loop: 4th-order 2CIFF–2EF
    osr4: "85.66"
    osr8: "113.58"
    settings: '(<var>K</var><sub>1</sub>, <var>p</var>) = (1.45, 0.82) / (1.8117, 0.9618)'
---

In the fall of 2019, I compared seven ways to feed back the charge left on a SAR ADC’s capacitor array. I wanted to know how accurately we’d have to set the gain to keep the quantization noise below our target.

## Why noise-shape a <span class="technical-term">SAR</span>

When the last bit is decided, the capacitive DAC still holds the difference between the sampled input and the DAC output. A conventional SAR discards this **conversion residue**. A [noise-shaping SAR](https://doi.org/10.1109/OJSSCS.2021.3119910) saves it for the next conversion.

Suppose I round one sample *up* by half an LSB. The residue is then negative. Adding it to the next input shifts that input *down* by half an LSB. With unity feedback and a one-sample delay, the output error is <span class="math-inline"><var>e</var>[<var>n</var>] − <var>e</var>[<var>n</var> − 1]</span>, where <var>e</var> is the quantizer error.

Average that difference over a block of samples. All the intermediate errors cancel. Only the two end terms remain. This is why a low-pass filter after the converter can reject so much of the quantization noise.

<div class="sidenote-group">
  <p>With a feedback filter <span class="math-inline"><var>H</var>(<var>z</var>)</span>, the error-feedback (EF) loop has a noise transfer function <span class="math-inline">NTF(<var>z</var>) = 1 − <var>H</var>(<var>z</var>)</span>.<sup><a class="sidenote-mark" id="unit-delay-ref" href="#unit-delay-note" role="doc-noteref" aria-label="Read sidenote 1 on unit delay">1</a></sup> A higher-order filter gives me more zeros to place. Moving a conjugate pair away from DC along the unit circle puts a notch inside the signal band and can reduce the total noise in that band.</p>
  <aside class="sidenote" id="unit-delay-note" role="note" aria-label="Sidenote 1 on unit delay" tabindex="-1"><sup><a class="sidenote-mark" href="#unit-delay-ref" aria-label="Return to the unit-delay reference">1</a></sup> A single delay gives <span class="math-inline"><var>H</var>(<var>z</var>) = <var>z</var><sup>−1</sup></span>. At DC, <span class="math-inline"><var>z</var> = 1</span> and the NTF is zero.</aside>
</div>

## What I modeled

I modeled a 9-bit quantizer in MATLAB and Simulink at oversampling ratios (OSRs) of 4 and 8. I compared second- through fourth-order EF loops and cascades that included a feed-forward integrator (CIFF) stage.

For each set of gains and tap weights, I used `freqz` to evaluate the NTF. Integrating the quantization-noise density weighted by <span class="math-inline">|NTF|<sup>2</sup></span> over the signal band gave me the noise power for the signal-to-quantization-noise ratio (SQNR).

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/noise-shaping-sar-adc/mod3-ef-architecture.png' | relative_url }}" alt="Behavioral third-order error-feedback noise-shaping SAR ADC loop model with delayed feedback paths and coefficients k1, k2, k3, and Kef." width="911" height="501" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Third-order EF loop model in Simulink.</strong> I swept <var>K</var><sub>EF</sub> and the three delayed taps to move the NTF zeros.</figcaption>
</figure>

## Why sensitivity beats peak <span class="technical-term">SQNR</span>

The third-order CIFF–EF loop below had to clear 96dB at OSR 8. I could set the gain to four decimal places in MATLAB. In the circuit, capacitor ratios, dynamic-amplifier gain and settling would decide where it landed.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/noise-shaping-sar-adc/mod3-ciff-ef-osr8-sensitivity.png' | relative_url }}" alt="Sensitivity sweep showing simulated SQNR versus K_EF for a third-order CIFF-EF noise-shaping SAR candidate at OSR 8, with a narrow peak near 100dB and a 96dB reference line." width="751" height="669" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Gain tolerance.</strong> The model peaks at 100.2dB near <span class="math-inline"><var>K</var><sub>EF</sub> = 1.87</span>. It crosses the 96dB line just before 1.99.</figcaption>
</figure>

The two sides of the peak are different. Reducing the gain to 1.80 still leaves over 2dB of margin. Raising it to 2.00 misses the target. I’d want to know which way the gain is likely to move before choosing the nominal value.

## Results

These are peak simulated SQNRs for the same 9-bit quantizer. At OSR 8, optimizing two taps in a single third-order EF loop bought me 7.55dB, more than cascading two EF stages did.

<p class="project-table__hint" id="results-table-hint">Scroll to compare both columns →</p>
<div class="project-table" role="region" tabindex="0" aria-label="Noise-shaping candidate results" aria-describedby="results-table-hint">
  <table aria-label="Peak simulated SQNR by oversampling ratio">
    <thead>
      <tr><th scope="col">Loop</th><th scope="col">OSR 4</th><th scope="col">OSR 8</th></tr>
    </thead>
    <tbody>
      {% for candidate in page.candidates %}
      <tr><th scope="row">{{ candidate.loop }}</th><td>{{ candidate.osr4 }}dB</td><td>{{ candidate.osr8 }}dB</td></tr>
      {% endfor %}
    </tbody>
  </table>
</div>

<details class="project-settings" id="loop-coefficients">
  <summary>Loop coefficients at peak SQNR</summary>
  <p>Each pair of settings lists OSR 4 first, then OSR 8.</p>
  <dl class="glossary-list">
    {% for candidate in page.candidates %}
    <div class="glossary-list__item"><dt>{{ candidate.loop }}</dt><dd>{{ candidate.settings }}</dd></div>
    {% endfor %}
  </dl>
</details>

The fourth-order 2EF–2EF cascade reached 115.23dB. That number counts only quantization noise. It says nothing about overload, settling or circuit noise. In particular, sampling <span class="math-inline"><var>kT</var>/<var>C</var></span> noise enters along with the input signal and passes through the loop unshaped.

## The chip that followed

My contribution was the architecture study. Tzu-Han Wang and Ruowei Wu designed and measured the 65nm prototype. Their third-order EF–CIFF loop shared one dynamic amplifier between the two stages and reused the hardware to cancel sampling <span class="math-inline"><var>kT</var>/<var>C</var></span> noise.

At OSR 8, the chip achieved **84.8dB SNDR** (13.8 effective bits) over 625kHz while drawing 119µW, for a Schreier figure of merit of 182dB.

- Tzu-Han Wang, Ruowei Wu, Vasu Gupta, and Shaolan Li, <a href="https://doi.org/10.1109/ISSCC42613.2021.9365990">"27.3 A 13.8-ENOB 0.4pF-C<sub>IN</sub> 3rd-Order Noise-Shaping SAR in a Single-Amplifier EF-CIFF Structure with Fully Dynamic Hardware-Reusing kT/C Noise Cancelation,"</a> ISSCC Digest of Technical Papers, 2021.
- Tzu-Han Wang, Ruowei Wu, Vasu Gupta, Xiyuan Tang, and Shaolan Li, <a href="https://doi.org/10.1109/JSSC.2021.3108620">"A 13.8-ENOB Fully Dynamic Third-Order Noise-Shaping SAR ADC in a Single-Amplifier EF-CIFF Structure With Hardware-Reusing kT/C Noise Cancellation,"</a> IEEE Journal of Solid-State Circuits, vol. 56, no. 12, pp. 3668–3680, Dec. 2021.

## Further reading

- Li, Qiao, Gandara, Pan, and Sun, <a href="https://doi.org/10.1109/JSSC.2018.2871081">"A 13-ENOB Second-Order Noise-Shaping SAR ADC Realizing Optimized NTF Zeros Using the Error-Feedback Structure,"</a> IEEE JSSC, 2018. The EF starting point for this study.
- Jie, Zheng, Chen, and Flynn, <a href="https://doi.org/10.1109/JSSC.2020.3019487">"A Cascaded Noise-Shaping SAR Architecture for Robust Order Extension,"</a> IEEE JSSC, 2020. Cascading as a route to robust higher order.
- Shettigar and Pavan, <a href="https://doi.org/10.1109/JSSC.2012.2217871">"Design Techniques for Wideband Single-Bit Continuous-Time Delta Sigma Modulators With FIR Feedback DACs,"</a> IEEE JSSC, 2012. Loop-filter design language from the continuous-time delta-sigma world.
- Jie, Tang, Liu, Shen, Li, Sun, and Flynn, <a href="https://doi.org/10.1109/OJSSCS.2021.3119910">"An Overview of Noise-Shaping SAR ADC: From Fundamentals to the Frontier,"</a> IEEE OJ-SSCS, 2021. A survey of the architecture and its development.

## Glossary

<dl class="glossary-list" aria-label="Noise-shaping glossary">
  <div class="glossary-list__item"><dt>NS-SAR</dt><dd>Noise-shaping successive-approximation-register ADC.</dd></div>
  <div class="glossary-list__item"><dt>OSR</dt><dd>Oversampling ratio, <span class="math-inline"><var>f</var><sub>s</sub>/(2&thinsp;BW)</span> for a low-pass converter.</dd></div>
  <div class="glossary-list__item"><dt>STF</dt><dd>Signal transfer function, ideally unity in band.</dd></div>
  <div class="glossary-list__item"><dt>NTF</dt><dd>Noise transfer function from quantization error to output.</dd></div>
  <div class="glossary-list__item"><dt>SQNR</dt><dd>Signal-to-quantization-noise ratio.</dd></div>
  <div class="glossary-list__item"><dt>SNDR</dt><dd>Signal-to-noise-and-distortion ratio, including thermal noise and harmonics.</dd></div>
  <div class="glossary-list__item"><dt>ENOB</dt><dd>Effective number of bits, derived as <span class="math-inline">(SNDR − 1.76)/6.02</span> with SNDR expressed in dB.</dd></div>
  <div class="glossary-list__item"><dt>EF</dt><dd>Error feedback.</dd></div>
  <div class="glossary-list__item"><dt>CIFF</dt><dd>Cascaded integrators with feed-forward summation.</dd></div>
  <div class="glossary-list__item"><dt>OBG</dt><dd>Out-of-band gain of the NTF. High gain can increase the internal swing needed to avoid overload.</dd></div>
  <div class="glossary-list__item"><dt><span class="math-inline"><var>kT</var>/<var>C</var></span> noise</dt><dd>Sampling thermal noise set by absolute temperature, Boltzmann's constant, and sampling capacitance.</dd></div>
</dl>
