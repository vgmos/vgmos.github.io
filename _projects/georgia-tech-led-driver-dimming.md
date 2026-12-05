---
title: Dimming DC-DC LED Driver
institution: Georgia Tech
period: 2020–2021
publication: MS thesis, IECON 2021
papers:
  - venue: IEEE IECON
    full_venue: Annual Conference of the IEEE Industrial Electronics Society
    month: "2021-10"
    doi: 10.1109/IECON48115.2021.9589840
role: MS thesis researcher, first author
kind: project
featured: true
topics:
  - power IC
  - LED drivers
  - switched-inductor converters
  - dimming
status: MS thesis and IECON 2021 paper
date: 2021-12-10
summary: Which dimming method gives the most light per input watt? An analytical loss model of a 12V buck-boost LED driver, checked against SPICE.
description: MS thesis on dimming DC-DC LED drivers under Gabriel Rincón-Mora, comparing analog, shutdown PWM, shunt-switched PWM, and series-switched PWM by luminous efficiency, power loss, and dimming range.
---

There are two standard ways to dim an LED string: reduce its DC forward current (**analog dimming**) or chop a fixed peak current into pulses (**PWM dimming**). One might expect both methods to draw the same input power at the same average current. They do not, for two physical reasons. First, LEDs exhibit **efficacy droop**: as forward current climbs, light output grows sublinearly while forward voltage rises, so every electrical watt yields *fewer* lumens at high current. Second, interrupting current in a switched-inductor stage forces a choice about where stored magnetic and capacitive energy go on every PWM edge.

For my MS thesis with Prof. Gabriel Rincón-Mora at Georgia Tech, I built an analytical loss model linking LED electro-optical droop to converter losses across four dimming schemes, and validated it in SPICE.

## Measure light per input watt, not converter efficiency alone

Comparing drivers at equal average current hides the LED's own nonlinearity. The system-level figure of merit is **luminous efficiency** (<var>η</var><sub>L</sub>), the lumens delivered per watt drawn from the supply, evaluated at equal luminous flux. That single ratio captures both LED efficacy droop and every loss mechanism in the power stage: switch conduction, gate drive, inductor resistance, output capacitor ESR, and controller overhead.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/power-stage.png' | relative_url }}" alt="Original IECON schematic of the switched-inductor buck-boost LED driver power stage feeding four LEDs." width="1846" height="336" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 2. Power stage.</strong> The four-switch non-inverting synchronous buck-boost LED driver (<span class="math-inline"><var>L</var><sub>X</sub> = 4.7µH</span>, <span class="math-inline"><var>C</var><sub>O</sub> = 10µF</span>) supplying four series LEDs. Source: <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=1">IECON 2021</a>.</figcaption>
</figure>

To ground the comparison in an automotive rail, I modeled a 12V four-switch non-inverting synchronous buck-boost stage supplying up to 1A into four series CREE XP-E2-class LEDs. The string's forward voltage is close to the nominal 12V battery voltage, so the stage must both step down and step up. The model pairs measured LED light-vs.-current and voltage-vs.-current curves with the converter's switching, conduction, and quiescent losses.

## Where energy goes in each dimming method

**Analog dimming** lowers the regulated DC current through the string. LED efficacy is higher at lower current, so the string produces the same light with less electrical power. The <span class="math-inline"><var>i</var><sup>2</sup><var>R</var></span> conduction loss in the inductor and switches also falls quadratically.

**PWM dimming** instead holds the on-state current at 1A and varies the duty cycle. Whenever the LEDs conduct, the string and the power stage both operate at 1A, where LED efficacy is lower and conduction loss is higher. In addition, gating a switched-inductor output introduces transient and energy-disposal tradeoffs that differ across the three PWM topologies:

- **Shutdown PWM** disables the converter during the off interval. Leftover inductor current decays and the output capacitor continues discharging into the LEDs, which slows turn-off and turn-on (<span class="math-inline"><var>t</var><sub>R</sub> + <var>t</var><sub>F</sub> ≤ 100µs</span>) and limits dimming range to 1–100%, with no added power switch.
- **Shunt-switched PWM** closes an auxiliary switch in parallel with the LED string to turn the light off quickly. Turn-off is fast, but shorting the output dumps <var>C</var><sub>O</sub>'s stored charge to ground. On every turn-on, the converter must rebuild the output voltage from zero, which adds capacitor-recharge power loss (<var>P</var><sub>C</sub>) and slows turn-on (<span class="math-inline"><var>t</var><sub>R</sub> + <var>t</var><sub>F</sub> ≤ 120µs</span>, dimming range 1.2–100%).
- **Series-switched PWM** opens a switch in series with the LEDs, cutting string current in <span class="math-inline">≤ 10ns</span> (extending dimming range to ≈ 0–100%). <var>C</var><sub>O</sub> stays charged near the string's forward voltage, so no energy is spent on recharge. The cost moves to continuous conduction loss in the series switch (<var>P</var><sub>R</sub>), gate drive (<var>P</var><sub>G</sub>), and managing leftover inductor energy (<var>P</var><sub>L</sub>).

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/power-loss-breakdown.png' | relative_url }}" alt="Original IECON power-loss breakdown plot comparing analog and PWM dimming losses across luminous flux." width="1726" height="546" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 13. Power-loss breakdown.</strong> The PWM penalty (<span class="math-inline">Δ<var>P</var><sub>PWM</sub></span>, peaking at 2.2W) is the extra power needed to run the LEDs at 1A instead of dimming continuously, while <var>P</var><sub>SL(PWM)</sub> exceeds <var>P</var><sub>SL(A)</sub> through higher pulsed conduction loss; added shunt and series switch losses (<span class="math-inline">Δ<var>P</var><sub>SH</sub></span>, <span class="math-inline">Δ<var>P</var><sub>SE</sub></span>) remain far smaller. Source: <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=3">IECON 2021</a>.</figcaption>
</figure>

## Analog vs. <span class="technical-term">PWM</span> across the dimming range

Across nearly the entire brightness range, analog dimming is more efficient than PWM dimming at 1A. Analog dimming peaks at **93lm/W** (near 180lm, or ~0.16A), up to **57% higher** luminous efficiency than PWM's nearly flat **59lm/W**. The analytical model matches SPICE within 1%. PWM's curve stays flat because light output and average input power scale proportionally with duty cycle at the fixed 1A operating point.

At low regulated current, the converter enters **discontinuous conduction mode (DCM)**: each switching cycle transfers a smaller magnetic packet, inductor current returns to zero, and the stage idles while <var>C</var><sub>O</sub> sustains the string. Extending that idle interval gives the analytical model a 0–100% analog dimming range; in hardware, current-sense offset, noise, and the LED's minimum emission threshold bound the dim end.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/luminous-efficiency.png' | relative_url }}" alt="Original IECON luminous-efficiency plot showing analog dimming peaking near 93 lumens per watt and PWM near 59 lumens per watt." width="1656" height="670" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 9. Luminous efficiency.</strong> Analog dimming climbs into the LED's higher-efficacy region (peaking at 93lm/W near 180lm) before fixed converter overhead pulls it down at very low flux; PWM remains flat near 59lm/W, and model error stays under 1%. Source: <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=2">IECON 2021</a>.</figcaption>
</figure>

<figure class="source-figure source-figure--table">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/comparison-table.png' | relative_url }}" alt="Original IECON comparison table for analog, shutdown PWM, shunt-switched PWM, and series-switched PWM dimming." width="1766" height="786" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Table I. Method comparison.</strong> Modeled luminous efficiency, switch overhead, rise-plus-fall transition time, dimming range, and added loss terms across the four schemes. Source: <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=6">IECON 2021</a>.</figcaption>
</figure>

At very low brightness, the ranking reverses. As optical output approaches zero, fixed controller and switching overhead dominates the input power, and analog luminous efficiency falls toward 45lm/W. PWM is then more efficient. Even at mid-brightness, PWM remains the right engineering choice whenever tight chromaticity stability (since LED color coordinates shift slightly with forward current) or extreme contrast ratio outweighs battery life. All values above come from analytical modeling and SPICE simulation of this 12V, four-LED stage.

## Published work

- Vasu Gupta and Gabriel A. Rincón-Mora, ["Dimming DC–DC LED Drivers: Luminous Efficiency, Power Losses, & Best-in-Class,"](https://doi.org/10.1109/IECON48115.2021.9589840) IECON 2021 – 47th Annual Conference of the IEEE Industrial Electronics Society, pp. 1–6, 2021.
- Vasu Gupta, ["Dimming DC–DC LED Drivers: Power Losses, Luminous Efficiency & Best-in-Class,"](https://repository.gatech.edu/entities/publication/8d35e029-25b7-40ed-b7de-0392023dd439) M.S. thesis, School of Electrical and Computer Engineering, Georgia Institute of Technology, December 2021.
