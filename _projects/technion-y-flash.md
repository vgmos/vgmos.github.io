---
title: A Trainable DAC with Y-Flash Cells
institution: Technion
period: 2018–2020
papers:
  - venue: Nature Electronics
    month: "2019-12"
    doi: 10.1038/s41928-019-0331-1
  - venue: DATE
    full_venue: Design, Automation & Test in Europe Conference & Exhibition
    month: "2020-03"
    doi: 10.23919/DATE48585.2020.9116354
role: Verilog-A device model and DAC simulations
date: 2020-03-01
summary: I simulated a 4-bit digital-to-analog converter (DAC) with one Y-Flash cell per bit. Training the cells made the output voltage steps nearly equal.
description: I fitted a Y-Flash model to measured device data and simulated a 4-bit DAC that learns its current weights. The weights cannot correct offset at zero code.
---

I worked with the ASIC<sup>2</sup> group at the Technion to model a [Y-Flash cell](https://doi.org/10.1038/s41928-019-0331-1) in Verilog-A. At a fixed read voltage, the charge stored on the floating gate sets the current through the cell.
{:#how-a-floating-gate-stores-an-analog-weight}

## Training a <span class="technical-term">4-bit DAC</span> {#training-a-4-bit-dac-instead-of-matching-it}

For equal output steps, the four branch currents must be in the ratio **1:2:4:8**. In SPICE, my training loop compared the output at each code with its target. It then applied program or erase pulses to adjust the currents.

<figure class="source-figure">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-dac.png' | relative_url }}" alt="Y-Flash based 4-bit DAC architecture with four Y-Flash cells feeding a transimpedance amplifier and an external software training loop." width="1299" height="1119" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Four current branches.</strong> Each high bit turns on one branch. The amplifier converts the sum of the branch currents to a voltage.</figcaption>
</figure>

The transition from `0111` to `1000` turns off three branches and turns on the fourth. Before training, the output magnitude fell at this transition. After training, it rose by one step.

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-dac-output.png' | relative_url }}" alt="DAC output plot comparing the initial irregular DAC response against the final trained staircase response." width="1956" height="1030" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Simulated output before and after training.</strong> The blue trace shows the output magnitude and the red staircase shows the target. I used ideal peripheral circuits.</figcaption>
</figure>

## Offset at zero code {#what-happens-at-zero-code}

At `0000`, all four branches are off, so changing the weights cannot cancel amplifier offset. I proposed a separate trim for that purpose. The simulations shown here use an ideal amplifier.

<details class="project-settings" id="device-model" markdown="1">
<summary>Device model, training curves and publications</summary>

### Modeling the cell in Cadence {#bringing-the-device-into-cadence}

This collaboration grew out of my undergraduate thesis at BITS Pilani. I fitted the model to measured program and erase curves and implemented it in Verilog-A. We used it to simulate Y-Flash cells alongside CMOS transistors in Cadence Virtuoso.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-iv-hysteresis.png' | relative_url }}" alt="Y-Flash memristive I-V simulation showing asymmetric hysteresis across drain-source voltage." width="1920" height="656" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Simulated read current.</strong> The stored charge sets the current at the chosen read voltage. <a href="https://asic2.group/wp-content/uploads/2021/02/Y-flash-manual-1.pdf#page=5">Model manual, Fig. 8</a>.</figcaption>
</figure>

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-threshold-training.png' | relative_url }}" alt="Training plot showing four Y-Flash threshold voltages converging over roughly 300 samples." width="1295" height="906" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Cell thresholds during training.</strong> The cells start at the same threshold. Nearly equal changes in threshold double the read current from one branch to the next.</figcaption>
</figure>

### Published work

- Loai Danial, Vasu Gupta, Evgeny Pikhay, Yakov Roizin, and Shahar Kvatinsky, ["Modeling a Floating-Gate Memristive Device for Computer Aided Design of Neuromorphic Computing,"](https://doi.org/10.23919/DATE48585.2020.9116354) 2020 Design, Automation & Test in Europe Conference & Exhibition (DATE), pp. 472–477, 2020.
- Loai Danial, Evgeny Pikhay, Eric Herbelin, Nicolas Wainstein, Vasu Gupta, Nimrod Wald, Yakov Roizin, Ramez Daniel, and Shahar Kvatinsky, ["Two-terminal floating-gate transistors with a low-power memristive operation mode for analogue neuromorphic computing,"](https://doi.org/10.1038/s41928-019-0331-1) Nature Electronics, vol. 2, no. 12, pp. 596–605, 2019.
- Vasu Gupta, Loai Danial, and Shahar Kvatinsky, ["Verilog-A model – Y-flash memristive device,"](https://asic2.group/wp-content/uploads/2021/02/Y-flash-manual-1.pdf) technical manual, ASIC² research group, Technion–Israel Institute of Technology, undated, 6 pp.

### Further reading

- Loai Danial, Nicolás Wainstein, Shraga Kraus, and Shahar Kvatinsky, ["DIDACTIC: A Data-Intelligent Digital-to-Analog Converter with a Trainable Integrated Circuit using Memristors,"](https://doi.org/10.1109/JETCAS.2017.2780251) IEEE Journal on Emerging and Selected Topics in Circuits and Systems, vol. 8, no. 1, pp. 146–158, March 2018. The trainable-DAC approach behind my follow-on study.

</details>
