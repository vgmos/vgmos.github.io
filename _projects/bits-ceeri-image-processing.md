---
title: FPGA and GPGPU Image Processing
institution: BITS Pilani / CSIR-CEERI
period: 2017
role: Practice School-I researcher
date: 2017-07-12
summary: I copied an entire mask back from the GPU to find two numbers, the x and y coordinates of a red object.
description: Streaming Sobel filters on a Zynq ZC702 FPGA and tracking a red object with OpenCV and CUDA on a Jetson TX1 at CSIR-CEERI.
---

During my first Practice School term at BITS Pilani, I worked on two video applications at CSIR-CEERI. On the FPGA, I could process a pixel as soon as its neighbors arrived. In the tracker, I had to move an entire mask between the CPU and GPU twice per frame.

## Two hardware paths

On a **Zynq ZC702 FPGA**, I used Vivado HLS 2014.4 to turn C++ into hardware for video pass-through, binarization and Sobel edge detection. A Sobel filter needs a 3×3 window. As each pixel arrives, line buffers supply the pixels from the previous two rows. The filter can move on to the next window without waiting for a full frame.

On the **Jetson TX1**, I used OpenCV and CUDA to track the object in real time. The CPU converted the frame to HSV and selected the red pixels. The GPU eroded and dilated the mask, then ran Canny edge detection. Back on the CPU, I calculated the centroid and drew the trajectory.

## Timing a frame {#the-system-lesson}

For the tracker, I’d start the timer when a frame arrives and stop it when the trajectory is drawn. That includes both copies, the wait for the GPU and the work on either side. It also suggests the next experiment. If I calculate the centroid on the GPU, can I send back just two coordinates?

## Further reading

- Kari Pulli, Anatoly Baksheev, Kirill Kornyakov, and Victor Eruhimov, ["Real-Time Computer Vision with OpenCV,"](https://doi.org/10.1145/2184319.2184337) Communications of the ACM, vol. 55, no. 6, pp. 61–69, June 2012.
- Xilinx, ["Vivado Design Suite User Guide: High-Level Synthesis,"](https://docs.amd.com/v/u/2014.3-English/ug902-vivado-high-level-synthesis) UG902, v2014.3, September 30, 2014.
