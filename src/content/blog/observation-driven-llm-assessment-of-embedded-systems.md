---
title: Observation-Driven LLM Assessment of Embedded Systems
description: We studied whether live hardware feedback helps an LLM assess an ESP32.
date: 2026-12-02
category: Security
tags:
  - Embedded Systems
  - LLMs
  - Security Research
draft: false
lead: Does better hardware feedback help an LLM assess an embedded device?
cover: ../../assets/esc-observation-hardware.webp
coverAlt: The study’s webcam, logic analyzer, and USB Wi-Fi adapter on a workbench.
paperPdf: /papers/observation-driven-llm-assessment-of-embedded-systems.pdf
paperPreview: /papers/observation-driven-llm-assessment-of-embedded-systems-preview.webp
---

My team and I looked at that question on an ESP32 smart-home gateway for the CSAW Embedded Security Challenge. We started with the physical board. We added a camera to read the device’s display and a logic analyzer to capture I2C traffic. That gave the model live feedback from the device during its assessment.

## What we measured

Before the finals, our team solved six challenges on physical hardware and one in emulation. We presented that work at the CSAW Embedded Security Challenge finals.

In a separate experiment, we tested four configurations across 24 runs on two challenges. We varied the extra observation channels and evidence logging independently, while keeping the model and its basic tools the same.

With live display and I2C feedback enabled, the model solved 10 of 12 runs. It solved 6 of 12 with those channels disabled. The observed difference wasn’t statistically significant (Fisher’s exact test, *p* = 0.097). With two challenges in the comparison, the result leaves open whether better hardware feedback improves solve rates more broadly.

## Credits

I worked on this with Garrett Moore, Agni Athreya, and Ella Tse. Our faculty advisor was Zion Basque at the University of Georgia.
