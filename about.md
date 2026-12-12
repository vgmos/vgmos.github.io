---
layout: default
title: About
permalink: /about/
description: About Vasu Gupta, an analog IC designer working on power conversion, data converters, and device modeling.
---

<article class="post">
  <header class="post-header">
    <h1 class="post-title">About</h1>
  </header>
  <div class="post-content">
    <p>I’m Vasu Gupta. I design low-noise buck converters at Analog Devices to power RF circuits, OLED displays and automotive electronics.</p>
    <p>The quickest way I know to understand a circuit is to follow the current.</p>
    <p>Take the <a href="{{ '/projects/analog-devices-lt83402/' | relative_url }}">LT83402</a>, my first chip release. Say it’s supplying 3.3V at 2.5A from a 12V rail. When the high-side switch turns on, the inductor current barely changes. So why does the current drawn from the input capacitors <a href="{{ '/projects/analog-devices-lt83402/#switch-rising-edges' | relative_url }}">jump by about 2.2A</a> in a few nanoseconds?</p>
    <p>You can follow the current through both switches in the <a href="{{ '/tools/buck-converter/?preset=lt83402' | relative_url }}">Buck Converter Tool</a> and <a href="{{ '/projects/analog-devices-lt83402/#pcb-input-loops' | relative_url }}">trace its path on the board</a>.</p>
    <p id="contact"><a href="mailto:{{ site.email }}">{{ site.email }}</a></p>
  </div>
</article>
