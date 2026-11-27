@AGENTS.md

# BijliBachat AI — project rules

Mobile-first, Urdu-first (English toggle) web app that stops Pakistani "protected"
electricity households (≤ 200 units/month) from crossing 200 units this month.

## CORE PRINCIPLE (never break this)
AI only **reads** (OCR of a bill photo / meter photo) and **writes** (Urdu/English wording).
ALL money math is done by the deterministic, unit-tested tariff engine in `src/engine/`.
The LLM never calculates or invents a number. Every number shown to the user comes from
the engine or from the user's own confirmed input. `numberGuard.ts` enforces this on
every AI-written explanation.

## HARD CONSTRAINTS
- Ship a working vertical slice first, polish second. After each phase run
  `npm run typecheck && npm run lint && npm test`, then commit. Never leave main broken.
- localStorage is the source of truth (zustand persist); the app must work fully without
  signing in. Optional cloud backup (user decision, Nov 2026): Google sign-in (Firebase Auth)
  + one Firestore doc `users/{uid}` (`src/lib/cloud.ts`, pure logic in `src/lib/cloudData.ts`,
  rules in `firestore.rules`). Only bill numbers, tracker, appliances, history are synced.
  Firebase loads lazily, so the sample path stays network-free.
- Minimal dependencies. Every library added must be listed in README.md under
  "Disclosure: APIs, libraries and AI tools".
- Never invent tariff values. Only the values from the spec live in
  `src/engine/tariff.config.json`, each with `verified: false` until confirmed on a real bill.
- Never store/display/send customer name, address, CNIC or reference number.
- Photos are used only to read numbers, never stored or logged, discarded after the read.
- Ambiguity: pick the simplest reasonable option, record it in README.md "Assumptions",
  keep going. Only stop to ask for destructive decisions.
- Gemini is server-side only (route handlers), JSON mode + response schema, zod-validated.
- Western digits everywhere. Logical Tailwind props (ms/me/ps/pe/text-start) for RTL.
- "Try a sample" path must work with zero network calls.
- Not in scope: WhatsApp, payments, IoT, solar, native app, CO2, optimizer.

## Build order
1. Scaffold, Tailwind, fonts, i18n + RTL. Landing renders ur/en at 390 px.
2. Tariff engine + config + tests (boundaries incl. 200/201).
3. Samples, manual entry, Confirm, Bill screen (breakdown, match, verdict, gauge, cliff).
   Pause to ask the user for real-bill fixture values.
4. Tracker: manual readings, projection range, daily budget, crossing date, list, tests.
5. /api/extract + /api/read-meter (Gemini, zod, compression, sanity, fallbacks, rate limit).
6. /api/explain: templates, numberGuard, cache, read-aloud.
7. Appliances, calibration, what-if sliders, plan.
8. Polish, mobile pass, PWA manifest, empty/error states, history if time.
9. README.md (problem, architecture, principle, sources, unverified list, limitations,
   setup, tests, Assumptions, Disclosure).

## Next.js 16 notes (differs from older versions)
- Error boundaries receive `{ error, retry }` (not `reset`). `error.error` is `unknown`.
- `next lint` removed — lint runs via `eslint` directly. Turbopack is the default.
- Request APIs (`params`, `searchParams`, `headers()`) are async.
- `cacheComponents` is OFF on purpose (client-only app reads today's date).
- If `next dev` pages reload in a loop or SSR shows raw i18n keys, the Turbopack
  dev cache is stale: stop the server, delete `.next/`, restart.
- On Windows, Vitest sometimes fails every file with "failed to find the current suite" when
  run from Git Bash. Run `npm test` from PowerShell or cmd instead (passes there).

## Commands
- `npm run dev` · `npm run build` · `npm run typecheck` · `npm run lint` · `npm test`
