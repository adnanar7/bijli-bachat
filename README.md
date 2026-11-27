# BijliBachat AI — بجلی بچت

**Stop crossing 200 units before the bill arrives.**
A responsive, Urdu-first (English toggle) web app (phone, tablet and desktop) for Pakistani households on the
*protected* electricity category.

## The problem

Households using up to 200 units a month get "protected" electricity rates. Going over
200 units, even by 1 unit, can remove that status. Per widely reported rules, it can also
lock the household into much higher non-protected rates for six months. Existing tools
explain last month's bill after the damage is done. BijliBachat helps people **stay under
200 during the month** and explains everything in simple Urdu.

## What it does

| Screen | What the user gets |
|---|---|
| **Home (dashboard)** | Value prop and three entry points (scan, sample, manual). Plain-language "How the app works" in 4 steps, "Why 200 units matter" with a live engine example (200 vs 201 units), 12 feature cards, a meter-reading reminder section, FAQ, and a status card for returning users |
| **Scan** | Bill photo (camera or gallery), compressed on the device, read by Gemini. "Enter manually instead" is always visible |
| **Confirm** | Every extracted field can be edited. Low-confidence fields are highlighted; code-based sanity checks appear in a banner. The past-months table printed on the bill is read too, and "protected?" is pre-filled from its last 6 months (user can change it) |
| **Bill** | Gauge from 0 to 250 with 180 and 200 markers; verdict badge (color + icon + text); cliff cost for this month and for 6 months; per-line breakdown checked against the printed bill; plain-language explanation with read-aloud; protected streak or "protected again in N months" countdown from the printed months |
| **Tracker** | Mid-month meter reading, typed or from a photo. Shows units left, a daily budget to stay under 195, the projected range, the likely crossing date, and the projected bill |
| **Plan** | Appliance estimates calibrated to the bill, live what-if sliders, a "who uses the most" bar chart, and a ranked plan ("Run the motor 30 minutes less per day: about 6.8 units, Rs 264 saved") |
| **History / About** | Last-12-months bar chart from the latest bill (over 200 in red), units-per-bill chart of saved bills against the 200 line; privacy, limits, and the unverified rate table |

## Design and layout

- **Palette:** electric blue `#1E45FB` (primary, sidebar, buttons) and lime `#CDF22B` (highlights, hero, active nav).
  Contrast: blue on white 6.3:1, blue on lime 4.9:1, ink on lime ~15:1. Lime is never used as text on white.
  Status colors (green / amber / red / purple) are reserved for verdicts and always paired with an icon and text.
- **Type:** Archivo Black for English headlines (poster style), Noto Nastaliq Urdu for Urdu, Inter for body text and all numerals.
- **Responsive:** phones get a top header and a 4-item bottom nav (Home, Bill, Tracker, Plan).
  On desktop (≥ 1024 px) a blue sidebar holds navigation, the language switch and the privacy note, and the
  Bill, Tracker and Plan screens use two columns. The sidebar sits on the start edge, so it moves to the right in Urdu.
- **Accessibility:** 48 px touch targets, visible focus, labels on every input, reduced-motion respected,
  and reflow with no horizontal overflow at 200 % text size (checked on every main screen).

## The core principle

> **AI only reads and writes. The engine does all the math.**

- **Reads:** OCR of a bill photo or meter photo, returned as JSON and validated with zod.
  The user must press Confirm before any value is used.
- **Writes:** Urdu or English wording of an explanation.
- **Never:** calculates or invents a number. Every Rs and unit figure comes from the
  deterministic TypeScript engine in `src/engine/`, or from the user's own confirmed input.
- **Enforced:** `numberGuard.ts` extracts every number in the AI's wording (Urdu
  and Arabic-Indic digits included) and rejects the text if any number is outside the
  allowed set. It also rejects spelled-out numbers such as "two hundred" or "ہزار". On
  rejection, timeout or error, the deterministic template is shown instead. The guard runs
  on both the server and the client.

## Architecture

```
 Phone (browser, localStorage only)                 Server (Next.js route handlers)
 ┌──────────────────────────────────────┐          ┌────────────────────────────────┐
 │ Scan / Meter photo                   │  image   │ /api/extract   /api/read-meter │
 │  canvas compress ≤1600px, JPEG 0.8  ─┼─────────▶│  4 MB cap · type check         │
 │                                      │          │  per-IP rate limit · timeout   │
 │ Confirm screen  ◀── JSON + confidence┼──────────│  Gemini JSON mode + schema     │
 │  (user edits + presses Confirm)      │          │  zod validate, retry once      │
 │                                      │          │  typed errors · no image kept  │
 │ ┌──────────────────────────────────┐ │          ├────────────────────────────────┤
 │ │ src/engine (pure, unit-tested)   │ │ numbers  │ /api/explain                   │
 │ │  tariff · projection · appliances│─┼─────────▶│  input = engine output only    │
 │ │  sanity · numberGuard · dates    │ │          │  Gemini wording (8 s timeout)  │
 │ └──────────────────────────────────┘ │◀─────────┼─ numberGuard ✓ or template     │
 │ zustand + persist (localStorage)     │  text    └────────────────────────────────┘
 └──────────────────────────────────────┘
   "Try a sample" path: engine-generated bills, zero network calls.
```

```
src/
  app/            pages: / scan confirm manual sample bill tracker plan history about
  app/api/        extract · read-meter · explain (server-only Gemini)
  engine/         tariff.config.json · tariff · projection · appliances · sanity · numberGuard · dates
  engine/__tests__/  tariff · projection · appliances · sanity · numberGuard · samples · realBills (skipped until filled)
  lib/            gemini · schemas (zod) · aiSchemas · image · store · format · rateLimit · *Model glue
  data/           samples (4 illustrative bills) · appliances (presets)
  i18n/           ur.ts · en.ts · useT() · language store
  components/     Gauge · Verdict · BillForm · tracker/* · ui …
```

## Tariff sources and the unverified list

All values live in [`src/engine/tariff.config.json`](src/engine/tariff.config.json). They come
from the project brief, which uses widely reported figures. A value is `verified: true` only
after it matched a real printed bill (two IESCO bills, bill month Oct 2026, 1 kW load: one
protected at 120 units, one non-protected at 254 units). The About screen shows the same table.

| Item | Value used | Status |
|---|---|---|
| Effective from | 2025-07-01 | unverified (date assumed) |
| Protected energy | 1–100 @ Rs 10.54 · 101–200 @ Rs 13.01 | **verified** (120 units: 1,314.20) |
| Non-protected energy | 201–300 @ 33.10 | **verified** (254 units: 8,407.40) |
| Non-protected energy | 1–100 @ 22.44 · 101–200 @ 28.91 · 701+ @ 47.69 | unverified |
| Non-protected 301–400 / 401–500 / 501–600 / 601–700 | 38.00 / 40.42 / 42.84 / 45.27 | **placeholders** (interpolated between 38 and 47.69) |
| Protected fixed | Rs 300 (≤200 units) | **verified** |
| Protected fixed | Rs 200 (≤100 units) | unverified |
| Non-protected fixed | Rs 350 (≤300 units) | **verified** |
| Non-protected fixed | Rs 275 / 300 (≤100 / ≤200) | unverified |
| Non-protected fixed above 300 | Rs 350 | **placeholder** |
| `fixedChargeBasis` | `per_kw` (× sanctioned load) — switchable to `flat_by_bracket` | unverified (bills print "300 X 1", but both had a 1 kW load) |
| `slabMode` (protected) | `incremental` | **verified** ("10.54 X 100", "13.01 X 20") |
| `nonProtectedSlabMode` | `all_units_at_slab_rate`: every unit at the rate of the slab the total falls in | **verified** ("33.10 X 254"). This makes the 200→201 cliff much larger than step slabs would. |
| `protectedLimit` / `lockMonths` / `warnAt` / `safetyLine` | 200 / 6 / 180 / 195 | unverified |

Taxes are **not modeled**: GST, electricity duty, FC surcharge, FPA, QTA and TV fee. On a real
bill they are shown as pass-through lines. For hypothetical bills (projections, plans,
cliffs) they are estimated as `taxRatio = (total − energy − fixed) / (energy + fixed)` from
the user's own bill, and every such number is labeled *approximate*.

**Real-bill check:** [`realBills.fixtures.ts`](src/engine/__tests__/realBills.fixtures.ts) holds the
energy and fixed charges from the two real bills (numbers only, no names or IDs). The engine
matches both to the rupee. Not modeled but seen on these bills: FPA (~Rs 1.59/unit), QTA
(~Rs 0.52/unit), FC surcharge, 1.5 % electricity duty, 18 % GST.

## Limitations

- **Projections are estimates.** They extrapolate the user's own recent daily rate. With
  one reading the range is ±15 %; with more readings it uses the lowest and highest recent
  rates.
- **Rules vary by DISCO.** The six-month lock and the way back to protected status are
  shown as "as per reports — check with your DISCO", never as certain.
- **Taxes are approximate** for anything that isn't the printed bill.
- **Photo reading can be wrong.** Bill and meter OCR always go through an editable
  confirm step with sanity checks, and low-confidence values are highlighted.
- Rates not marked verified above are still unverified. When the engine and the printed bill disagree, the
  bill screen says so, and the printed bill is what the user pays.
- Rate limiting is in-memory, so it is best-effort per serverless instance.
- No service worker. The PWA can be added to the home screen, but pages that haven't
  been loaded yet need a connection.

## Setup

Requirements: Node 20.9+ (developed on Node 24) and npm.

```bash
npm install
cp .env.example .env.local     # then add your key
npm run dev                    # http://localhost:3000
```

| Env var | Required | Default | Notes |
|---|---|---|---|
| `GEMINI_API_KEY` | for photo reading + AI wording | — | Server-side only. Without it, scans return a friendly "type it in" error and explanations use the templates. Everything else works. |
| `GEMINI_MODEL` | no | `gemini-3.8-flash` | Primary model for reading bill and meter photos (most accurate). |
| `GEMINI_FALLBACK_MODEL` | no | `gemini-3.5-flash-lite,gemini-3.1-flash-lite` | Tried in order if the primary is overloaded, errors, is slow or returns invalid output, all within the same time budget. |
| `GEMINI_TEXT_MODEL` | no | `gemini-3.5-flash-lite` | Fast model for explanation wording (fits the 8-second limit). |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` | no | — | Optional cloud backup. If any is empty, the "Cloud backup" card is hidden and the app is local-only. Public by design; see below. |

### Optional cloud backup (Firebase)

Users can create an account or sign in at `/signup` and `/login` (Google, or email and password with
"forgot password" by email) to back up and sync their data across devices. Signing in is optional:
without it the app works exactly as before, on localStorage only.

1. In the [Firebase console](https://console.firebase.google.com), create a project (Analytics not needed).
2. **Authentication → Get started →** enable **Google** and **Email/Password**.
3. **Firestore Database → Create database →** production mode, location `asia-south1` (Mumbai).
4. **Firestore → Rules:** paste the contents of [`firestore.rules`](firestore.rules) and **Publish**.
5. **Project settings → Your apps → Web (`</>`)**: register an app and copy `apiKey`, `authDomain`,
   `projectId` and `appId` into the four `NEXT_PUBLIC_FIREBASE_*` variables.
6. **Authentication → Settings → Authorized domains:** add your deployed domain (e.g. `your-app.vercel.app`).

The Firebase web config is not a secret: it identifies the project, and the security rules decide
who can read or write. Each user can only read, write or delete their own document `users/{uid}`,
and the rules reject unknown fields.

**Deploy on Vercel:** import the repo, add `GEMINI_API_KEY` (and the four `NEXT_PUBLIC_FIREBASE_*`
variables if you want cloud backup), and deploy. `NEXT_PUBLIC_*` values are built into the page,
so redeploy after changing them.

Useful links for demos: `/sample?id=safe|warning|crossed|lockedout` loads a sample bill
directly, and `?lang=en` or `?lang=ur` sets the language on any page.

## Tests

```bash
npm test            # Vitest — engine, sanity, projection, appliances, numberGuard, API safeguards
npm run typecheck   # tsc --noEmit (strict)
npm run lint        # ESLint (next/core-web-vitals + TS)
npm run build       # production build
```

Coverage includes:
- tariff boundaries 0/1/100/101/199/200/201/300/301/700/701, for both categories and
  both slab modes;
- fixed charges under both bases;
- `cliffCost` monotonic and positive at 201;
- verdict boundaries;
- projection edge cases: zero days, reading below previous, future-dated reading,
  already over 200, cycle longer than 35 days;
- calibration and plan ranking;
- number-guard rejection, including Urdu digits and number words;
- route safeguards with Gemini mocked: size, type, rate limit, retry once, no raw errors,
  PII fields stripped;
- engine vs two real IESCO bills (energy and fixed charges to the rupee);
- protected status from the printed history (matches both real bills), countdown, month parsing;
- cloud merge rules, sign-in error mapping, welcome-screen rule, Google Calendar link.

## Assumptions

Decisions made where the brief was ambiguous:

1. **Crossing 200 bills the whole month at non-protected rates.** A protected household
   that consumes more than 200 units in a month is billed at non-protected energy and fixed
   rates for that month. This is the "cliff".
2. **Verdict precedence.** Over 200 units is always **Crossed**, even if the bill already says
   non-protected. **LockedOut** applies to non-protected bills at or under 200. 200 is
   protected; 201 is crossed.
3. **Cliff for bills at or under 200** is shown as the cost of going *1 unit over*: the
   bill at 201 units non-protected minus the bill at 200 units protected.
4. **Six-month cost** = `lockMonths × oneMonthCliff`, assuming the household keeps using
   about the same units at non-protected rates each month. It is labeled "if the rule
   applies".
5. **Tax ratio** is clamped to ≥ 0. If the bill lacks energy, fixed or total, the ratio is
   0, so hypothetical amounts exclude taxes and are labeled approximate.
6. **Fixed-charge bracket** is chosen by the month's units. Under `per_kw` the bracket
   amount is multiplied by sanctioned load. Manual entry pre-fills a load of 1 kW, which the
   user can change and must confirm.
7. **Higher non-protected slabs** (301–700) are linearly interpolated placeholders between
   Rs 38.00 and Rs 47.69.
8. **Dates on bills** are parsed as day-month-year (Pakistani format). Unparseable dates
   are left blank and flagged for the user.
9. **Projection "now"** is the latest reading's date. Days remaining run to the editable
   expected next reading date (default: previous reading + 30 days).
10. **Daily budget** targets the 195 safety line. The 200 hard line is shown alongside.
11. **Crossing date** is the first day units exceed 200 at the expected rate. The earliest
    date, at the high rate, is shown as "with heavier use".
12. **Meter-reading sanity:** a new reading below the previous one, or implying 40 or more
    units per day, or with a future date, blocks "Add reading" until fixed.
13. **Plan:** cuts are made in 15-minute steps, never more than **50 % of an appliance's
    usual daily time**, and never on appliances marked essential (the fridge by default).
    The plan period is the days left until the next reading when a tracker projection
    exists, otherwise 30 days based on the last bill.
14. **Calibration** uses the bill's units. If the estimate is below the bill, the gap is
    shown as "other loads". If above, all appliances are scaled down proportionally and the
    user is told their hours look too high.
15. **Sample bills** are engine-generated, with an illustrative 18 % tax line. They are
    clearly badged, dated relative to today so the tracker demo is always mid-cycle, and
    never call the AI.
16. **"Offline" sample path** means zero API or AI calls. Page code still loads from the
    host because there is no service worker.
17. Two small routes were added beyond the brief's folder list: `/sample` (sample picker)
    and `/manual` (opens Confirm with an empty form). `/history` was added in Phase 8.
18. **First-time step indicator** hides after the user has visited the Plan screen once.
19. **Read-aloud** uses an Urdu voice in Urdu mode and an English voice in English mode,
    and is hidden when the browser has no matching voice.
20. **Gemini models.** Photos try `gemini-3.8-flash` first, then fall back to Flash-Lite models when it is
    busy (live testing showed frequent "503 high demand" on 3.8 Flash). The spec says "retry once"; the chain
    retries on up to 2 other models instead, still within the 20 s / 15 s budget. Explanations use the fast
    Flash-Lite model with minimal thinking (about 2 s). The guard also rejects wrong- or mixed-language output.
    Photo default is `gemini-3.8-flash`, the newest stable Flash model at build
    time. Google's release notes (Sept 2026) say access to the 2.5 models is being limited to
    existing users, so it is not the default. Override it with `GEMINI_MODEL`.
21. **Navigation:** the brief asked for 3 bottom-nav items. A 4th, **Home** (the dashboard), was added so the
    "how it works" explainer is always one tap away. History and About live in the desktop sidebar and are linked
    from the Bill screen and the header.
22. **Dashboard example** ("200 vs 201 units") uses a 1 kW load and no taxes, computed live by the engine and
    labeled approximate.
23. **Cloud backup (added after the hackathon brief, which ruled out a database).** Google or
    email/password sign-in, optional. No email verification step (keeps sign-up to one screen). On sign-in the device and cloud copies are merged: an empty device takes the cloud copy;
    otherwise the bill, tracker and appliances come from whichever side changed last, and history is
    the union of both (by bill). After that, changes upload about 1.5 s after they happen.
24. **Welcome screen.** A first-time visitor (no data on the device, never signed in, never chose) is sent to
    `/welcome` to pick: create account, sign in, try a sample, or continue without an account. The choice is
    remembered in localStorage (`bb-welcomed`). The check runs in the browser after the saved data loads, so an
    app page can show for a moment before the redirect; there is no server session to check earlier.
25. **Meter-reading reminder.** The tracker offers a repeating calendar event (every 3 days, 8 pm, until the
    expected reading date) as a Google Calendar link. It lives in the user's own calendar;
    the app stores nothing and needs no push server. The Google link sends only the reminder text and dates
    to Google, and only when the user taps it.
26. **Protected status from the bill's history table.** A bill is treated as protected when each of the 6 months
    printed before it was at or under 200 units. This matched both real IESCO bills (Oct 2026). A printed
    "Protected"/"Non-Protected" label still wins; the user can always change the answer. The countdown assumes
    protected rates return after 6 months in a row at or under 200 ("as per reports").

## Privacy

- Photos are compressed on the device, sent once to read numbers, and never stored or
  logged. Re-encoding also strips EXIF metadata.
- The extraction schema has **no** name, address, CNIC or reference-number fields. Any
  extra fields the model returns are stripped by zod.
- By default all user data lives in the browser's localStorage; no account is needed.
  About → "Delete all my data" wipes it (and signs out first, so the cloud copy is not overwritten).
- **Optional cloud backup:** a user who signs in (Google or email and password) gets one Firestore document,
  `users/{uid}`, holding only the confirmed bill numbers, meter readings, appliances and history.
  Drafts, AI-written text and photos are never uploaded, and the bill record has no name,
  address, CNIC or reference-number fields. Downloaded data is re-validated with zod.
  About → "Delete my cloud data" removes the document and signs out. The sign-in email is held
  by Firebase Authentication only; it is never written to Firestore.
- The Firebase SDK loads only after the user taps "Sign in" (or on a device already signed in),
  so the sample path still makes zero network calls.

## Disclosure: APIs, libraries and AI tools

| What | Version | Used for |
|---|---|---|
| **Google Gemini API** via `@google/genai` | ^3.6.1 | Bill OCR, meter OCR, wording of explanations (server-side only) |
| **Next.js** (App Router, Turbopack) | 16.4.6 | Framework, route handlers |
| **React / React DOM** | 19.3.0 | UI |
| **TypeScript** (strict) | ^5 | Language |
| **Tailwind CSS** + `@tailwindcss/turbopack` | 4.3.3 | Styling (logical properties for RTL) |
| **zod** | ^4.6.7 | Validation of all AI output and API input |
| **zustand** (+ persist middleware) | ^5.1.0 | State, persisted to localStorage |
| **Firebase** (`firebase`: Auth + Firestore, modular SDK, lazy-loaded) | ^13.4.0 | Optional Google sign-in and cloud backup |
| **recharts** | ^3.11.1 | History charts |
| **Vitest** | ^5.1.2 | Unit tests |
| **ESLint** + `eslint-config-next` | ^9 / 16.4.6 | Linting |
| **Google Fonts** via `next/font`: Noto Nastaliq Urdu, Noto Naskh Arabic, Inter, Archivo Black | — | Urdu text (Nastaliq default, Naskh one-line switch in `globals.css`), English body text and all numerals, English display headlines |
| Browser APIs: Canvas, `createImageBitmap`, Web Speech `speechSynthesis`, localStorage | — | Image compression, read-aloud, persistence |
| **Claude Code** (Anthropic), an AI coding assistant | — | Wrote and tested this codebase with the developer |

No other services, analytics or trackers are used.
