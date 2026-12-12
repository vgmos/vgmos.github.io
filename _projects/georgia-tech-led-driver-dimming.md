---
title: Dimming DC-DC LED Driver
display_title: 'Dimming <span class="title-compound">DC-DC</span> LED Driver'
institution: Georgia Tech
period: 2020–2021
papers:
  - venue: IEEE IECON
    full_venue: Annual Conference of the IEEE Industrial Electronics Society
    month: "2021-10"
    doi: 10.1109/IECON48115.2021.9589840
role: MS thesis researcher, first author
date: 2021-12-10
summary: Four LEDs can deliver 180lm with a steady 160mA or with short 1A pulses. Which draws less power from a 12V battery?
description: My Georgia Tech MS thesis compared the input power, light output and dimming range of four ways to dim a 12V buck-boost LED driver.
---

At 180lm, my model gives about **1.94W** with analog dimming and **3.05W** with pulse-width modulation (PWM). Most of the difference comes from the LEDs.

For my MS thesis with Prof. Gabriel Rincón-Mora at Georgia Tech, I modeled the losses in the driver and the LED string, then checked the model in SPICE.

## Light per input watt {#measure-light-per-input-watt-not-converter-efficiency-alone}

As I raise the forward current, the voltage across each LED rises. The light output also rises, but each additional milliamp buys less light. Even a lossless converter would draw more power to produce 180lm with 1A pulses.

I compared the four methods at equal light output. Dividing the light in lumens by the power drawn from the battery gives the **luminous efficiency** of the whole circuit.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/luminous-efficiency.png' | relative_url }}" alt="Original IECON luminous-efficiency plot showing analog dimming peaking near 93 lumens per watt and PWM near 59 lumens per watt." width="1656" height="670" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 9. Luminous efficiency.</strong> At 180lm, analog dimming gives 93lm/W and PWM about 59lm/W. Dividing 180lm by each value gives the input powers above. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=2">IECON 2021</a>.</figcaption>
</figure>

In the paper we reported up to **57% more light per watt**. For the battery, the useful number is the saving at a fixed brightness. At 180lm, analog dimming draws about **37% less power**.

## Where energy goes in each dimming method

The forward voltage of four series Cree XP-E2 LEDs can fall above or below the 12V supply, so I used a buck-boost converter. For **analog dimming**, I simply reduced the regulated current.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/power-stage.png' | relative_url }}" alt="Original IECON schematic of the switched-inductor buck-boost LED driver power stage feeding four LEDs." width="1846" height="336" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 2. Power stage.</strong> When the LEDs turn off, the 4.7µH inductor still carries current and the 10µF capacitor still holds charge. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=1">IECON 2021</a>.</figcaption>
</figure>

For **PWM**, I kept the on-state current at 1A and varied the pulse width. At 100Hz, each period lasts 10ms. A 1% duty cycle leaves just 100µs to turn the LEDs on and off.

- **Shutdown.** Disable the converter. The inductor and output capacitor keep feeding the LEDs as the current decays. The two transitions together can take 100µs.
- **Shunt switch.** Short the LED string. The light goes out quickly, but the switch also discharges the output capacitor. Charging it again stretches the combined transition time to as much as 120µs.
- **Series switch.** Disconnect the string and leave the capacitor charged. The two transitions take at most 10ns in the model. The extra switch dissipates power while it conducts, and the inductor current still needs a path.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/power-loss-breakdown.png' | relative_url }}" alt="Original IECON power-loss breakdown plot comparing analog and PWM dimming losses across luminous flux." width="1726" height="546" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Fig. 13. Power-loss breakdown.</strong> Pulsing the LEDs at 1A adds up to 2.2W at equal light output. The shunt and series switches account for much less. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=3">IECON 2021</a>.</figcaption>
</figure>

## Analog vs. <span class="technical-term">PWM</span> across the dimming range

Why does the analog curve in Figure&nbsp;9 turn down at the dim end? The inductor current falls to zero each cycle and stays there longer as I reduce the load. The controller still draws power. Eventually those losses outweigh the gain in LED efficacy, and PWM draws less input power for the same light.

<figure class="source-figure source-figure--table">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/led-driver-dimming/comparison-table.png' | relative_url }}" alt="Original IECON comparison table for analog, shutdown PWM, shunt-switched PWM, and series-switched PWM dimming." width="1766" height="786" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Table I. Dimming range at 100Hz.</strong> The modeled lower limits are 1% for shutdown PWM and 1.2% for shunt PWM. The series switch gets much closer to zero. <a href="https://rincon-mora.gatech.edu/publicat/cnfs/iecon21dim.pdf#page=6">IECON 2021</a>.</figcaption>
</figure>

I’d use analog dimming over most of this range to save battery power. If the LED color has to stay constant, holding the on-state current fixed with PWM can matter more. At the dim end, sense offset and noise also limit how little DC current the driver can regulate.

## Published work

- Vasu Gupta and Gabriel A. Rincón-Mora, ["Dimming DC–DC LED Drivers: Luminous Efficiency, Power Losses, & Best-in-Class,"](https://doi.org/10.1109/IECON48115.2021.9589840) IECON 2021 – 47th Annual Conference of the IEEE Industrial Electronics Society, pp. 1–6, 2021.
- Vasu Gupta, ["Dimming DC–DC LED Drivers: Power Losses, Luminous Efficiency & Best-in-Class,"](https://repository.gatech.edu/entities/publication/8d35e029-25b7-40ed-b7de-0392023dd439) M.S. thesis, School of Electrical and Computer Engineering, Georgia Institute of Technology, December 2021.
