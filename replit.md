# Asr

Asr ("Make time for what matters.") is a static, offline-capable, mobile-first web app that shows Muslims the potential personal time in their day during Ramadan and lets them rearrange flexible commitments to create longer windows. Built for the LaunchGood BuildGood hackathon.

## Run & Operate

- `pnpm --filter @workspace/asr run dev` — dev server (artifact `artifacts/asr`, previewPath `/`)
- `pnpm --filter @workspace/asr run test` — scheduling engine, optimizer and persistence tests (node:test via tsx)
- `pnpm --filter @workspace/asr run build` — static build to `artifacts/asr/dist`
- `node artifacts/asr/scripts/make-icons.mjs` — regenerate the app icons (no dependencies)

## Stack

React 19 + TypeScript + Vite, hand-written CSS, native SVG charts, localStorage, hand-written service worker. No backend, no accounts, no analytics, no runtime network requests.

## Where things live

- `artifacts/asr/src/engine/` — pure functions: `time.ts` (intervals, formatting), `schedule.ts` (timeline, windows, conflicts), `optimizer.ts` (bounded 15-minute coordinate search), `defaults.ts` (editable example schedule)
- `artifacts/asr/src/store.ts` — localStorage load/save/reset with sanitising
- `artifacts/asr/src/screens/` — Today, Plan, Refine
- `artifacts/asr/src/sky.ts` — the sky colour system (see below)
- `artifacts/asr/src/components/Radial.tsx` — the signature 24-hour dial; `Atmosphere.tsx` — the background sky
- `artifacts/asr/src/styles.css` — shared tokens, shell and forms; `setup.css` and `day.css` cover the questionnaire and daily views
- `artifacts/asr/public/sw.js` — app-shell caching, `public/fonts/` — Instrument Serif (SIL OFL, licence included)

## Design: Calm Precision & Daily Gradient

- **App shell & background:** `dayThemeVars(minute)` in `src/sky.ts` drives a full-screen vertical gradient (`Atmosphere.tsx`) that shifts smoothly from warm vanilla white in the morning through light stone, soft taupe, and evening slate to soft charcoal overnight, with continuous interpolation across midnight. Foregrounds, panels, sheets, inputs, native controls, and chart chrome switch cleanly between light and dark polarities (`data-polarity="light" | "dark"`) and enforce at least 4.5:1 WCAG contrast for each local minute.
- **Typography & surfaces:** Clean sans-serif hierarchy (`--sans`) with tight-tracked bold headings and numerals, tracked uppercase section eyebrows, matte outlined panels with hairline row dividers, and high-contrast matte buttons.
- **Time visualizations:** One prayer-anchored 24-hour palette (`skyColorAt(minute, anchors)` in `src/sky.ts`) colors commitments on the 24-hour dial, the Plan ribbon, the Make more room bars, and Today's open-window dots. Do not hard-code per-category colors.
- The prayer-anchored palette turns at the five prayer times ("anchors"): calculated times when a location is set, otherwise the prayer times in the schedule, otherwise fixed clock hours.
- Plan timeline rows follow a one-line convention: compact start time in the left margin (AM/PM only at day start and noon), activity name (none for gaps), right-aligned short duration (omitted for zero-minute prayers), dashed strip edge for flexible items, and tap-to-expand in place for full range/duration and Edit.
- The dial and totals render immediately. Interaction motion is CSS and is switched off under `prefers-reduced-motion`.

## Architecture decisions

- The day is a recurring 1,440-minute model; overnight commitments are split at midnight and overlaps are unioned so nothing is double counted.
- Flexible commitments carry an earliest start and latest finish; the optimizer never leaves that range, never changes durations and never lowers total sleep. If planned sleep is under target it declines to optimize.

## Gotchas

- Chart text inside SVGs is sized in chart units; narrow screens enlarge it in the mobile media query in `day.css`.
- Do not add Arabic script, ornament, trackers or runtime network calls; the design brief forbids them.
- Rebuild before testing offline behaviour; the service worker precaches hashed assets from the built `index.html`.
