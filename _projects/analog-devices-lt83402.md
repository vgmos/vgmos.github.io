---
title: "LT83402: 42V Low-Noise Buck Regulator"
display_title: 'LT83402: 42V <span class="title-compound">Low-Noise</span> Buck Regulator'
institution: Analog Devices
period: "2025"
role: Chip lead
kind: project
featured: true
status: Released
date: 2026-09-04
summary: A 42V, 2.5A low-noise buck regulator that I led from concept to release. Its unity-gain SET reference holds output noise to about 3µV RMS.
description: LT83402 chip leadership, how its unity-gain SET-current reference filters output noise, and Analog Devices' published noise and switch-node characterization.
image: /assets/projects/lt83402/lt83402-package.png
board_figure:
  src: /assets/projects/lt83402/lt83402-board-poster.webp
  alt: Angled view of the LT83402 evaluation board showing its inductor, terminals, and component placements.
  caption: EVAL-LT83402-AZ evaluation board
  url: https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/eval-lt83401-az-eval-lt83402-az.html
specifications:
  - label: Input voltage
    value: 2.8–42V
  - label: SET current
    value: 100µA
  - label: Package
    value: 3mm × 2mm
---

Switching regulators usually sit upstream of a low-dropout linear regulator (LDO) whenever a rail powers sensitive RF, precision analog, or sensor loads. This is because a conventional buck amplifies its internal reference noise and injects switching artifacts onto the rail. The [LT83402](https://www.analog.com/en/products/lt83402.html) is a 2.8–42V, 2.5A synchronous buck regulator in a 3mm × 2mm Silent Switcher 3 package designed to deliver microvolt-level baseband noise without a following LDO.

I led the chip from concept and design reviews through layout, validation, silicon debug, and release alongside colleagues across applications, validation, test, and qualification ([release post](https://www.linkedin.com/posts/vgmos_analogdevices-powerelectronics-lownoise-activity-7391518741676638208-qXI3)). Every curve and specification below comes from Analog Devices' published characterization.

<figure class="source-figure source-figure--compact">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-package.png' | relative_url }}" alt="Analog Devices illustration of the LT83402 package, showing its top and underside." width="1100" height="759" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83402 package illustration.</strong> Source: <a href="https://www.analog.com/en/products/lt83402.html">Analog Devices</a>.</figcaption>
</figure>

## Why the <span class="technical-term">SET</span>-pin path stays quiet

In a conventional buck regulator, a resistive divider feeds a fraction of the output back to a fixed bandgap reference. That closed loop multiplies both the bandgap reference's noise and the error amplifier's input-referred noise by the noise gain <span class="math-inline">1 + <var>R</var><sub>1</sub>/<var>R</var><sub>2</sub></span> (in addition to the divider's own thermal noise). A higher output voltage therefore means higher output noise.

The LT83402 removes that gain penalty across its unity-gain operating range (up to 15V output) with a current-reference architecture. A precision 100µA current out of the SET pin develops the target voltage across a single external resistor (<span class="math-inline"><var>R</var><sub>SET</sub> = 33.2kΩ</span> for 3.3V in Figure 59), and the loop senses <var>V</var><sub>OUT</sub> directly at OUTS so the output tracks SET at unity gain. Shunting <var>R</var><sub>SET</sub> with an external bypass capacitor <var>C</var><sub>SET</sub> forms a first-order RC low-pass filter at the reference input. This filter attenuates both the reference current's noise and <var>R</var><sub>SET</sub>'s thermal noise before they reach the error amplifier. A larger <var>C</var><sub>SET</sub> lowers the filter corner but slows the natural charging ramp. The IC therefore adds fast start-up circuitry that temporarily boosts the SET current while <var>V</var><sub>OUT</sub> climbs (governed via PGFB in Figure 59). See the data sheet's [output-voltage setting](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=28) and [SET-capacitor guidance](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=32).

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p38-fig59-application.png' | relative_url }}" alt="LT83402 application circuit with a 2.2µH inductor, four 22µF output capacitors, and a 1µF SET capacitor." width="1042" height="540" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>3.3V, 2.5A application.</strong> The 2MHz noise-test circuit: paired 1µF input bypass capacitors decouple the two V<sub>IN</sub>/GND pins, a 33.2kΩ resistor and 1µF <var>C</var><sub>SET</sub> set and filter the reference, and OUTS senses <var>V</var><sub>OUT</sub> at unity gain. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=38">LT83401/LT83402 Rev. 1, Figure 59</a>.</figcaption>
</figure>

<figure id="noise-across-load" class="source-figure source-figure--wide noise-figure" data-noise-figure>
  <div class="source-figure__frame">
    <div class="noise-figure__controls">
      <div class="noise-figure__toolbar">
        <span id="lt83402-noise-band">Integrated noise <span class="noise-figure__band">(10Hz–100kHz)</span></span>
        <button type="button" class="noise-figure__reset" data-noise-reset disabled hidden>Show all</button>
      </div>
      <div class="noise-figure__choices" role="group" aria-labelledby="lt83402-noise-band">
        <button type="button" class="noise-figure__choice" data-noise-trace="0A" aria-pressed="false" disabled>
          <span class="noise-figure__swatch" aria-hidden="true"></span>
          <span class="noise-figure__reading"><span>0A</span><span class="noise-figure__rms">3.31µV RMS</span></span>
        </button>
        <button type="button" class="noise-figure__choice" data-noise-trace="1A" aria-pressed="false" disabled>
          <span class="noise-figure__swatch" aria-hidden="true"></span>
          <span class="noise-figure__reading"><span>1A</span><span class="noise-figure__rms">3.32µV RMS</span></span>
        </button>
        <button type="button" class="noise-figure__choice" data-noise-trace="2.5A" aria-pressed="false" disabled>
          <span class="noise-figure__swatch" aria-hidden="true"></span>
          <span class="noise-figure__reading"><span>2.5A</span><span class="noise-figure__rms">2.80µV RMS</span></span>
        </button>
      </div>
      <span class="visually-hidden" role="status" data-noise-status>Showing all three load traces.</span>
    </div>
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p11-fig4-noise-load.png' | relative_url }}" alt="LT83402 noise-density curves from 10Hz to 1MHz at 0A, 1A, and 2.5A load, with integrated-noise values and test conditions shown." width="815" height="617" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Noise across load.</strong> At 12V input, 3.3V output, 2MHz, and 25°C: 3.31, 3.32, and 2.80µV RMS at 0, 1, and 2.5A respectively, integrated over 10Hz–100kHz. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Rev. 1, Figure 4</a>.</figcaption>
</figure>

Read from left to right, the spectral density shows each mechanism in turn. The SET filter pole, <span class="math-inline"><var>f</var><sub>p</sub> = 1/(2π<var>R</var><sub>SET</sub>&thinsp;<var>C</var><sub>SET</sub>) ≈ 4.8Hz</span>, rolls low-frequency reference noise down to a ~3.5nV/√Hz floor around 1–3kHz. A modest hump appears near 30–60kHz, where the closed-loop gain rolls off toward crossover. Above 100kHz, the output capacitor bank pulls the density back down. Integrating the squared voltage-noise density over 10Hz–100kHz gives the noise variance. Its square root is the reported RMS baseband noise. MHz switching ripple and radiated electromagnetic interference (EMI) are separate, high-frequency measurements.

## Comparing published <span class="technical-term">2MHz</span> noise against <span class="technical-term">LT83205</span>

The [LT83205](https://www.analog.com/en/products/lt83205.html) is a companion 18V, 5A Silent Switcher 3 buck regulator. Its published Figure 4 noise sweep uses the same 12V input, 2MHz switching frequency, 25°C ambient, and 10Hz–100kHz integration band.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83205-revc-p11-fig4-noise-load.png' | relative_url }}" alt="LT83205 noise-density curves at 0A, 1A, 3A, and 5A, with integrated-noise values and the 12V input, 1V output, 2MHz test conditions." width="840" height="630" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83205 noise across load.</strong> The Figure 60 circuit at 12V input, 1V output, and 2MHz. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=11">LT83203/LT83205 Rev. C, Figure 4</a>.</figcaption>
</figure>

<p class="project-table__hint" id="noise-comparison-hint">Scroll horizontally to compare every column →</p>
<div class="project-table project-table--comparison" role="region" tabindex="0" aria-label="Published LT83402 and LT83205 noise at 2MHz" aria-describedby="noise-comparison-hint">
  <table>
    <thead>
      <tr><th scope="col">Published noise example</th><th scope="col">LT83402, Figure 4</th><th scope="col">LT83205, Figure 4</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">Noise at 0A</th><td>3.31µV RMS</td><td>4.42µV RMS</td></tr>
      <tr><th scope="row">Noise at 1A</th><td>3.32µV RMS</td><td>4.51µV RMS</td></tr>
      <tr><th scope="row">Noise at rated load</th><td>2.80µV RMS at 2.5A</td><td>5.64µV RMS at 5A</td></tr>
      <tr><th scope="row">Input / output</th><td>12V / 3.3V</td><td>12V / 1V</td></tr>
      <tr><th scope="row">Switching frequency</th><td>2MHz</td><td>2MHz</td></tr>
      <tr><th scope="row">Inductor / nominal output capacitance</th><td>2.2µH / 88µF</td><td>0.47µH / 183.4µF</td></tr>
      <tr><th scope="row">SET capacitor</th><td>1µF</td><td>2.2µF</td></tr>
      <tr><th scope="row">Compensation <span class="math-inline"><var>R</var><sub>C</sub> / <var>C</var><sub>C</sub></span></th><td>1kΩ / 4.7nF</td><td>1.82kΩ / 2.2nF</td></tr>
    </tbody>
  </table>
</div>

Even with identical input voltage and switching frequency, the two benches regulate different outputs (3.3V vs. 1V) with different inductors, nominal output capacitances, SET bypass capacitors, and compensation networks. The LT83402 bench also includes an 82pF high-frequency compensation capacitor; the LT83205 values come from [Figure 60](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=38). Because these external impedances shift both the SET filter corner and the closed-loop noise hump near crossover, the differing outputs and components prevent a like-for-like noise ranking.

## Switch rising edges

Each time the high-side switch closes in CCM, current in the input "hot loop" steps sharply from zero to the inductor valley current. Any parasitic inductance in that loop converts the fast <span class="math-inline">d<var>i</var>/d<var>t</var></span> into switch-node overshoot, high-frequency ringing, and radiated EMI. A slower edge reduces ringing, but it widens the voltage–current overlap and increases switching loss. Silent Switcher packaging splits the input bypass path into two symmetric halves (visible at the paired V<sub>IN</sub>/GND pins in Figure 59). Their opposing magnetic fields largely cancel, so the switch node rises with little ringing.

The two published captures below show a single rising edge at 12V input. Note their test conditions: they use different loads (2.5A vs. 5A) and different horizontal scales (2ns/div vs. 5ns/div), neither figure specifies switching frequency, and neither time base is a rise-time specification.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p16-fig37-switch-rising-edge.png' | relative_url }}" alt="LT83402 switch-node rising-edge trace at 12V input and 2.5A load, with the original 2ns/div and 2V/div scales." width="810" height="595" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83402 switch rising edge.</strong> 12V input and 2.5A load; 2ns/div horizontally and 2V/div vertically. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=16">Rev. 1, Figure 37</a>.</figcaption>
</figure>

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83203-lt83205-revc-p16-fig38-switch-rising-edge.png' | relative_url }}" alt="LT83203/LT83205 family datasheet switch-node rising-edge trace at 12V input and 5A load, with the original 5ns/div and 2V/div scales." width="840" height="610" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83203/LT83205 switch rising edge.</strong> 12V input and 5A load; 5ns/div horizontally and 2V/div vertically. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=16">Rev. C, Figure 38</a>.</figcaption>
</figure>

## Technical references

- Analog Devices, ["LT83401/LT83402: 42V, 1A/2.5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference,"](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf) data sheet, Rev. 1, April 2026.
- Analog Devices, ["LT83203/LT83205: 18V, 3A/5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference,"](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf) data sheet, Rev. C, January 2026.
- Analog Devices, [EVAL-LT83402-AZ evaluation board](https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/eval-lt83401-az-eval-lt83402-az.html). The homepage animation uses the revision B layout and component placements. The four copper views show the fabrication artwork for that revision.
