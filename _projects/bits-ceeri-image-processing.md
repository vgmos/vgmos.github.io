---
title: FPGA and GPGPU Image Processing
institution: BITS Pilani / CSIR-CEERI
period: 2017
role: Practice School-I researcher
kind: project
featured: false
topics:
  - image processing
  - FPGA
  - GPGPU
  - high-level synthesis
status: Practice School-I project
date: 2017-07-12
summary: Moving image processing to an FPGA or GPU helps only as much as data movement and the CPU stages allow.
description: Image-processing kernels at CSIR-CEERI using Vivado HLS on a Zynq ZC702 FPGA and CUDA/OpenCV on an NVIDIA Jetson TX1, examining streaming hardware vs. host–device transfer costs.
---

Moving an image filter from a CPU to an FPGA or GPU seems to guarantee a speedup. Tracing pixels through the whole system shows otherwise. Arithmetic throughput is rarely the only bottleneck: moving frames across memory interfaces and waiting on unaccelerated CPU stages can cancel the time saved in a fast hardware kernel.

In summer 2017, during BITS Pilani's Practice School-I term at CSIR-CEERI, I compared two acceleration flows side by side: high-level synthesis (Xilinx Vivado HLS 2014.4) compiling C++ image operators into RTL blocks on a Zynq ZC702 FPGA, and CUDA with OpenCV's GPU modules on an NVIDIA Jetson TX1.

## Two hardware paths

On the **FPGA** side (Vivado HLS 2014.4 on the Zynq ZC702), I built and evaluated streaming video kernels including pass-through video, binarization, and Sobel edge filtering. An FPGA works best on operators that stream pixels in raster order. For a 3×3 neighborhood such as Sobel, on-chip line buffers hold only a few active rows, so pixels flow continuously without sending intermediate frames to external DRAM and back.

On the **GPU** side (Jetson TX1), the main result was a real-time red-object tracker partitioned across CPU and GPU:

1. Convert each incoming frame to HSV and apply hue thresholding on the **CPU**.
2. Upload the binary mask to the **GPU** for morphological erosion, dilation, and Canny edge detection.
3. Download the filtered mask back to the **CPU** for centroid calculation and trajectory overlay.

## The system lesson

Timing an isolated GPU kernel measures peak arithmetic rate, not frame-to-frame latency. In the red-object tracker, color-space conversion, thresholding, centroid extraction, explicit host–device buffer copies, and stream synchronization all stayed on the critical path alongside the CUDA kernels. For either target, the real system speedup comes from keeping pixels resident across consecutive pipeline stages. Accelerating one operator between round-trip memory transfers is not enough.

## Further reading

- Kari Pulli, Anatoly Baksheev, Kirill Kornyakov, and Victor Eruhimov, ["Real-Time Computer Vision with OpenCV,"](https://doi.org/10.1145/2184319.2184337) Communications of the ACM, vol. 55, no. 6, pp. 61–69, June 2012.
- Xilinx, ["Vivado Design Suite User Guide: High-Level Synthesis,"](https://docs.amd.com/v/u/2014.3-English/ug902-vivado-high-level-synthesis) UG902, v2014.3, September 30, 2014.
