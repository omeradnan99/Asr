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
- `artifacts/asr/src/screens/` — Today, Plan, Perspective, Refine, Privacy
- `artifacts/asr/src/components/Radial.tsx` — the signature 24-hour radial diagram
- `artifacts/asr/src/styles.css` — atmosphere and design tokens. To use a photograph instead of the CSS atmosphere, set `--atmosphere-image`.
- `artifacts/asr/public/sw.js` — app-shell caching, `public/fonts/` — Instrument Serif (SIL OFL, licence included)

## Architecture decisions

- The day is a recurring 1,440-minute model; overnight commitments are split at midnight and overlaps are unioned so nothing is double counted.
- Flexible commitments carry an earliest start and latest finish; the optimizer never leaves that range, never changes durations and never lowers total sleep. If planned sleep is under target it declines to optimize.
- Perspective reflections use the public-domain Pickthall translation (1930), bundled locally in `src/reflections.ts`.

## Gotchas

- Do not add Arabic script, ornament, trackers or runtime network calls; the design brief forbids them.
- Rebuild before testing offline behaviour; the service worker precaches hashed assets from the built `index.html`.
