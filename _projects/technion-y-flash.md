---
title: Y-Flash Device Modeling and Trainable DAC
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
role: Device modeling, Verilog-A, and the trainable-DAC study
date: 2020-03-01
summary: In simulation, I could train four floating-gate cells to set the steps of a 4-bit DAC. What could I adjust at code 0000, when all four cells were off?
description: A Verilog-A model for Y-Flash cells at the Technion and a simulated 4-bit DAC that uses stored charge to set four binary-weighted currents.
---

My undergraduate thesis at BITS Pilani grew into a two-year collaboration with the ASIC<sup>2</sup> group at the Technion. I worked on a Verilog-A model of a Y-Flash cell and used it to study a DAC whose bit weights I could change after fabrication.

## How a floating gate stores an analog weight

Two NMOS transistors share an insulated polysilicon gate in this [180nm CMOS cell](https://doi.org/10.1038/s41928-019-0331-1). One transistor puts charge on the gate. The other lets us read how much is there.

A program pulse of about 5V injects hot electrons onto the floating gate. The effective threshold <var>V</var><sub>th</sub> rises and the read current falls. An erase pulse of about 8V injects hot holes, lowering the threshold and raising the current. When the pulse ends, the gate retains its charge.

At the lower read voltage, the transistor operates in subthreshold. The current depends exponentially on <var>V</var><sub>th</sub>. That makes a small change in stored charge useful for setting a current.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-iv-hysteresis.png' | relative_url }}" alt="Y-Flash memristive I-V simulation showing asymmetric hysteresis across drain-source voltage." width="1920" height="656" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Simulated <var>I</var>–<var>V</var> curve.</strong> At a fixed read bias, the local slope gives the incremental conductance <var>g</var><sub>read</sub>. <a href="https://asic2.group/wp-content/uploads/2021/02/Y-flash-manual-1.pdf#page=5">Model manual, Fig. 8</a>.</figcaption>
</figure>

For a small signal around that bias, <span class="math-inline">Δ<var>I</var> ≈ <var>g</var><sub>read</sub>&thinsp;Δ<var>V</var></span>. The cell behaves like a programmable resistor over a limited voltage and frequency range. For the DAC I held the read voltage fixed and programmed the DC current itself.

## Bringing the device into Cadence

I fitted the program and erase dynamics to measured switching data in MATLAB and implemented the compact model in Verilog-A. This let us simulate a cell alongside CMOS transistors in Cadence Virtuoso. A stochastic version let us vary the cells in Monte Carlo simulations.

With 20µs pulses at 50% duty cycle, the deterministic model resolves more than **650 resistance levels**. That tells me how finely the simulation tracks the state. Measurements on the fabricated devices showed **65 distinguishable levels**.

The [DATE paper](https://doi.org/10.23919/DATE48585.2020.9116354) follows the model from schematic simulation through layout and parasitic extraction.

## Training a <span class="technical-term">4-bit DAC</span> instead of matching it

In an earlier study based on [DIDACTIC](https://doi.org/10.1109/JETCAS.2017.2780251), I used a VTEAM model fitted to an HfO<sub>x</sub> memristor. The 2T1R access circuit was difficult to carry over to Y-Flash. The available switches couldn’t tolerate the erase voltage, so I moved the high-voltage pulse drivers outside the array.

<figure class="source-figure">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-dac.png' | relative_url }}" alt="Y-Flash based 4-bit DAC architecture with four Y-Flash cells feeding a transimpedance amplifier and an external software training loop." width="1299" height="1119" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>My 4-bit DAC schematic.</strong> Each high bit applies 1.8V to one cell. The enabled currents add at the virtual ground of the transimpedance amplifier.</figcaption>
</figure>

To get equal steps, I need branch currents in the ratio **1:2:4:8**. Consider the transition from `0111` to `1000`. Three branches carrying seven units of current turn off. The fourth has to turn on with eight units to give me a one-unit step.

My training loop compared the output at each code with its target and applied program or erase pulses. Since current varies exponentially with threshold, doubling the current each time calls for nearly equal spacings in <var>V</var><sub>th</sub>.

<figure class="source-figure source-figure--wide">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-threshold-training.png' | relative_url }}" alt="Training plot showing four Y-Flash threshold voltages converging over roughly 300 samples." width="1295" height="906" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>Thresholds during training.</strong> The four simulated cells start at the same threshold and settle between 1.11V and 1.41V in about 300 samples.</figcaption>
</figure>

<figure class="source-figure source-figure--wide source-figure--margin-caption">
  <div class="source-figure__frame">
    <img src="{{ '/assets/projects/y-flash/y-flash-dac-output.png' | relative_url }}" alt="DAC output plot comparing the initial irregular DAC response against the final trained staircase response." width="1956" height="1030" loading="lazy" decoding="async">
  </div>
  <figcaption><strong>My simulated DAC response, before and after training.</strong> The last 16 codes trace a nearly uniform 4-bit staircase. The plot shows the magnitude of the output voltage.</figcaption>
</figure>

With ideal peripheral circuits, my preliminary SPICE simulations gave **0.25LSB DNL** and **0.26LSB INL**. The amplifier offset is still an open question.

### What happens at zero code?

Suppose the readout amplifies a ±2mV input offset by 45. That shifts the output by up to 90mV at `0000`. No amount of retraining the four branches changes that voltage. All four are off.

I proposed two extra trim cells with opposite polarities. At zero code, program the cell that cancels the offset. Leave it on while training the four bit currents and during conversion. The simulations above exclude those cells. I haven’t verified the trim scheme in silicon.

## Published work

- Loai Danial, Vasu Gupta, Evgeny Pikhay, Yakov Roizin, and Shahar Kvatinsky, ["Modeling a Floating-Gate Memristive Device for Computer Aided Design of Neuromorphic Computing,"](https://doi.org/10.23919/DATE48585.2020.9116354) 2020 Design, Automation & Test in Europe Conference & Exhibition (DATE), pp. 472–477, 2020.
- Loai Danial, Evgeny Pikhay, Eric Herbelin, Nicolas Wainstein, Vasu Gupta, Nimrod Wald, Yakov Roizin, Ramez Daniel, and Shahar Kvatinsky, ["Two-terminal floating-gate transistors with a low-power memristive operation mode for analogue neuromorphic computing,"](https://doi.org/10.1038/s41928-019-0331-1) Nature Electronics, vol. 2, no. 12, pp. 596–605, 2019.
- Vasu Gupta, Loai Danial, and Shahar Kvatinsky, ["Verilog-A model – Y-flash memristive device,"](https://asic2.group/wp-content/uploads/2021/02/Y-flash-manual-1.pdf) technical manual, ASIC² research group, Technion–Israel Institute of Technology, undated, 6 pp.

## Further reading

- Loai Danial, Nicolás Wainstein, Shraga Kraus, and Shahar Kvatinsky, ["DIDACTIC: A Data-Intelligent Digital-to-Analog Converter with a Trainable Integrated Circuit using Memristors,"](https://doi.org/10.1109/JETCAS.2017.2780251) IEEE Journal on Emerging and Selected Topics in Circuits and Systems, vol. 8, no. 1, pp. 146–158, March 2018. The trainable-DAC approach behind my follow-on study.
