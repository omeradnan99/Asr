---
name: Verifying Asr visuals with screenshots
description: Preview clock and user design expectations for Asr
---
- The preview browser runs on UTC, so the initial gradient may differ from the user's current hour.
  **Why:** the app uses local browser time, not the chosen city, for the background.
  **How to apply:** to inspect specific hours, a temporary local test entry can set the browser clock before importing the real app entry. Never ship time overrides.
- The user expects "eye catching and exceptional design" with offline behavior and no new fonts or dependencies. The later daily-gradient request supersedes the original always-dark brief; see `reference-theme.md`.
  **Why:** stated by the user during the Living Sky redesign.
- For Asr's UI, the user wants a "more premium luxury feel" while "keeping everything simple as before."
  **Why:** the user felt the existing controls looked like a common tracker app and requested icons instead of line-shaped tabs.
  **How to apply:** refine control styling without adding features; distinguish decorative progress lines from the sky timeline and prayer markers that communicate time.
