---
layout: post
title: Interactive Figure Demo
description: A draft demonstrating per-post scripts, math, code highlighting, and an interactive RC step-response figure.
tags:
  - technical
  - craft
scripts:
  - /js/figures/rc-step.js
---

This draft exists as a working pattern for future technical essays with small interactive figures.

<figure id="fig-rc-step" class="fig-interactive">
  <div class="fig-interactive__plot"></div>
  <figcaption class="quiet-note">Interactive figure loading.</figcaption>
</figure>

With the capacitor initially discharged, a step to <var>V</var><sub>f</sub> gives

<div class="project-equation" role="region" aria-label="RC step response" tabindex="0">
  <math display="block">
    <msub><mi mathvariant="normal">v</mi><mi mathvariant="normal">C</mi></msub><mo>(</mo><mi mathvariant="normal">t</mi><mo>)</mo><mo>=</mo>
    <msub><mi mathvariant="normal">V</mi><mi mathvariant="normal">f</mi></msub>
    <mo>(</mo><mn>1</mn><mo>−</mo>
    <msup><mi mathvariant="normal">e</mi><mrow><mo>−</mo><mi mathvariant="normal">t</mi><mo>/</mo><mo>(</mo><mi mathvariant="normal">R</mi><mi mathvariant="normal">C</mi><mo>)</mo></mrow></msup><mo>)</mo>
  </math>
</div>

The same idea can be sketched as a behavioral block:

```verilog
module rc_step(
  input real vin,
  output real vout
);
  parameter real tau = 1.0e-3;

  analog begin
    vout <+ transition(vin, 0.0, tau);
  end
endmodule
```

And the numerical shape is easy to reproduce:

```python
import math

def vc(t, r, c, vf=1.0):
    tau = r * c
    return vf * (1 - math.exp(-t / tau))
```
