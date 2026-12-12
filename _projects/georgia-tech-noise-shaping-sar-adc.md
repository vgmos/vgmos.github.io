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
role: Loop filter modeling in Prof. Shaolan Li’s GAMMA group
date: 2021-09-09
summary: I compared seven loop filters for a noise-shaping SAR ADC. In one third-order model, raising the feedback gain 6% above its optimum reduced the signal-to-quantization-noise ratio (SQNR) by about 4dB.
description: A MATLAB and Simulink study of how feedback gain affects in-band quantization noise in a SAR ADC. The prototype used a different stage order.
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

## Modeling the <span class="technical-term">SAR</span> loop {#what-i-modeled}

<div class="sidenote-group">
  <p id="why-noise-shape-a-sar">After the last bit decision, the capacitor array holds the difference between the sampled input and the DAC output. Feeding this <strong>conversion residue</strong> back into later conversions shifts quantization noise out of the signal band.<sup><a class="sidenote-mark" id="unit-delay-ref" href="#unit-delay-note" role="doc-noteref" aria-label="Read sidenote 1 on unit delay">1</a></sup></p>
  <aside class="sidenote" id="unit-delay-note" role="note" aria-label="Sidenote 1 on unit delay" tabindex="-1"><sup><a class="sidenote-mark" href="#unit-delay-ref" aria-label="Return to the unit-delay reference">1</a></sup> With unity feedback and a one-sample delay, the output error equals the difference between successive quantization errors.</aside>
</div>

I used the same 9-bit quantizer in all seven models. In MATLAB and Simulink, I varied the filter order and coefficients to minimize in-band quantization noise.

## Feedback gain and <span class="technical-term">SQNR</span> {#why-sensitivity-beats-peak-sqnr}

Capacitor ratios and amplifier gain vary from chip to chip. I swept the feedback gain in one model to see how much variation the loop could tolerate.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/noise-shaping-sar-adc/mod3-ciff-ef-osr8-sensitivity.png' | relative_url }}" alt="Sensitivity sweep showing simulated SQNR versus K_EF for a third-order CIFF-EF noise-shaping SAR candidate at OSR 8, with a narrow peak near 100dB and a 96dB reference line." width="751" height="669" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Gain tolerance.</strong> In the third-order CIFF–EF loop, SQNR peaks at 100.2dB near <span class="math-inline"><var>K</var><sub>EF</sub> = 1.87</span>. It falls below 96dB just before 1.99. The oversampling ratio is 8.</figcaption>
</figure>

The sweep established only the *upper* gain limit. At the lowest gain I tested, SQNR still exceeded our target.

## The prototype {#the-chip-that-followed}

Tzu-Han Wang and Ruowei Wu designed and measured the chip. Their loop placed the error-feedback stage first (EF–CIFF) and shared one dynamic amplifier between the two stages. In the loop I swept, error feedback came second.

<details class="project-settings" id="loop-coefficients" markdown="1">
<summary>Simulated results and loop coefficients</summary>

### Peak simulated SQNR {#results}

The columns give the peak SQNR at oversampling ratios (OSRs) of 4 and 8. The models exclude circuit noise and distortion.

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

### Loop coefficients at peak SQNR

Each pair lists OSR 4 first, then OSR 8.

<dl class="glossary-list">
    {% for candidate in page.candidates %}
    <div class="glossary-list__item"><dt>{{ candidate.loop }}</dt><dd>{{ candidate.settings }}</dd></div>
    {% endfor %}
  </dl>

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/noise-shaping-sar-adc/mod3-ef-architecture.png' | relative_url }}" alt="Behavioral third-order error-feedback noise-shaping SAR ADC loop model with delayed feedback paths and coefficients k1, k2, k3, and Kef." width="911" height="501" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Third-order error-feedback loop.</strong> I varied the gain and the weights of three delayed samples in Simulink. This is the EF loop in the table, distinct from the CIFF–EF loop in the gain sweep.</figcaption>
</figure>

### Glossary

<dl class="glossary-list" aria-label="Noise-shaping glossary">
  <div class="glossary-list__item"><dt>NS-SAR</dt><dd>Noise-shaping successive-approximation-register ADC.</dd></div>
  <div class="glossary-list__item"><dt>OSR</dt><dd>Oversampling ratio, <span class="math-inline"><var>f</var><sub>s</sub>/(2&thinsp;BW)</span> for a low-pass converter.</dd></div>
  <div class="glossary-list__item"><dt>NTF</dt><dd>Noise transfer function from quantization error to output.</dd></div>
  <div class="glossary-list__item"><dt>SQNR</dt><dd>Signal-to-quantization-noise ratio.</dd></div>
  <div class="glossary-list__item"><dt>SNDR</dt><dd>Signal-to-noise-and-distortion ratio, including thermal noise and harmonics.</dd></div>
  <div class="glossary-list__item"><dt>ENOB</dt><dd>Effective number of bits, derived as <span class="math-inline">(SNDR − 1.76)/6.02</span> with SNDR expressed in dB.</dd></div>
  <div class="glossary-list__item"><dt>EF</dt><dd>Error feedback.</dd></div>
  <div class="glossary-list__item"><dt>CIFF</dt><dd>Cascaded integrators with feed-forward summation.</dd></div>
  <div class="glossary-list__item"><dt><span class="math-inline"><var>kT</var>/<var>C</var></span> noise</dt><dd>Sampling thermal noise set by absolute temperature, Boltzmann's constant, and sampling capacitance.</dd></div>
</dl>

### Publications

The prototype reused the loop circuitry to cancel sampling noise. It achieved 84.8dB SNDR over 625kHz. This measurement includes circuit noise and distortion.

- Tzu-Han Wang, Ruowei Wu, Vasu Gupta, and Shaolan Li, <a href="https://doi.org/10.1109/ISSCC42613.2021.9365990">"27.3 A 13.8-ENOB 0.4pF-C<sub>IN</sub> 3rd-Order Noise-Shaping SAR in a Single-Amplifier EF-CIFF Structure with Fully Dynamic Hardware-Reusing kT/C Noise Cancelation,"</a> ISSCC Digest of Technical Papers, 2021.
- Tzu-Han Wang, Ruowei Wu, Vasu Gupta, Xiyuan Tang, and Shaolan Li, <a href="https://doi.org/10.1109/JSSC.2021.3108620">"A 13.8-ENOB Fully Dynamic Third-Order Noise-Shaping SAR ADC in a Single-Amplifier EF-CIFF Structure With Hardware-Reusing kT/C Noise Cancellation,"</a> IEEE Journal of Solid-State Circuits, vol. 56, no. 12, pp. 3668–3680, Dec. 2021.

### Further reading

- Li, Qiao, Gandara, Pan, and Sun, <a href="https://doi.org/10.1109/JSSC.2018.2871081">"A 13-ENOB Second-Order Noise-Shaping SAR ADC Realizing Optimized NTF Zeros Using the Error-Feedback Structure,"</a> IEEE JSSC, 2018. I started with this EF loop.
- Jie, Zheng, Chen, and Flynn, <a href="https://doi.org/10.1109/JSSC.2020.3019487">"A Cascaded Noise-Shaping SAR Architecture for Robust Order Extension,"</a> IEEE JSSC, 2020.
- Shettigar and Pavan, <a href="https://doi.org/10.1109/JSSC.2012.2217871">"Design Techniques for Wideband Single-Bit Continuous-Time Delta Sigma Modulators With FIR Feedback DACs,"</a> IEEE JSSC, 2012.
- Jie, Tang, Liu, Shen, Li, Sun, and Flynn, <a href="https://doi.org/10.1109/OJSSCS.2021.3119910">"An Overview of Noise-Shaping SAR ADC: From Fundamentals to the Frontier,"</a> IEEE OJ-SSCS, 2021.

</details>
