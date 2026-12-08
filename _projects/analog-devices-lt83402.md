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
last_modified_at: 2026-12-07
summary: A 2.5A Silent Switcher 3 synchronous buck for precision analog and RF supplies.
description: "How the LT83402 filters reference noise, what its measured 2.80µV RMS covers, and how the package and board layout shape the input current loops."
image: /assets/projects/lt83402/lt83402-package.png
stylesheets:
  - /css/figures/lt83402-package.css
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

In a buck converter with two equal feedback resistors, the error amplifier senses half the output voltage. At frequencies where loop gain is high, a 1µV change in the reference therefore produces a 2µV change at the output. The [LT83402](https://www.analog.com/en/products/lt83402.html) senses the full output voltage and lets a capacitor filter the reference at its SET pin.

In the LT83402’s 12V to 3.3V circuit, Analog Devices measured 2.80µV RMS of output noise from 10Hz to 100kHz at the full 2.5A load. The 2MHz switching ripple falls outside that band. Its amplitude at the load pins also matters when the buck supplies a precision ADC directly.

## Filtering the reference at <span class="technical-term">SET</span> {#why-the-set-pin-path-stays-quiet}

In the conventional divider, the low-frequency noise gain is <span class="math-inline">1 + <var>R</var><sub>top</sub>/<var>R</var><sub>bottom</sub></span>. Both reference noise and the error amplifier’s input voltage noise reach the output with this gain. The divider resistors contribute thermal noise of their own.

In Figure&nbsp;59, a nominal 100µA flows out of SET through 33.2kΩ to ground, developing about 3.3V at the error amplifier’s noninverting input. The inverting input, OUTS, connects directly to the output. Changing the SET resistor changes the regulated voltage while the noise gain stays at one. With sufficient input headroom, direct sensing works up to 15V. Higher outputs require a divider at OUTS, which raises the noise gain. [LT83402 output-voltage programming](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=28).

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p38-fig59-application.png' | relative_url }}" alt="LT83402 circuit with OUTS tied to the 3.3V output and PGFB at the 280kΩ/49.9kΩ divider. A 1µF capacitor bypasses the 33.2kΩ SET resistor. The output filter uses 2.2µH and four 22µF capacitors." width="1042" height="540" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>3.3V, 2.5A, 2MHz noise-test circuit.</strong> The 280kΩ/49.9kΩ divider feeds PGFB for power good and fast start-up. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=38">LT83401/LT83402 Rev. 1, Figure 59</a>.</figcaption>
</figure>

<div class="sidenote-group">
  <p>The 1µF capacitor across the SET resistor gives the reference a 4.8Hz pole. Above that frequency the impedance at SET falls, so a given noise current develops a smaller voltage. This filters both the reference current’s noise and the resistor’s thermal noise. The same capacitor must charge at turn-on. For this circuit, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=35">data-sheet equations&nbsp;11 and 12</a> give an estimated rise to 90% of the output voltage in 76ms with normal charging, or 1.3ms with the nominal 2.5mA fast start-up current.<sup><a class="sidenote-mark" id="set-startup-ref" href="#set-startup-note" role="doc-noteref" aria-label="Read sidenote 1 on SET start-up thresholds">1</a></sup></p>
  <aside class="sidenote" id="set-startup-note" role="note" aria-label="Sidenote 1 on SET start-up thresholds" tabindex="-1"><sup><a class="sidenote-mark" href="#set-startup-ref" aria-label="Return to the SET start-up thresholds reference">1</a></sup> Fast charge pauses if OUTS falls more than 30mV behind SET. Once PGFB crosses its typical 487mV threshold, fast charge latches off until shutdown or power-down.</aside>
</div>

The LT3042 linear regulator uses the same current reference and SET resistor arrangement. In the LT83402 buck, the error amplifier drives the compensation pin, <var>V</var><sub>C</sub>, to set the peak current in the high-side switch. [LT3042 output noise](https://www.analog.com/media/en/technical-documentation/data-sheets/lt3042.pdf#page=18) · [LT83402 circuit operation](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=19).

## Output noise across load {#baseband-noise}

Figure&nbsp;4 compares three loads at a fixed switching frequency. The Figure&nbsp;59 circuit leaves SYNC/MODE open, selecting forced continuous mode after start-up. Inductor current can then reverse, so the converter keeps switching at 2MHz even at zero load.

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
  <figcaption><strong>Noise across load.</strong> The traces extend to 1MHz. The RMS readings cover 10Hz to 100kHz (12V in, 3.3V out, 2MHz, 25°C). Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Rev. 1, Figure 4</a>.</figcaption>
</figure>

The 0A and 1A traces nearly coincide. All three reach about 3.5nV/√Hz around 1–3kHz. At 2.5A the broad peak from 30 to 60kHz is smaller. Its width matters as well as its height because the RMS calculation integrates the squared noise density over frequency.

With SET well bypassed, the data sheet identifies the error amplifier as the main remaining noise source. If the loop has little phase margin, the closed-loop response can peak near crossover. Measuring loop gain and phase at each load would test that explanation for Figure&nbsp;4. [Data sheet, low-frequency output noise](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=20).

<div class="sidenote-group">
  <p>At 2.5A, increasing the SET capacitor from 100nF to 1µF lowers integrated noise from 3.53 to 2.80µV RMS.<sup><a class="sidenote-mark" id="noise-sweep-ref" href="#noise-sweep-note" role="doc-noteref" aria-label="Read sidenote 2 on the SET RC pole">2</a></sup> At 2.2µF and 4.7µF, the density near 10Hz falls further, but the totals barely move, at 2.81 and 2.87µV RMS. <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Data sheet, Figure&nbsp;5</a>.</p>
  <aside class="sidenote" id="noise-sweep-note" role="note" aria-label="Sidenote 2 on the SET RC pole" tabindex="-1"><sup><a class="sidenote-mark" href="#noise-sweep-ref" aria-label="Return to the SET RC pole reference">2</a></sup> With 33.2kΩ, <span class="math-inline">1/(2π<var>R</var><sub>SET</sub>&thinsp;<var>C</var><sub>SET</sub>)</span> gives 48Hz at 100nF and 4.8Hz at 1µF. The latter is below the 10Hz integration limit.</aside>
</div>

## Switch-node voltage at turn-on {#switch-rising-edges}

When the inductor current is positive just before high-side turn-on, it flows through the low-side path. During the edge, the inductor current changes little as the input bypass loop takes up that current. The resulting <span class="math-inline"><var>L</var><sub>stray</sub>&thinsp;d<var>i</var>/d<var>t</var></span> voltage can excite ringing between the loop inductance and the capacitance at SW. Slowing the edge can reduce ringing, but the longer overlap of voltage and current in the high-side switch increases switching loss.

<figure id="lt83402-switch-edge" class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p16-fig37-switch-rising-edge.png' | relative_url }}" alt="LT83402 switch-node voltage at 12V in and 2.5A. A shallow dip precedes the rise. Horizontal 2ns/div, vertical 2V/div." width="810" height="595" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Switch-node voltage at 12V in, 2.5A load.</strong> A shallow dip precedes the rising edge. Horizontal 2ns/div, vertical 2V/div. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=16">Rev. 1, Figure 37</a>.</figcaption>
</figure>

## The two input bypass loops {#input-bypass-loops}

The package puts a <var>V</var><sub>IN</sub>/GND pin pair on either side of SW. Figure&nbsp;59 places a 1µF capacitor across each pair, giving the input current two short paths at turn-on.

{% include lt83402-package.html %}

<div class="sidenote-group">
  <p>On the evaluation board, <a href="#pcb-c7">C7</a> connects VIN pin&nbsp;4 to GND pin&nbsp;5. Across the package, <a href="#pcb-c9">C9</a> connects VIN pin&nbsp;8 to GND pin&nbsp;7. Placing each capacitor close to its pins keeps the loop inductance low. Current circulates in opposite directions around the two loops. When their areas and currents are similar, their magnetic fields partly cancel.<sup><a class="sidenote-mark" id="emi-ref" href="#emi-note" role="doc-noteref" aria-label="Read sidenote 3 on Silent Switcher emissions">3</a></sup></p>
  <aside class="sidenote" id="emi-note" role="note" aria-label="Sidenote 3 on Silent Switcher emissions" tabindex="-1"><sup><a class="sidenote-mark" href="#emi-ref" aria-label="Return to the Silent Switcher emissions reference">3</a></sup> Analog Devices measured <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=17">conducted and radiated emissions</a> on the filtered EVAL-LT83402-AZ at 12V in, 3.3V out, 2.5A, and 2MHz.</aside>
</div>

{% include lt83402-pcb-stack.html %}

## Supplying a precision rail directly {#before-dropping-the-ldo}

At the supply pins of a precision ADC or RF front end, measure RMS noise over the frequency band to which the load is sensitive. Use a scope at the same pins to measure the 2MHz ripple and narrow switching spikes, then step the load through its expected current range to check for undershoot and overshoot. Even the probe ground matters at these levels. In his regulator measurements, Jim Williams showed how adding a trigger probe formed a ground loop and increased the apparent ripple. [AN70, Figures C3 and C4](https://www.analog.com/media/en/technical-documentation/application-notes/an70.pdf#page=32).

If the buck meets the load’s limits over the operating range, it can supply the rail directly. If the 2MHz ripple exceeds the limit, a low-dropout regulator (LDO) following the buck needs enough rejection at 2MHz with the available headroom. At 2.5A, every 100mV dropped across its pass transistor dissipates 250mW.

As chip lead, I worked with the applications, validation, test, and qualification teams from concept through silicon debug and [release](https://www.linkedin.com/posts/vgmos_analogdevices-powerelectronics-lownoise-activity-7391518741676638208-qXI3).

## Comparison with the <span class="technical-term">LT83205</span> {#comparing-published-2mhz-noise-against-lt83205}

### Output noise at <span class="technical-term">2MHz</span> {#lt83205-noise-spectrum}

The [LT83205](https://www.analog.com/en/products/lt83205.html) is an 18V, 5A Silent Switcher 3 buck. Its data sheet reports noise over the same 10Hz to 100kHz band. The published 1V circuit also runs from 12V at 2MHz, but its broad noise peak straddles 100kHz. Only part of that peak enters the RMS result. Most of the LT83402 circuit’s peak falls inside the band.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83205-revc-p11-fig4-noise-load.png' | relative_url }}" alt="LT83205 output-noise density at 0A, 1A, 3A, and 5A. The broad peak straddles 100kHz. At 3A, noise over 10Hz–100kHz is 4.93µV RMS." width="840" height="630" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83205 output-noise density.</strong> Four loads from 0A to 5A, with 12V in, 1V out, 2MHz switching, and 25°C. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=11">LT83203/LT83205 Rev. C, Figure 4</a>.</figcaption>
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
  <p>Both SET poles lie below the 10Hz band edge. The LT83205’s 10kΩ and 2.2µF give 7.2Hz, compared with 4.8Hz for the LT83402.<sup><a class="sidenote-mark" id="bench-comp-ref" href="#bench-comp-note" role="doc-noteref" aria-label="Read sidenote 4 on LT83402 and LT83205 bench components">4</a></sup> The different output voltages, rated loads, output filters, and compensation networks prevent a like-for-like noise ranking. Comparing the two ICs for a particular rail would require measurements at the same operating point and bandwidth.</p>
  <aside class="sidenote" id="bench-comp-note" role="note" aria-label="Sidenote 4 on LT83402 and LT83205 bench components" tabindex="-1"><sup><a class="sidenote-mark" href="#bench-comp-ref" aria-label="Return to the bench components reference">4</a></sup> Figure 59 shows 82pF from <var>V</var><sub>C</sub> to ground. <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=38">Figure&nbsp;60</a>’s six output capacitors total 185.9µF before DC-bias derating.</aside>
</div>

### Switch-node voltage at 5A {#lt83205-switch-node}

The LT83203/LT83205 family trace below and the [LT83402 trace at 2.5A](#lt83402-switch-edge) both show the switch node with 12V in and a vertical scale of 2V/div. The time bases differ. The LT83402 capture uses 2ns/div, the 5A family capture uses 5ns/div, and neither figure specifies switching frequency. A rise-time comparison would require matched operating conditions, probing, and voltage thresholds.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83203-lt83205-revc-p16-fig38-switch-rising-edge.png' | relative_url }}" alt="LT83203/LT83205 family switch-node voltage at 12V in and 5A. The trace dips before the rise and rings briefly afterward. Horizontal 5ns/div, vertical 2V/div." width="840" height="610" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83203/LT83205 family at 5A.</strong> A small damped oscillation follows the rising edge. Horizontal 5ns/div, vertical 2V/div. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=16">Rev. C, Figure 38</a>.</figcaption>
</figure>

## Technical references

- Analog Devices, [*LT83401/LT83402: 42V, 1A/2.5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference*](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf), data sheet, Rev. 1, April 2026.
- Analog Devices, [*LT83203/LT83205: 18V, 3A/5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference*](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf), data sheet, Rev. C, January 2026.
- Analog Devices, [EVAL-LT83402-AZ evaluation board](https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/eval-lt83401-az-eval-lt83402-az.html). The homepage animation uses revision B component locations. The four copper views come from the board's fabrication artwork.
