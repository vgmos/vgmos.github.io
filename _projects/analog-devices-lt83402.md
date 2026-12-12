---
title: "LT83402: 42V Low-Noise Buck Regulator"
display_title: 'LT83402: 42V <span class="title-compound">Low-Noise</span> Buck Regulator'
institution: Analog Devices
period: "2025"
role: Chip lead
date: 2026-09-04
last_modified_at: 2026-12-11
description: "A note on the LT83402, my first chip release at Analog Devices, and the people who helped me get there."
design_notes: lt83402-design-notes.md
# Figure 4, integrated from 10Hz to 100kHz. Shared by the plot and comparison.
noise_rms:
  0A: 3.31µV
  1A: 3.32µV
  2.5A: 2.80µV
image: /assets/projects/lt83402/lt83402-package.png
stylesheets:
  - /css/figures/lt83402-package.css
  - /css/figures/lt83402-pcb-stack.css
board_figure:
  src: /assets/projects/lt83402/lt83402-board-poster.webp
  alt: Angled view of the LT83402 evaluation board with its power inductor and silver test terminals.
  caption: EVAL-LT83402-AZ evaluation board
  url: https://www.analog.com/en/resources/evaluation-hardware-and-software/evaluation-boards-kits/eval-lt83401-az-eval-lt83402-az.html
---

The little [3mm × 2mm part](#package) in the middle of this board took us two years to make.

It’s the LT83402, my [first chip release](https://www.linkedin.com/posts/vgmos_analogdevices-powerelectronics-lownoise-activity-7391518741676638208-qXI3) at Analog Devices. I’m proud to have led the design from the first schematic through layout and silicon debug.

I’m especially grateful to Daniel Cheng and Ya-Ting Wang for mentoring me. To everyone in Apps, Validation, Test and Qual, thank you for seeing this through with me.

We extended our low-noise Silent Switcher&nbsp;3 family from 18V to 42V. The LT83402 can run straight off a 24V rail.

Can your ADC run straight off the LT83402? If you use an LDO to keep the supply quiet, [I’d love to know](mailto:{{ site.email }}) whether you can get the [same dynamic range](#before-dropping-the-ldo) without it.

Vasu
