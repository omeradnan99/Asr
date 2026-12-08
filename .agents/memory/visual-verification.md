---
name: Verifying Asr visuals with screenshots
description: Quirks of screenshotting the Asr app (animations, UTC clock, quiz gate) and user design expectations
---
- Screenshots are captured under one second after load, in the middle of the entrance animations (ring draw-in, count-up, staggered lists), so they look half-drawn.
  **How to apply:** to check the final state, temporarily append a CSS rule that zeroes animation duration and delay and make `useCountUp` start at its target; remove both before finishing.
- The preview browser runs on UTC, so the background sky is whatever UTC hour it is (usually night). Daytime and sunset tints cannot be screenshotted; check their text contrast by calculating the blended colours.
- The Plan tab shows the guided quiz while the example day is active, so the ribbon timeline cannot be screenshotted without interaction.
- The user expects "eye catching and exceptional design" but within a strict brief: always dark, offline, no new fonts or dependencies, only the 12 activity names.
  **Why:** stated by the user during the Living Sky redesign.
