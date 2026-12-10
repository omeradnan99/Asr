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
- `artifacts/asr/src/styles.css` — design tokens (text, type and spacing scales, glass, sky) and all screen styles
- `artifacts/asr/public/sw.js` — app-shell caching, `public/fonts/` — Instrument Serif (SIL OFL, licence included)

## Design: "The sky keeps the time"

- One 24-hour sky palette (night indigo, first light before Fajr, pale day haze, amber at Maghrib, back to night) is the colour system for everything. `skyColorAt(minute, anchors)` in `src/sky.ts` is the single source; the dial, the Plan ribbon and the Make more room bars all ask it for colours. Do not hard-code per-category colours.
- The palette turns at the five prayer times ("anchors"): calculated times when a location is set, otherwise the prayer times in the schedule, otherwise fixed clock hours.
- Commitments are painted in the colour of their hours; free time is always warm white light; overlaps are hatched.
- Plan timeline rows follow a one-line convention ("The sky speaks, the words whisper"): compact start time in the left margin (AM/PM only at day start and noon), activity name (none for gaps), right-aligned serif short duration (omitted for prayers), dashed strip edge for flexible items, and tap-to-expand in place for full range/duration and Edit.
- The background (`Atmosphere.tsx`) is static layers (stars, moon glow, horizon light, dunes, grain). `App.tsx` re-tints it through the `--sky-*` CSS variables from `skyBackgroundVars`. It always stays dark; the sky colour is only an undertone, so text contrast holds at every hour. There is no light theme.
- Text uses only `--text`, `--text-2`, `--text-3` and `--sand-glow`; sizes and gaps come from the `--fs-*` and `--s-*` scales.
- All motion is CSS (plus `useCountUp` for numerals) and is switched off under `prefers-reduced-motion`.

## Architecture decisions

- The day is a recurring 1,440-minute model; overnight commitments are split at midnight and overlaps are unioned so nothing is double counted.
- Flexible commitments carry an earliest start and latest finish; the optimizer never leaves that range, never changes durations and never lowers total sleep. If planned sleep is under target it declines to optimize.

## Gotchas

- Chart text inside SVGs is sized in chart units; narrow screens enlarge it in the mobile media query in `styles.css`.
- Do not add Arabic script, ornament, trackers or runtime network calls; the design brief forbids them.
- Rebuild before testing offline behaviour; the service worker precaches hashed assets from the built `index.html`.
