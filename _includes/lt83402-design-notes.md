In this circuit the [LT83402](https://www.analog.com/en/products/lt83402.html) switches at 2MHz. The output noise measurement stops at 100kHz, so it excludes the switching ripple.

{% include lt83402-circuit.html %}

## From <span class="technical-term">SET</span> to the output {#why-the-set-pin-path-stays-quiet}

The divider on the right feeds the power-good input, PGFB. The error amplifier compares the full output voltage at OUTS with the reference voltage at SET.

<div class="sidenote-group">
  <p>The capacitor at SET filters noise from the reference current source. Where the loop gain is high, the output follows SET with unity gain.<sup><a class="sidenote-mark" id="set-startup-ref" href="#set-startup-note" role="doc-noteref" aria-label="Read sidenote 1 on SET capacitor at start-up">1</a></sup></p>
  <aside class="sidenote" id="set-startup-note" role="note" aria-label="Sidenote 1 on SET capacitor at start-up" tabindex="-1"><sup><a class="sidenote-mark" href="#set-startup-ref" aria-label="Return to the SET capacitor at start-up reference">1</a></sup> At start-up the LT83402 <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=35">increases the SET current</a> to charge this capacitor faster.</aside>
</div>

## Output noise {#baseband-noise}

<div class="sidenote-group">
  <p>With 1µF at SET and a 2.5A load, Analog Devices measured <strong>2.80µV&nbsp;RMS</strong> of output noise from 10Hz to 100kHz. A larger capacitor made little difference over this band.<sup><a class="sidenote-mark" id="noise-sweep-ref" href="#noise-sweep-note" role="doc-noteref" aria-label="Read sidenote 2 on the SET capacitance sweep">2</a></sup></p>
  <aside class="sidenote" id="noise-sweep-note" role="note" aria-label="Sidenote 2 on the SET capacitance sweep" tabindex="-1"><sup><a class="sidenote-mark" href="#noise-sweep-ref" aria-label="Return to the SET capacitance sweep reference">2</a></sup> Larger values reduce the noise density near 10Hz. See the <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">capacitor sweep in Figure&nbsp;5</a>.</aside>
</div>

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
  <figcaption><strong>Output noise density.</strong> At 2.5A, the broad peak near 50kHz falls below the other two traces. Test conditions were 12V in, 3.3V out, 2MHz and 25°C. <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=11">Rev. 1, Figure 4</a>.</figcaption>
</figure>

## High-side turn-on {#switch-rising-edges}

At a 2.5A load, the [inductor current]({{ '/tools/buck-converter/?preset=lt83402' | relative_url }}) is still positive just before turn-on. It flows from ground through the low-side path to the inductor.

<figure id="lt83402-switch-edge" class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83402-rev1-p16-fig37-switch-rising-edge.png' | relative_url }}" alt="LT83402 switch-node voltage at 12V in and 2.5A. A shallow dip precedes the rise. Horizontal 2ns/div, vertical 2V/div." width="810" height="595" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Switch-node voltage at 12V in, 2.5A load.</strong> Horizontal 2ns/div, vertical 2V/div. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=16">Rev. 1, Figure 37</a>.</figcaption>
</figure>

The high-side switch takes over in a few nanoseconds. The inductor current barely changes, but the input bypass capacitors must now supply it.

## The two input bypass loops {#input-bypass-loops}

That rapid change in capacitor current produces a voltage spike across the [loop inductance](https://www.analog.com/en/resources/app-notes/an-136.html). Each side of the package has an input pin beside a ground pin, so each bypass loop can be short.

{% include lt83402-package.html %}

<div class="sidenote-group">
  <p>Current circulates in opposite directions through the loops around <a href="#pcb-c7">C7</a> and <a href="#pcb-c9">C9</a>. Their magnetic fields partially cancel when the currents and loop areas are similar.<sup><a class="sidenote-mark" id="emi-ref" href="#emi-note" role="doc-noteref" aria-label="Read sidenote 3 on Silent Switcher emissions">3</a></sup></p>
  <aside class="sidenote" id="emi-note" role="note" aria-label="Sidenote 3 on Silent Switcher emissions" tabindex="-1"><sup><a class="sidenote-mark" href="#emi-ref" aria-label="Return to the Silent Switcher emissions reference">3</a></sup> Analog Devices measured <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=17">emissions</a> with an input filter on the evaluation board.</aside>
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

## Powering a precision <span class="technical-term">ADC</span> {#before-dropping-the-ldo}

I’d [sense the voltage at the load](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf#page=9) by connecting [OUTS](#pcb-14) to the positive terminal and returning the [SET](#pcb-13) resistor to the negative terminal.

To decide whether the ADC needs a linear regulator, I’d [compare its output spectra](https://www.analog.com/media/en/reference-design-documentation/design-notes/dn518.pdf#page=2) with the buck and with a low-noise linear supply. I’d hold the input signal, clock and rail voltage fixed and look for new spurs or a higher noise floor.

<details class="project-settings" id="noise-data" markdown="1">
<summary>Test conditions for the LT83402 and LT83205</summary>

### The <span class="technical-term">LT83205</span> test circuit {#comparing-published-2mhz-noise-against-lt83205}

The two data sheets use the same noise bandwidth. Even at 1A, the two measurements compare a 3.3V output with a 1V output. The output filters and compensation also differ.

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
  <p>The table lists nominal capacitance. The effective capacitance depends on DC bias.<sup><a class="sidenote-mark" id="bench-comp-ref" href="#bench-comp-note" role="doc-noteref" aria-label="Read sidenote 4 on LT83402 and LT83205 bench components">4</a></sup></p>
  <aside class="sidenote" id="bench-comp-note" role="note" aria-label="Sidenote 4 on LT83402 and LT83205 bench components" tabindex="-1"><sup><a class="sidenote-mark" href="#bench-comp-ref" aria-label="Return to the bench components reference">4</a></sup> Figure&nbsp;59 shows 82pF from <var>V</var><sub>C</sub> to ground. The LT83205 output capacitors in <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=38">Figure&nbsp;60</a> (<span class="technical-term">2 × 2.2µF</span>, 10µF, 22µF, 47µF and 100µF) total 183.4µF before DC-bias derating.</aside>
</div>

### Output noise at <span class="technical-term">2MHz</span> switching {#lt83205-noise-spectrum}

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83205-revc-p11-fig4-noise-load.png' | relative_url }}" alt="LT83205 output-noise density at 0A, 1A, 3A, and 5A. The broad peak straddles 100kHz. At 3A, noise over 10Hz–100kHz is 4.93µV RMS." width="840" height="630" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83205 output-noise density.</strong> Four loads from 0A to 5A, with 12V in, 1V out, 2MHz switching, and 25°C. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=11">LT83203/LT83205 Rev. C, Figure 4</a>.</figcaption>
</figure>

### Switch-node voltage at <span class="technical-term">5A</span> {#lt83205-switch-node}

The time scales and loads differ from the [LT83402 trace](#lt83402-switch-edge), and neither figure specifies switching frequency.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/lt83402/lt83203-lt83205-revc-p16-fig38-switch-rising-edge.png' | relative_url }}" alt="LT83203/LT83205 family switch-node voltage at 12V in and 5A. The trace dips before the rise and rings briefly afterward. Horizontal 5ns/div, vertical 2V/div." width="840" height="610" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>LT83203/LT83205 family at 5A.</strong> A small damped oscillation follows the rising edge. Horizontal 5ns/div, vertical 2V/div. Analog Devices, <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf#page=16">Rev. C, Figure 38</a>.</figcaption>
</figure>

</details>

### Technical references

[LT83401/LT83402 data sheet, Rev. 1](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83401-lt83402.pdf) · [LT83203/LT83205 data sheet, Rev. C](https://www.analog.com/media/en/technical-documentation/data-sheets/lt83203-lt83205.pdf) · [Evaluation board, Rev. B]({{ page.board_figure.url }})
