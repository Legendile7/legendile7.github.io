---
title: Video Relighting with Latent Bridge Matching
description: We used single-step relighting and optical flow to put a subject on a new background and match the lighting across frames.
date: 2026-07-08
category: Machine Learning
tags:
  - Computer Vision
  - Deep Learning
lead: How many frames can we skip before the relighting starts to break down?
cover: ../../assets/lbm-relighting.webp
coverAlt: Video relighting demo from our Deep Learning final project
video:
  src: /video/lbm-relighting.mp4
  captions: /video/lbm-relighting.vtt
  still: ../../assets/lbm-stats.webp
  stillAlt: Stacked render times for every frame and for 2× through 5× frame skipping. LBM time falls as optical flow time increases.
---

This spring, Ricky Correia, Thai Hinh Nguyen, and I built a video relighting pipeline for our Deep Learning final project with Professor Geng Yuan. We based it on <a href="https://openaccess.thecvf.com/content/ICCV2025/papers/Chadebec_LBM_Latent_Bridge_Matching_for_Fast_Image-to-Image_Translation_ICCV_2025_paper.pdf" target="_blank" rel="noopener">the Latent Bridge Matching paper by Clément Chadebec and the team at Jasper</a>. LBM learns a path between images in latent space, so it can relight an image in a single step.

We extracted the frames with OpenCV, segmented the subject, and used that mask to place them on a new background. Then we ran LBM to match the lighting and stitched the frames back into a video.

## Where frame skipping helped

Even a single inference per frame adds up at 30 fps. We tried relighting just the keyframes. For each frame in between, we estimated pixel motion with optical flow and warped the neighboring keyframes toward it from both directions.

Processing every frame took 350 seconds. At a 5× skip we got that down to 237 seconds, but the warping introduced heavy visual artifacts. A 2× skip was our sweet spot. The render took 279 seconds and the intermediate frames still looked right.

<a href="https://www.linkedin.com/posts/divesh2027_computervision-deeplearning-artificialintelligence-activity-7480599114653614080-JPyM" target="_blank" rel="noopener">Original LinkedIn post</a>
