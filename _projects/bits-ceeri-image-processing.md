---
title: Video Processing on a GPU and an FPGA
institution: BITS Pilani / CSIR-CEERI
period: 2017
role: Video tracking in OpenCV and CUDA, Sobel filter in Vivado HLS
date: 2017-07-12
summary: To plot a red object’s path, I needed two coordinates per frame. I downloaded an entire edge map from the GPU.
description: Timing mask cleanup and Canny edge detection on a Jetson TX1, with an interactive illustration of a streaming Sobel filter on a Zynq FPGA.
stylesheets:
  - /css/figures/video-processing.css
---

## Tracking a red object {#two-hardware-paths}

On a Jetson TX1, I used OpenCV to mark the red pixels in each frame. The GPU removed specks, filled holes in the mask and ran the Canny edge detector. The CPU calculated the centroid of the resulting outline.

<figure class="stage-times" id="the-system-lesson">
  <dl>
    <dt>Mask cleanup</dt>
    <dd><span>CPU</span> <i style="--time: 36.2" aria-hidden="true"></i>36.2ms</dd>
    <dd><span>GPU</span> <i style="--time: 8.1" aria-hidden="true"></i>8.1ms</dd>
    <dt>Canny edge detection</dt>
    <dd><span>CPU</span> <i style="--time: 9" aria-hidden="true"></i>9ms</dd>
    <dd><span>GPU</span> <i style="--time: 10" aria-hidden="true"></i>10ms</dd>
  </dl>
  <figcaption>Average processing time on the Jetson TX1. The GPU was faster at cleaning up the mask and slightly slower at edge detection.</figcaption>
</figure>

I excluded the mask upload and edge map download from the GPU timings. To include both transfers, I’d time each frame from capture to plotted point. Then I’d repeat the test with the GPU returning only the centroid.

## Detecting edges on the FPGA {#streaming-sobel-filter}

On the Zynq ZC702, I implemented a streaming Sobel filter. It computes each output pixel from a 3 × 3 window of input pixels.

{% include sobel-scan.html %}

Two line buffers hold the preceding rows, so the filter can start detecting edges as the third row arrives.

### Further reading

[Real-Time Computer Vision with OpenCV](https://doi.org/10.1145/2184319.2184337) · [Vivado High-Level Synthesis](https://docs.amd.com/v/u/2014.3-English/ug902-vivado-high-level-synthesis)
