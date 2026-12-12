---
title: Analog and PWM Dimming of LEDs
institution: Georgia Tech
period: 2020–2021
papers:
  - venue: IEEE IECON
    full_venue: Annual Conference of the IEEE Industrial Electronics Society
    month: "2021-10"
    doi: 10.1109/IECON48115.2021.9589840
role: MS thesis with Prof. Gabriel Rincón-Mora
date: 2021-12-10
summary: I compared analog dimming with three forms of pulse-width modulation (PWM) at equal light output. In my simulations, analog dimming drew less battery power over most of the range.
description: I compared four ways to dim a string of LEDs at the same average light output and traced the losses from the battery to the LEDs.
---

Converter efficiency tells me what fraction of the battery power reaches the LEDs. To find how much light each watt produces, I included the LED string in my model of the buck-boost driver.

## Light per input watt {#measure-light-per-input-watt-not-converter-efficiency-alone}

With analog dimming, I reduced the LED current. With PWM, I shortened the pulses and held the peak current fixed. At the higher pulse current, the forward voltage rose and the LEDs emitted fewer lumens per watt.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/luminous-efficiency.png' | relative_url }}" alt="Original IECON luminous-efficiency plot showing analog dimming peaking near 93 lumens per watt and PWM near 59 lumens per watt." width="1656" height="670" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 9. Luminous efficiency.</strong> At 180lm, analog dimming gives 93lm/W and PWM about 59lm/W. The lines show my model and the squares show the SPICE results. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=2">IECON 2021</a>.</figcaption>
</figure>

## At low light levels {#analog-vs-pwm-across-the-dimming-range}

As I reduced the LED current, the controller and gate drivers still drew power. At the lowest light levels, the driver drew less power with PWM because it could shut down between pulses.

<details class="project-settings" id="driver-details" markdown="1">
<summary>Driver circuit, dimming range and publications</summary>

### The buck-boost converter {#where-energy-goes-in-each-dimming-method}

The voltage across four LEDs in series can fall below the battery voltage or rise above it. I used a buck-boost converter to regulate the LED current in either case.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/power-stage.png' | relative_url }}" alt="Original IECON schematic of the switched-inductor buck-boost LED driver power stage feeding four LEDs." width="1846" height="336" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 2. Power stage.</strong> The inductor and output capacitor store energy that can keep the LEDs on after the converter shuts down. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=1">IECON 2021</a>.</figcaption>
</figure>

I compared three ways to interrupt the LED current. The first shuts down the converter. The other two use a switch in parallel or in series with the LEDs.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/power-loss-breakdown.png' | relative_url }}" alt="Original IECON power-loss breakdown plot comparing analog and PWM dimming losses across luminous flux." width="1726" height="546" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 13. Power loss at equal light output.</strong> Over most of the range, the extra input power required by PWM exceeds the loss in either dimming switch. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=3">IECON 2021</a>.</figcaption>
</figure>

<figure class="source-figure source-figure--table">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/comparison-table.png' | relative_url }}" alt="Original IECON comparison table for analog, shutdown PWM, shunt-switched PWM, and series-switched PWM dimming." width="1766" height="786" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Table I. Dimming range.</strong> A series switch disconnects the LEDs while the output capacitor holds its charge. This gives the shortest pulses of the three PWM methods. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=6">IECON 2021</a>.</figcaption>
</figure>

### Published work

- Vasu Gupta and Gabriel A. Rincón-Mora, ["Dimming DC–DC LED Drivers: Luminous Efficiency, Power Losses, & Best-in-Class,"](https://doi.org/10.1109/IECON48115.2021.9589840) IECON 2021 – 47th Annual Conference of the IEEE Industrial Electronics Society, pp. 1–6, 2021.
- Vasu Gupta, ["Dimming DC–DC LED Drivers: Power Losses, Luminous Efficiency & Best-in-Class,"](https://repository.gatech.edu/entities/publication/8d35e029-25b7-40ed-b7de-0392023dd439) M.S. thesis, School of Electrical and Computer Engineering, Georgia Institute of Technology, December 2021.

</details>
