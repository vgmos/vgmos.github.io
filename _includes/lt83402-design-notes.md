In a buck converter with two equal feedback resistors, the error amplifier senses half the output voltage. For the feedback voltage to follow a 1µV change in the reference, the output has to change by 2µV. Reference noise sees this same gain of two at frequencies where the loop gain is high.

In Figure&nbsp;59, the [LT83402](https://www.analog.com/en/products/lt83402.html) senses the full output voltage at OUTS. The noise gain is unity, and the 1µF capacitor at SET filters the reference. With 12V in, 3.3V out and a 2.5A load, the measured output noise is 2.80µV&nbsp;RMS from 10Hz to 100kHz.

{% include lt83402-circuit.html %}

## Filtering the reference at <span class="technical-term">SET</span> {#why-the-set-pin-path-stays-quiet}

The 280kΩ and 49.9kΩ resistors on the right of Figure&nbsp;59 divide 3.3V down to about 0.5V at PGFB. This divider sets the power-good thresholds and determines when fast start-up ends.

The 33.2kΩ resistor on the left sets the output voltage. A nominal 100µA flows out of SET and develops 3.32V across this resistor. The error amplifier compares this voltage at its noninverting input with the output voltage at OUTS.

If a load step pulls OUTS below SET, the error amplifier raises <var>V</var><sub>C</sub>, allowing the inductor current to reach a [higher peak](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=19) before the high-side switch turns off.

As in the [LT3042 linear regulator](https://www.analog.com/media/en/technical-documentation/data-sheets/lt3042.pdf#page=18), the value of <var>R</var><sub>SET</sub> determines the output voltage independently of the noise gain. With sufficient input headroom, OUTS can sense [up to 15V](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=28) directly. Above 15V, a divider at OUTS raises the low-frequency noise gain to <span class="math-inline technical-term">1 + <var>R</var><sub>TOP</sub>/<var>R</var><sub>BOT</sub></span>. This gain applies to both the reference noise and the input voltage noise of the error amplifier. The divider adds thermal noise of its own.

The 1µF capacitor across <var>R</var><sub>SET</sub> places a pole at 4.8Hz. At 1kHz the capacitor presents only 159Ω in parallel with 33.2kΩ. A given noise current from the reference therefore develops about 1/200 of the voltage it would develop with the resistor alone. The capacitor also filters the thermal noise of <var>R</var><sub>SET</sub>.

<div class="sidenote-group">
  <p>The same capacitor slows start-up. With only 100µA available, the output would take about 76ms to reach 90% of its final value. Fast start-up increases the SET current to about 2.5mA and reduces the <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=35">calculated time</a> to 1.3ms.<sup><a class="sidenote-mark" id="set-startup-ref" href="#set-startup-note" role="doc-noteref" aria-label="Read sidenote 1 on SET start-up thresholds">1</a></sup></p>
  <aside class="sidenote" id="set-startup-note" role="note" aria-label="Sidenote 1 on SET start-up thresholds" tabindex="-1"><sup><a class="sidenote-mark" href="#set-startup-ref" aria-label="Return to the SET start-up thresholds reference">1</a></sup> Fast charging pauses if <span class="math-inline technical-term"><var>V</var><sub>SET</sub> − <var>V</var><sub>OUTS</sub></span> exceeds 30mV. Once PGFB crosses its typical 487mV threshold, fast charge latches off until shutdown or power-down.</aside>
</div>

## Output noise and load current {#baseband-noise}

All three curves in Figure&nbsp;4 were taken with the LT83402 switching at 2MHz. With SYNC/MODE open, the part runs in forced continuous mode after start-up. At 0A load, the inductor current swings about zero.

<figure id="noise-across-load" class="source-figure source-figure--wide noise-figure" data-noise-figure>
  <div class="source-figure__frame">
    <div class="noise-figure__controls">
      <div class="noise-figure__toolbar">
        <span id="lt83402-noise-band">Integrated noise <span class="noise-figure__band">(10Hz–100kHz)</span></span>
        <button type="button" class="noise-figure__reset" data-noise-reset disabled hidden>Show all</button>
      </div>
      <div class="noise-figure__choices" role="group" aria-labelledby="lt83402-noise-band">
        {% for point in page.noise_rms %}
        <button type="button" class="noise-figure__choice" data-noise-trace="{{ point[0] }}" aria-pressed="false" disabled>
          <span class="noise-figure__swatch" aria-hidden="true"></span>
          <span class="noise-figure__reading"><span>{{ point[0] }}</span><span class="noise-figure__rms">{{ point[1] }} RMS</span></span>
        </button>
        {% endfor %}
      </div>
      <span class="visually-hidden" role="status" data-noise-status>Showing all three load traces.</span>
    </div>
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p11-fig4-noise-load.png' | relative_url }}" alt="LT83402 output-noise density from 10Hz to 1MHz. The 0A and 1A traces nearly overlap. At 2.5A, the 30–60kHz peak is smaller." width="815" height="617" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Output noise density.</strong> The traces extend to 1MHz. The RMS readings cover 10Hz to 100kHz (12V in, 3.3V out, 2MHz switching, 25°C). Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Rev. 1, Figure 4</a>.</figcaption>
</figure>

At 1kHz all three curves read about <span class="technical-term">3.5nV/√Hz</span>. Extrapolating that density over the full 10Hz to 100kHz band gives only 1.1µV&nbsp;RMS. At 2.5A the density is roughly <span class="technical-term">10nV/√Hz</span> between 30kHz and 60kHz. Multiplying by the square root of that 30kHz bandwidth gives about 1.7µV&nbsp;RMS from this interval alone.

The 0A and 1A curves nearly coincide. At 2.5A the peak is lower. With SET well bypassed, the [error amplifier](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=20) contributes most of the noise. The loop also attenuates noise from the power stage. A loop gain measurement at each load would help distinguish a change in closed-loop peaking from a change in the noise sources.

<div class="sidenote-group">
  <p><a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Figure&nbsp;5</a> shows the effect of <var>C</var><sub>SET</sub> at 2.5A. Increasing <var>C</var><sub>SET</sub> from 100nF to 1µF reduces the integrated noise from 3.53µV to 2.80µV&nbsp;RMS.<sup><a class="sidenote-mark" id="noise-sweep-ref" href="#noise-sweep-note" role="doc-noteref" aria-label="Read sidenote 2 on the SET RC pole">2</a></sup> At 2.2µF and 4.7µF the density falls further near 10Hz, but the integrated noise is 2.81µV and 2.87µV&nbsp;RMS, respectively. Beyond 1µF, the longer start-up buys little in this band.</p>
  <aside class="sidenote" id="noise-sweep-note" role="note" aria-label="Sidenote 2 on the SET RC pole" tabindex="-1"><sup><a class="sidenote-mark" href="#noise-sweep-ref" aria-label="Return to the SET RC pole reference">2</a></sup> With 33.2kΩ, <span class="math-inline technical-term">1/(2π<var>R</var><sub>SET</sub>&thinsp;<var>C</var><sub>SET</sub>)</span> gives 48Hz at 100nF and 4.8Hz at 1µF. The pole moves below the 10Hz lower limit of integration.</aside>
</div>

## High-side turn-on {#switch-rising-edges}

With 12V in and 3.3V out, the LT83402 in Figure&nbsp;59 switches once every 500ns. Neglecting losses, the 2.2µH inductor sees 8.7V for about 138ns each cycle. Its current rises by 0.54A during this time. At a 2.5A load, the [valley current is about 2.23A]({{ '/tools/buck-converter/?preset=lt83402' | relative_url }}).

One horizontal division in Figure&nbsp;37 spans 2ns. Even with the full 12V across 2.2µH, the inductor current would change by only 11mA in that interval.

Just before high-side turn-on, the low-side path supplies the valley current from ground to SW. The high-side switch takes over this current in a few nanoseconds. In the 3.3V example, that puts a current step of about 2.2A on the input bypass capacitors. The [loop carrying this step](https://www.analog.com/en/resources/app-notes/an-136.html) includes both switches and the bypass capacitors.

The voltage across the parasitic loop inductance, <span class="math-inline technical-term"><var>L</var><sub>loop</sub>&thinsp;d<var>i</var>/d<var>t</var></span>, can excite ringing at SW. Slowing the edge reduces <span class="math-inline technical-term">d<var>i</var>/d<var>t</var></span>. It also prolongs the overlap of voltage and current in the high-side switch, increasing switching loss.

<figure id="lt83402-switch-edge" class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p16-fig37-switch-rising-edge.png' | relative_url }}" alt="LT83402 switch-node voltage at 12V in and 2.5A. A shallow dip precedes the rise. Horizontal 2ns/div, vertical 2V/div." width="810" height="595" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Switch-node voltage at 12V in, 2.5A load.</strong> A shallow dip precedes the rising edge. Horizontal 2ns/div, vertical 2V/div. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=16">Rev. 1, Figure 37</a>.</figcaption>
</figure>

## The two input bypass loops {#input-bypass-loops}

Reducing the loop inductance limits the voltage transient without slowing the edge. On the underside of the LT83402, two ground pins flank SW (pin&nbsp;6). Next to each ground pin is a <var>V</var><sub>IN</sub> pin. Each pair has its own 1µF bypass capacitor in Figure&nbsp;59.

{% include lt83402-package.html %}

<div class="sidenote-group">
  <p>On the evaluation board, <a href="#pcb-c7">C7</a> connects pins 4 and 5, and <a href="#pcb-c9">C9</a> connects pins 8 and 7. Placing each capacitor close to its pin pair keeps the loop area small. The currents circulate in opposite directions, so their magnetic fields partially cancel when the two loops carry comparable currents and enclose similar areas.<sup><a class="sidenote-mark" id="emi-ref" href="#emi-note" role="doc-noteref" aria-label="Read sidenote 3 on Silent Switcher emissions">3</a></sup></p>
  <aside class="sidenote" id="emi-note" role="note" aria-label="Sidenote 3 on Silent Switcher emissions" tabindex="-1"><sup><a class="sidenote-mark" href="#emi-ref" aria-label="Return to the Silent Switcher emissions reference">3</a></sup> Analog Devices measured <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=17">conducted and radiated emissions</a> on the filtered EVAL-LT83402-AZ at 12V in, 3.3V out, 2.5A, and 2MHz.</aside>
</div>

{% include lt83402-pcb-stack.html %}

<script type="module">
  function prepareFigures(notes) {
    const signal = notes.closest("main").vgmosSignal;
    const savedY = notes.open && history.state?.expandedSection === notes.id ? history.state.scroll?.y : null;
    async function enableFigures() {
      if (!notes.open) return;
      notes.removeEventListener("toggle", enableFigures);
      // Fetch in parallel, then connect the pin selector to the assembled board.
      const figures = await Promise.allSettled([
        import("{{ '/js/figures/lt83402-package.js' | relative_url }}?v={{ site.time | date: '%Y%m%d%H%M%S' }}"),
        import("{{ '/js/figures/lt83402-pcb-stack.js' | relative_url }}?v={{ site.time | date: '%Y%m%d%H%M%S' }}"),
        import("{{ '/js/figures/lt83402-bypass.js' | relative_url }}?v={{ site.time | date: '%Y%m%d%H%M%S' }}")
      ]);
      if (!notes.isConnected || signal?.aborted) return;
      // Keep the linked passage in place when controls replace the stills.
      // A reader who has scrolled past the link should stay where they are.
      const target = document.getElementById(location.hash.slice(1));
      const top = target?.getBoundingClientRect().top;
      const restoring = savedY != null && Math.abs(scrollY - savedY) <= 2;
      const following = notes.contains(target) && top >= 0 && top < innerHeight;
      for (const figure of figures) {
        if (figure.status === "fulfilled") figure.value.default(notes, signal);
      }
      if (notes.open && (restoring || following)) {
        await document.fonts.ready;
        if (!notes.open || !notes.isConnected) return;
        if (restoring) {
          window.scrollTo({ top: savedY, behavior: "instant" });
        } else if (location.hash === "#" + target.id) {
          target.scrollIntoView({ behavior: "instant", block: "start" });
        }
      }
    }
    notes.addEventListener("toggle", enableFigures);
    enableFigures();
  }
  prepareFigures(document.getElementById("design-notes"));
</script>

At 2.5A, even 1mΩ of shared return resistance drops 2.5mV. That drop appears as a load regulation error if the <a href="#pcb-13">SET</a> resistor returns to the regulator end of the trace. [Kelvin connect](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=9) <a href="#pcb-14">OUTS</a> to the positive terminal of the load and the ground end of <var>R</var><sub>SET</sub> to the negative terminal.

## Powering a precision <span class="technical-term">ADC</span> {#before-dropping-the-ldo}

The 2.80µV&nbsp;RMS reading excludes the 2MHz switching ripple. To check whether the buck can power an ADC directly, [compare the ADC output spectra](https://www.analog.com/media/en/reference-design-documentation/design-notes/dn518.pdf#page=2) with the buck and with a low-noise linear supply. Keep the supply voltage, input signal and sampling clock fixed. Check for discrete spurs as well as a change in the noise floor.

Probe the supply at the ADC pins to measure switching ripple, edge spikes and the voltage excursion during a load step. In [AN70, Figures C3 and C4](https://www.analog.com/media/en/technical-documentation/application-notes/an70.pdf#page=32), Jim Williams shows how adding a second probe to trigger the oscilloscope creates a ground loop and increases the apparent ripple.

If a low-dropout regulator (LDO) is needed to attenuate the ripple, check its 2MHz supply rejection at the intended load current and available headroom. At 2.5A, every 100mV across the pass transistor costs 250mW.

## Comparison with the <span class="technical-term">LT83205</span> {#comparing-published-2mhz-noise-against-lt83205}

### Output noise with <span class="technical-term">2MHz</span> switching {#lt83205-noise-spectrum}

The [LT83205](https://www.analog.com/en/products/lt83205.html) is an 18V, 5A Silent Switcher 3 buck. Both data sheets integrate the output noise from 10Hz to 100kHz. The 100kHz upper limit cuts through the broad peak in the LT83205 spectrum below. In the [LT83402 spectrum](#noise-across-load), most of the peak falls within the measurement band.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83205-revc-p11-fig4-noise-load.png' | relative_url }}" alt="LT83205 output-noise density at 0A, 1A, 3A, and 5A. The broad peak straddles 100kHz. At 3A, noise over 10Hz–100kHz is 4.93µV RMS." width="840" height="630" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83205 output-noise density.</strong> Four loads from 0A to 5A, with 12V in, 1V out, 2MHz switching, and 25°C. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=11">LT83203/LT83205 Rev. C, Figure 4</a>.</figcaption>
</figure>

<p class="project-table__hint" id="noise-comparison-hint">Scroll to compare both columns →</p>
<div class="project-table" role="region" tabindex="0" aria-label="LT83402 and LT83205 integrated noise with 2MHz switching" aria-describedby="noise-comparison-hint">
  <table aria-label="Output noise and test conditions from Figure 4 of each data sheet">
    <thead>
      <tr><th scope="col">Figure 4</th><th scope="col">LT83402</th><th scope="col">LT83205</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">Noise at 0A</th><td>{{ page.noise_rms['0A'] }} RMS</td><td>4.42µV RMS</td></tr>
      <tr><th scope="row">Noise at 1A</th><td>{{ page.noise_rms['1A'] }} RMS</td><td>4.51µV RMS</td></tr>
      <tr><th scope="row">Noise at rated load</th><td>{{ page.noise_rms['2.5A'] }}&nbsp;RMS at 2.5A</td><td>5.64µV&nbsp;RMS at 5A</td></tr>
      <tr><th scope="row">Input voltage</th><td>12V</td><td>12V</td></tr>
      <tr><th scope="row">Output voltage</th><td>3.3V</td><td>1V</td></tr>
      <tr><th scope="row">Switching frequency</th><td>2MHz</td><td>2MHz</td></tr>
      <tr><th scope="row">Inductance</th><td>2.2µH</td><td>0.47µH</td></tr>
      <tr><th scope="row">Nominal output capacitance</th><td>88µF</td><td>183.4µF</td></tr>
      <tr><th scope="row">SET capacitor</th><td>1µF</td><td>2.2µF</td></tr>
      <tr><th scope="row">Compensation <var>R</var><sub>C</sub></th><td>1kΩ</td><td>1.82kΩ</td></tr>
      <tr><th scope="row">Compensation <var>C</var><sub>C</sub></th><td>4.7nF</td><td>2.2nF</td></tr>
    </tbody>
  </table>
</div>

<div class="sidenote-group">
  <p>Both SET poles lie below the 10Hz band edge. The LT83205’s 10kΩ and 2.2µF give 7.2Hz, compared with 4.8Hz for the LT83402.<sup><a class="sidenote-mark" id="bench-comp-ref" href="#bench-comp-note" role="doc-noteref" aria-label="Read sidenote 4 on LT83402 and LT83205 bench components">4</a></sup> Even at 1A, the two measurements compare a 3.3V output with a 1V output. The output filters and compensation also differ. For a given rail, compare the two parts at the same input voltage, output voltage, load current, switching frequency and measurement bandwidth.</p>
  <aside class="sidenote" id="bench-comp-note" role="note" aria-label="Sidenote 4 on LT83402 and LT83205 bench components" tabindex="-1"><sup><a class="sidenote-mark" href="#bench-comp-ref" aria-label="Return to the bench components reference">4</a></sup> Figure&nbsp;59 shows 82pF from <var>V</var><sub>C</sub> to ground. The LT83205 output capacitors in <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=38">Figure&nbsp;60</a> (<span class="technical-term">2 × 2.2µF</span>, 10µF, 22µF, 47µF and 100µF) total 183.4µF before DC-bias derating.</aside>
</div>

### Switch-node voltage at <span class="technical-term">5A</span> {#lt83205-switch-node}

Both switch-node waveforms use 12V in and 2V/div vertically. One horizontal division spans 5ns in the 5A trace below and 2ns in the [LT83402 trace at 2.5A](#lt83402-switch-edge). The load currents differ, and neither figure specifies switching frequency. A rise-time comparison would require the same operating point, probe setup and voltage thresholds.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83203-lt83205-revc-p16-fig38-switch-rising-edge.png' | relative_url }}" alt="LT83203/LT83205 family switch-node voltage at 12V in and 5A. The trace dips before the rise and rings briefly afterward. Horizontal 5ns/div, vertical 2V/div." width="840" height="610" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83203/LT83205 family at 5A.</strong> A small damped oscillation follows the rising edge. Horizontal 5ns/div, vertical 2V/div. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=16">Rev. C, Figure 38</a>.</figcaption>
</figure>

## Technical references

- Analog Devices, [*LT83401/LT83402: 42V, 1A/2.5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference*](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf), data sheet, Rev. 1, April 2026.
- Analog Devices, [*LT83203/LT83205: 18V, 3A/5A Step-Down Silent Switcher 3 with Ultra-Low Noise Reference*](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf), data sheet, Rev. C, January 2026.
- Analog Devices, [EVAL-LT83402-AZ evaluation board](https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/eval-lt83401-az-eval-lt83402-az.html). The homepage animation uses revision B component locations. The four copper views come from the board’s fabrication artwork.
