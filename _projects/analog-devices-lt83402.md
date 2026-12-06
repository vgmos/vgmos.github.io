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
last_modified_at: 2026-12-06
summary: Typical output noise is 2.80µV RMS over 10Hz–100kHz at 12V in, 3.3V out, 2MHz, and 2.5A. Direct sensing gives unity gain from SET to the output at low frequencies.
description: "Vasu Gupta led LT83402 development at Analog Devices. He explains how SET filtering affects output noise and compares published noise spectra and switch-node rising edges."
image: /assets/projects/lt83402/lt83402-package.png
stylesheets:
  - /css/figures/lt83402-pcb-stack.css
board_figure:
  src: /assets/projects/lt83402/lt83402-board-poster.webp
  alt: Angled view of the LT83402 evaluation board with its power inductor and silver test terminals.
  caption: EVAL-LT83402-AZ evaluation board
  url: https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/eval-lt83401-az-eval-lt83402-az.html
specifications:
  - label: Input voltage
    value: 2.8–42V
  - label: Nominal SET current
    value: 100µA
  - label: Package
    value: 3mm × 2mm LFCSP
---

An LDO after a buck needs headroom, and its ripple rejection varies with frequency. The 2.5A [LT83402](https://www.analog.com/en/products/lt83402.html) Silent Switcher 3 synchronous buck can power RF, sensor, and precision analog loads directly if its baseband noise, ripple, and load-step excursions meet each load's requirements.

I led the LT83402 from concept through silicon debug and [release](https://www.linkedin.com/posts/vgmos_analogdevices-powerelectronics-lownoise-activity-7391518741676638208-qXI3) with teams in applications, validation, test, and qualification. The application schematics, noise spectra, and switch-node captures below come from the published Analog Devices data sheets.

<figure class="source-figure source-figure--compact">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-package.png' | relative_url }}" alt="Package illustration of the LT83402 15-lead LFCSP, showing the top and underside pads." width="1100" height="759" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83402 15-lead LFCSP package illustration, top and underside.</strong> Source: <a href="https://www.analog.com/en/products/lt83402.html">Analog Devices</a>.</figcaption>
</figure>

## Filtering noise at <span class="technical-term">SET</span> {#why-the-set-pin-path-stays-quiet}

A conventional buck senses a fraction of its output. At high loop gain, the noise gain <span class="math-inline">1 + <var>R</var><sub>top</sub>/<var>R</var><sub>bottom</sub></span> multiplies reference noise, amplifier input voltage noise, and the divider's input-referred thermal noise. In Figure&nbsp;59, OUTS connects directly to the output.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p38-fig59-application.png' | relative_url }}" alt="LT83402 circuit with OUTS tied to the 3.3V output and PGFB at the 280kΩ/49.9kΩ divider. A 1µF capacitor bypasses the 33.2kΩ SET resistor. The output filter uses 2.2µH and four 22µF capacitors." width="1042" height="540" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>3.3V, 2.5A, 2MHz noise-test circuit.</strong> The 280kΩ/49.9kΩ divider feeds PGFB for power good and fast start-up. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=38">LT83401/LT83402 Rev. 1, Figure 59</a>.</figcaption>
</figure>

The output therefore [tracks SET](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=28). The nominal 100µA through 33.2kΩ programs about 3.3V. With sufficient input-to-SET headroom, direct sensing supports outputs up to 15V. Higher outputs require a divider at OUTS, raising noise gain.

<div class="sidenote-group">
  <p>Above the SET pole, <var>C</var><sub>SET</sub> shunts reference and resistor noise currents to ground, reducing the noise voltage across <var>R</var><sub>SET</sub>. The same capacitance slows the output ramp. For 33.2kΩ and 1µF, data-sheet <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=35">equations&nbsp;11–12</a> give 0–90% output rise times of 76ms with normal SET charging and 1.3ms with the nominal 2.5mA fast start-up current.<sup><a class="sidenote-mark" id="set-startup-ref" href="#set-startup-note" role="doc-noteref" aria-label="Read sidenote 1 on SET start-up thresholds">1</a></sup></p>
  <aside class="sidenote" id="set-startup-note" role="note" aria-label="Sidenote 1 on SET start-up thresholds" tabindex="-1"><sup><a class="sidenote-mark" href="#set-startup-ref" aria-label="Return to the SET start-up thresholds reference">1</a></sup> Fast charge pauses for SET − OUTS &gt;&nbsp;30mV. Fast charge latches off until shutdown or power-down once PGFB rises past 487mV (typical).</aside>
</div>

After start-up, the open SYNC/MODE pin in Figure 59 selects forced continuous mode. Inductor current can reverse, so switching continues at 2MHz even at 0A load.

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
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p11-fig4-noise-load.png' | relative_url }}" alt="LT83402 output-noise density from 10Hz to 1MHz. The 0A and 1A traces nearly overlap. At 2.5A, the 30–60kHz peak is smaller." width="815" height="617" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Noise across load.</strong> Over 10Hz–100kHz, RMS noise is 3.31µV at 0A, 3.32µV at 1A, and 2.80µV at 2.5A (12V in, 3.3V out, 2MHz, 25°C). Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Rev. 1, Figure 4</a>.</figcaption>
</figure>

All three traces dip to about 3.5nV/√Hz at 1–3kHz. The 0A and 1A traces nearly overlap around 30–60kHz, while the 2.5A trace has a smaller peak. The spectra extend to 1MHz; the RMS integral stops at 100kHz.

<div class="sidenote-group">
  <p>In <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Figure 5</a>, raising <var>C</var><sub>SET</sub> from 100nF to 1µF at 2.5A lowers integrated noise from 3.53 to 2.80µV RMS.<sup><a class="sidenote-mark" id="noise-sweep-ref" href="#noise-sweep-note" role="doc-noteref" aria-label="Read sidenote 2 on the SET RC pole">2</a></sup> At 2.2µF and 4.7µF, density near 10Hz is lower still, yet the readings are 2.81 and 2.87µV RMS, respectively. RMS noise is the square root of the integral of squared density over frequency. The 10–100Hz decade spans 90Hz. All four traces nearly coincide across the 90kHz from 10kHz to 100kHz.</p>
  <aside class="sidenote" id="noise-sweep-note" role="note" aria-label="Sidenote 2 on the SET RC pole" tabindex="-1"><sup><a class="sidenote-mark" href="#noise-sweep-ref" aria-label="Return to the SET RC pole reference">2</a></sup> With 33.2kΩ, <span class="math-inline">1/(2π<var>R</var><sub>SET</sub>&thinsp;<var>C</var><sub>SET</sub>)</span> gives 48Hz at 100nF. At 1µF, the 4.8Hz pole lies below the 10Hz band edge.</aside>
</div>

With SET bypassed, the [error amplifier](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=20) is the main residual noise source. Loop gain attenuates drive-stage noise, and low phase margin can produce closed-loop peaking. A loop-gain plot gives crossover frequency and phase margin.

## The <span class="technical-term">LT83205</span> <span class="technical-term">2MHz</span> circuit {#comparing-published-2mhz-noise-against-lt83205}

Both 2MHz circuits are measured at 12V in and 25°C, with noise integrated from 10Hz to 100kHz. The LT83402 supplies 3.3V in Figure 59, and the 18V, 5A [LT83205](https://www.analog.com/en/products/lt83205.html) supplies 1V in Figure 60.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83205-revc-p11-fig4-noise-load.png' | relative_url }}" alt="LT83205 output-noise density at 0A, 1A, 3A, and 5A. The broad peak straddles 100kHz. At 3A, noise over 10Hz–100kHz is 4.93µV RMS." width="840" height="630" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83205 noise across load.</strong> At 12V in, 1V out, 2MHz, and 25°C, the broad peak straddles the 100kHz integration limit. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=11">LT83203/LT83205 Rev. C, Figure 4</a>.</figcaption>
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
      <tr><th scope="row">Inductor / nominal output capacitance</th><td>2.2µH / 88µF</td><td>0.47µH / 185.9µF</td></tr>
      <tr><th scope="row">SET capacitor</th><td>1µF</td><td>2.2µF</td></tr>
      <tr><th scope="row">Compensation <span class="math-inline"><var>R</var><sub>C</sub> / <var>C</var><sub>C</sub></span></th><td>1kΩ / 4.7nF</td><td>1.82kΩ / 2.2nF</td></tr>
    </tbody>
  </table>
</div>

<div class="sidenote-group">
  <p>With 10kΩ and 2.2µF, the LT83205 has a shorter SET time constant (22ms) than the LT83402 with 33.2kΩ and 1µF (33.2ms). The corresponding poles, 7.2Hz and 4.8Hz, both lie below the 10Hz band edge. Differences in rated load, output voltage, output filter, and compensation prevent a like-for-like noise ranking.<sup><a class="sidenote-mark" id="bench-comp-ref" href="#bench-comp-note" role="doc-noteref" aria-label="Read sidenote 3 on LT83402 and LT83205 bench components">3</a></sup></p>
  <aside class="sidenote" id="bench-comp-note" role="note" aria-label="Sidenote 3 on LT83402 and LT83205 bench components" tabindex="-1"><sup><a class="sidenote-mark" href="#bench-comp-ref" aria-label="Return to the bench components reference">3</a></sup> Figure 59 shows 82pF from <var>V</var><sub>C</sub> to ground. <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=38">Figure&nbsp;60</a>’s six output capacitors total 185.9µF before DC-bias derating.</aside>
</div>

## Switch-node rising edges {#switch-rising-edges}

The 10Hz–100kHz integral excludes the 2MHz switching fundamental. With positive valley current, nearly constant inductor current commutates from the low-side freewheel path to the high-side switch. The input bypass current rises sharply, and the resulting <span class="math-inline"><var>L</var><sub>stray</sub>&thinsp;d<var>i</var>/d<var>t</var></span> voltage can excite ringing between loop inductance and switch-node capacitance. Slowing a hard turn-on can reduce ringing but prolongs the overlap of drain current and drain-source voltage, increasing switching loss.

<div class="sidenote-group">
  <p>Figure 59 shows a 1µF bypass capacitor at each <var>V</var><sub>IN</sub>/GND pair. Placing each capacitor close to its pins shortens the pulsed current path and reduces loop inductance. When comparable currents circulate in opposite directions around loops of similar area, the two magnetic fields can partly cancel.<sup><a class="sidenote-mark" id="emi-ref" href="#emi-note" role="doc-noteref" aria-label="Read sidenote 4 on Silent Switcher emissions">4</a></sup></p>
  <aside class="sidenote" id="emi-note" role="note" aria-label="Sidenote 4 on Silent Switcher emissions" tabindex="-1"><sup><a class="sidenote-mark" href="#emi-ref" aria-label="Return to the Silent Switcher emissions reference">4</a></sup> <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=17">Conducted and radiated EMI</a> on the filtered EVAL-LT83402-AZ (12V in, 3.3V out, 2.5A, 2MHz).</aside>
</div>

{% include lt83402-pcb-stack.html %}

Both captures use 12V in and 2V/div. Figure 38 spans 5ns/div, 2.5 times the 2ns/div in Figure 37. Neither trace states a 10–90% rise time, and neither figure specifies switching frequency.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p16-fig37-switch-rising-edge.png' | relative_url }}" alt="LT83402 switch-node voltage at 12V in and 2.5A. A shallow dip precedes the rise. Horizontal 2ns/div, vertical 2V/div." width="810" height="595" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83402 switch-node voltage at turn-on.</strong> At 12V in and 2.5A, the trace dips slightly before rising to a plateau. Horizontal 2ns/div, vertical 2V/div. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=16">Rev. 1, Figure 37</a>.</figcaption>
</figure>

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83203-lt83205-revc-p16-fig38-switch-rising-edge.png' | relative_url }}" alt="LT83203/LT83205 family switch-node voltage at 12V in and 5A. The trace dips before the rise and rings briefly afterward. Horizontal 5ns/div, vertical 2V/div." width="840" height="610" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83203/LT83205 family switch-node voltage at turn-on.</strong> At 12V in and 5A, a small damped oscillation follows the rise. Horizontal 5ns/div, vertical 2V/div. Source: Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=16">Rev. C, Figure 38</a>.</figcaption>
</figure>

Series inductance limits how quickly current through the output capacitors can change. For the 2MHz LT83402 circuit, measure switching ripple and edge spikes at the load pins.

## Technical references

- Analog Devices, [*LT83401/LT83402: 42V, 1A/2.5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference*](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf), data sheet, Rev. 1, April 2026.
- Analog Devices, [*LT83203/LT83205: 18V, 3A/5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference*](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf), data sheet, Rev. C, January 2026.
- Analog Devices, [EVAL-LT83402-AZ evaluation board](https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/eval-lt83401-az-eval-lt83402-az.html). The homepage animation uses revision B component locations. The four copper views come from the board's fabrication artwork.
