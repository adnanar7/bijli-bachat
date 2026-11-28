<div align="center">

# BIJLIBACHAT AI

### بجلی بچت

**Understand your electricity use before the bill arrives.**

A responsive, Urdu-first household electricity platform for people in Pakistan. It explains a bill, follows meter readings through the month, and lays out practical options while there is still time to change how the home uses electricity.

Built for the Capital Youth Expo Hackathon, Innovation Sprint, on Track 3 — FinTech & Financial Inclusion.

![Capital Youth Expo Hackathon](https://img.shields.io/badge/Capital%20Youth%20Expo-Hackathon-1E45FB?style=for-the-badge)
![Track 3 — FinTech & Financial Inclusion](https://img.shields.io/badge/Track%203-FinTech%20%26%20Financial%20Inclusion-0B1E33?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-16.4.6-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4.3.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-extraction%20%26%20wording-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)

[**Launch Live Demo**](https://bijli-bachat-khaki.vercel.app/) · [**Explore Source Code**](https://github.com/adnanar7/bijli-bachat) · [**Explore Features**](#key-features)

[The problem](#the-problem) · [How it works](#how-it-works) · [The engine](#core-engineering-principle) · [Architecture](#architecture) · [Tariff disclosure](#tariff-sources-and-responsible-disclosure) · [Get started](#getting-started)

</div>

---

## The problem

A household electricity bill in Pakistan often arrives as a single payable total. By then, the month is over. Families still have to answer practical questions with very little information in hand:

- What will this month cost before the bill is printed?
- Which units, fixed charges, and taxes make up the total?
- How much has the meter already moved, and what pace does that imply for the rest of the cycle?
- Which everyday uses are large enough that a smaller change would matter?
- How should the home plan the next few weeks around that expense?

Slab structure makes the question sharper. The engine in this project models a widely reported protected category and a higher non-protected treatment, including a limit of 200 units and a six-month lockout. Those two rules are **not** marked verified in [`src/engine/tariff.config.json`](src/engine/tariff.config.json). Distribution companies differ, and published tariffs change. The app shows the lockout and the path back to protected rates as “as per reports — check with your DISCO.”

This matters for household budgeting. Electricity is a recurring expense, and understanding it earlier helps a family set money aside and decide what to switch off. BijliBachat AI is a household aid for that decision. It does not report measured financial-inclusion outcomes, and it does not speak for a distribution company, a bank, or a government tariff notice.

## What is BijliBachat AI?

BijliBachat AI (بجلی بچت) is a household electricity intelligence platform. A person photographs a bill or types it in, confirms every field, and then uses the same confirmed numbers to read the bill, track the meter, sketch the rest of the month, and try appliance changes.

It is written for a Pakistani household, in Urdu first, with an English toggle on the same pages. Phone, tablet, and desktop layouts share one interface. Urdu runs right to left.

The project is an independent hackathon build. It is not an official electricity-provider tool, and it is not a government-approved tariff calculator. When the engine and a printed bill disagree, the bill screen says so. The printed bill is what the household pays.

## Key features

| Feature | What the app does today |
|---|---|
| **Home / Dashboard** | States the product, and offers three ways in: scan a bill, try a sample, or enter it by hand. Returning users see a status card. The page also explains the flow, runs a live engine example, links the main tools, reminds the household to read the meter, and answers common questions. |
| **Bill scanning and OCR** | Accepts a camera or gallery photo. The browser compresses it before upload. Gemini returns structured fields. “Enter manually instead” stays available, including when no API key is configured. |
| **Confirmation and bill analysis** | Every extracted field can be edited before it is used. Low-confidence fields are highlighted. Code-based sanity checks appear in a banner. The past-months table printed on the bill is read as well, and the protected-category answer is pre-filled from those months. The person can change it. |
| **Electricity bill breakdown** | Shows a gauge, a verdict that always pairs color with an icon and words, the configured cliff for this month and for the configured lock window, a line-by-line check against the printed bill, a plain-language explanation with read-aloud, and a protected streak or a countdown drawn from the printed months. |
| **Meter reading tracker** | Records a mid-month reading, typed or read from a meter photo. The photo path has its own confirm step. A new reading below the previous one, a future date, or a pace of 40 or more units a day blocks “Add reading” until the value is fixed. |
| **Consumption projection** | From confirmed readings, the engine estimates units still available, a daily budget aimed at the configured safety line, a projected range, a likely crossing date, and a projected bill. One reading uses a wider range. These figures are estimates. |
| **Appliance usage and what-if simulator** | Starts from presets, calibrates them to the confirmed bill, and lets the household move sliders. A bar chart shows which appliances account for the most estimated units. |
| **Personalized action plan** | Ranks concrete changes, such as running one appliance for less time. Cuts move in 15-minute steps, stay within half of that appliance’s usual daily time, and skip appliances marked essential (the fridge by default). Unit and rupee effects come from the engine and are labeled approximate. They are not a promised saving. |
| **History and usage insights** | Charts the last 12 months from the latest bill, and charts units from saved bills against the configured limit. History compares consumption. It does not turn a unit difference into a measured rupee saving. |
| **English and Urdu** | Both languages use the same pages. Urdu is the default reading direction. `?lang=en` or `?lang=ur` sets the language on any page. There is no separate Urdu site and no translation API. |
| **Optional Firebase cloud backup** | The app runs on this browser alone. Sign-in with Google or email and password, at `/signup` and `/login`, is optional. A signed-in person gets one Firestore document for confirmed records. Password reset is by email. |
| **Sample / demo experience** | “Try a sample” uses engine-generated bills and makes no AI or API call. `/sample?id=safe`, `warning`, `crossed`, or `lockedout` opens one directly. A first visit with no saved data can pass through `/welcome` to create an account, sign in, try a sample, or continue on this device. |

### Interface

The palette is electric blue `#1E45FB` and lime `#CDF22B`. Status colors are reserved for verdicts and always travel with an icon and text. English headlines use Archivo Black, Urdu uses Noto Nastaliq Urdu, and body text and numerals use Inter. Noto Naskh Arabic is the one-line Urdu alternate, switched in `globals.css`.

Phones use a top header and a four-item bottom nav: Home, Bill, Tracker, and Plan. From 1024 px, a blue sidebar holds navigation, the language switch, and the privacy note, and Bill, Tracker, and Plan use two columns. The sidebar sits on the start edge, so it moves to the right in Urdu. Touch targets are at least 48 px, focus is visible, inputs are labeled, and reduced motion is respected. Reflow without horizontal overflow at 200% text size was checked on every main screen.

## How it works

1. **Scan an electricity bill, or type it.** The photo is compressed in the browser and sent to `/api/extract`. Manual entry opens the same confirm form empty.
2. **Review and confirm.** Zod has already checked the model output. The person corrects fields and presses Confirm. Nothing from the photo is used before that.
3. **Read the bill.** The deterministic engine calculates the breakdown, the verdict, and the comparison with the printed lines. `/api/explain` may word the explanation. If that wording fails the number guard, the deterministic template is shown.
4. **Add meter readings.** Type the meter, or photograph it through `/api/read-meter`, then confirm the digits. Readings stay on this device unless cloud backup is turned on.
5. **Look at the rest of the month.** The projection uses the household’s own recent daily rate, the configured safety line, and the expected next reading date. It is an estimate, not the bill the company will print.
6. **Try appliance changes.** What-if sliders and the ranked plan recalculate in the engine. Estimated unit and rupee effects are labeled approximate.
7. **Review history.** Saved bills and the months printed on the latest bill show how usage has moved. The household can compare periods without treating that chart as a savings claim.

The tracker can also build a Google Calendar reminder (every 3 days, 8 pm, until the expected reading date). The event lives in the person’s own calendar. The app stores nothing for it, and the Google link is opened only when the person taps it.

## Core engineering principle

> **AI reads and writes. The deterministic engine does the math.**

Gemini never decides a tariff, a projection, or an appliance total. The TypeScript engine in `src/engine/` does. The split is enforced in code, not only by convention.

| Role | Who does it |
|---|---|
| **Read a bill or meter photo** | Gemini, through `/api/extract` and `/api/read-meter`, in JSON mode with a schema. Zod validates the result and retries once. The person confirms every value. |
| **Write an explanation** | Gemini, through `/api/explain`, sees engine output only and has about 8 seconds. The fast text model is separate from the photo model. |
| **Calculate units, rupees, projections, and plans** | `src/engine/`: `tariff.ts`, `projection.ts`, `appliances.ts`, plus sanity checks and dates. The same engine serves the sample bills, so that path makes no network call. |
| **Stop invented numbers** | `numberGuard.ts` runs on the server and again in the browser. It extracts every number in the wording, including Urdu and Arabic-Indic digits, and rejects spelled-out numbers such as “two hundred” or “ہزار”. A number outside the allowed set rejects the whole text. Wrong-language or mixed-language wording is rejected too. |
| **Fall back** | Timeout, error, overload, or a failed guard shows the deterministic template from `src/lib/explainTemplate.ts`. The person still sees figures that came from the engine or from their own confirmed input. |

Photo reading tries `gemini-3.8-flash` first, then the fallback models in order, inside the same time budget. The chain can try up to two further models when the primary is busy, slow, or returns invalid output. Override the models with the environment variables below. Without `GEMINI_API_KEY`, scans ask the person to type the bill, and explanations use the templates. The rest of the app still runs.

## Architecture

AI calls stop at extraction and wording. Tariff, projection, and appliance arithmetic stay in the browser engine.

```mermaid
flowchart TB
  subgraph browser [Browser]
    UI["Next.js frontend"]
    Engine["Deterministic TypeScript engine<br/>tariff · projection · appliances"]
    Store["localStorage via Zustand"]
  end

  subgraph routes [Next.js API route handlers]
    Read["/api/extract · /api/read-meter"]
    Explain["/api/explain"]
    Check["Zod validation and number guards"]
  end

  Gemini["Gemini API<br/>extraction and explanation wording"]
  Cloud["Optional Firebase Authentication<br/>and Cloud Firestore"]

  UI -->|"Compressed JPEG, 4 MB cap"| Read
  Read --> Gemini
  Gemini -->|"Structured JSON"| Check
  Check -->|"Fields to confirm"| UI
  UI -->|"Confirmed values only"| Engine
  Engine -->|"Calculated figures only"| Explain
  Explain --> Gemini
  Gemini -->|"Wording"| Check
  Check -->|"Accepted text, or the deterministic template"| UI
  Engine --> Store
  Store -.->|"Confirmed records, after sign-in"| Cloud
```

```text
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

Sample path: engine-generated bills, no AI and no API call.
```

## Technology stack

Versions below are the ranges and pins in [`package.json`](package.json).

| Technology | Version in this repo | Role |
|---|---|---|
| [Next.js](https://nextjs.org/) (App Router, Turbopack) | 16.4.6 | UI and route handlers |
| React / React DOM | 19.3.0 | Interface |
| TypeScript, strict | ^5 | Language. `npm run typecheck` is `tsc --noEmit` |
| Tailwind CSS and `@tailwindcss/turbopack` | 4.3.3 | Styling, including logical properties for right-to-left layout |
| Google Gemini via `@google/genai` | ^3.6.1 | Bill OCR, meter OCR, and explanation wording. Server-side only |
| Zod | ^4.6.7 | Validation of model output and API input |
| Zustand, with the persist middleware | ^5.1.0 | Client state in `localStorage` |
| Firebase, modular SDK, loaded on demand | ^13.4.0 | Optional Authentication and Cloud Firestore backup |
| Recharts | ^3.11.1 | History charts |
| Vitest | ^5.1.2 | Unit tests |
| ESLint and `eslint-config-next` | ^9 / 16.4.6 | Linting (`next` core web vitals and TypeScript) |

Browser APIs used directly: Canvas and `createImageBitmap` for compression, `speechSynthesis` for read-aloud, and `localStorage` for persistence. Read-aloud uses an Urdu voice in Urdu mode and an English voice in English mode, and it stays hidden when the browser has no matching voice.

`overrides` pins `@grpc/grpc-js` to ^1.14.7.

## Tariff sources and responsible disclosure

Every rate the engine uses lives in [`src/engine/tariff.config.json`](src/engine/tariff.config.json). The file starts from the project brief. A value is `verified: true` only after it matched a real printed bill.

Two IESCO bills were checked. Both are bill month October 2026, tariff A-1a(01), sanctioned load 1 kW:

- Protected, 120 units. Printed energy `10.54 × 100` and `13.01 × 20` = Rs 1,314.20. Printed fixed charge `300 × 1`.
- Non-protected, 254 units. Printed energy `33.10 × 254` = Rs 8,407.40. Printed fixed charge `350 × 1`.

[`src/engine/__tests__/realBills.fixtures.ts`](src/engine/__tests__/realBills.fixtures.ts) stores those energy and fixed figures only. Names, addresses, CNIC numbers, consumer IDs, and reference numbers are not in the fixture. The engine matches both energy and fixed charges to the rupee. The test runs when every fixture field it needs is present, and it skips itself if a fixture is left incomplete.

The About screen shows the same table the engine reads.

| Item | Value used | Status |
|---|---|---|
| Effective from | 2025-07-01 | Unverified. The date is assumed. |
| Protected energy | 1–100 @ Rs 10.54 · 101–200 @ Rs 13.01 | **Verified** against the 120-unit bill (Rs 1,314.20). |
| Non-protected energy | 201–300 @ Rs 33.10 | **Verified** against the 254-unit bill (Rs 8,407.40). |
| Non-protected energy | 1–100 @ Rs 22.44 · 101–200 @ Rs 28.91 · 701+ @ Rs 47.69 | Unverified. |
| Non-protected 301–400 / 401–500 / 501–600 / 601–700 | Rs 38.00 / 40.42 / 42.84 / 45.27 | **Placeholders.** Interpolated between 38 and 47.69. |
| Protected fixed | Rs 300 at or under 200 units | **Verified.** |
| Protected fixed | Rs 200 at or under 100 units | Unverified. |
| Non-protected fixed | Rs 350 at or under 300 units | **Verified.** |
| Non-protected fixed | Rs 275 / Rs 300 at or under 100 / 200 units | Unverified. |
| Non-protected fixed above 300 | Rs 350 | **Placeholder.** |
| `fixedChargeBasis` | `per_kw`, multiplied by sanctioned load. The file can switch to `flat_by_bracket`. | Unverified. Both checked bills print a multiplier of 1, and both had a 1 kW load, so the printout does not separate a flat charge from a per-kW charge. |
| `slabMode` for protected | `incremental` | **Verified.** The bill prints `10.54 × 100` and `13.01 × 20`. |
| `nonProtectedSlabMode` | `all_units_at_slab_rate`. Every unit is charged at the rate of the slab the total falls in. | **Verified.** The bill prints `33.10 × 254`. This is why moving from 200 to 201 is a much larger step than incremental slabs would produce. |
| `protectedLimit` / `lockMonths` / `warnAt` / `safetyLine` | 200 / 6 / 180 / 195 | **Unverified.** These are not a confirmed universal policy. |

### Taxes and adjustments

GST, electricity duty, FC surcharge, FPA, QTA, and TV fee are **not modeled as their own rules**. On a real bill they stay pass-through lines.

For a hypothetical figure — a projection, a plan, or a cliff — the engine estimates taxes from that household’s own bill:

`taxRatio = (total − energy − fixed) / (energy + fixed)`

The ratio is clamped at zero. If energy, fixed, or total is missing, the ratio is zero and the hypothetical amount excludes taxes. Every such number is labeled approximate.

On the two checked bills, the lines that exist but are not modeled include FPA (about Rs 1.59 per unit), QTA (about Rs 0.52 per unit), FC surcharge, electricity duty at 1.5%, and GST at 18%. Those observations describe these two bills. They are not encoded as a general tax rule.

Tariff rules differ across distribution companies and change over time. An unverified row above is still an assumption. The 200-unit threshold and the six-month lockout are in that unverified group. The app does not promise a saving, and it does not promise the exact payable amount of a future bill.

<details>
<summary>Calculation assumptions recorded with the engine</summary>

1. A protected household that goes over the configured limit is billed for that month at non-protected energy and fixed rates. That step is the cliff in this model.
2. Verdict order: over the limit is **Crossed**, even if the bill already says non-protected. **LockedOut** is a non-protected bill at or under the limit. In the current file, 200 is protected and 201 is crossed. The limit itself is unverified.
3. For a bill at or under the limit, the cliff shown is the cost of one unit over: the bill at 201 non-protected minus the bill at 200 protected.
4. The multi-month figure is `lockMonths ×` that one-month cliff, assuming similar use at non-protected rates. It is labeled “if the rule applies.”
5. The fixed-charge bracket follows the month’s units. Under `per_kw`, the bracket amount is multiplied by sanctioned load. Manual entry pre-fills 1 kW. The person can change it and must confirm it.
6. Dates on bills are read as day-month-year. A date the parser cannot read is left blank and flagged.
7. “Now” for a projection is the latest reading’s date. Days remaining run to the editable expected next reading date, which defaults to the previous reading plus 30 days.
8. The daily budget targets the configured safety line. The hard line is shown beside it.
9. The crossing date is the first day the expected rate passes the limit. The earlier date, at the high rate, is shown as heavier use.
10. Plan length is the days left until the next reading when a tracker projection exists. Otherwise it is 30 days from the last bill.
11. If calibrated appliance hours fall short of the bill, the gap is “other loads.” If they exceed the bill, every appliance is scaled down and the screen says the hours look high.
12. Sample bills are engine-generated, carry an illustrative 18% tax line, and are badged as samples. Their dates sit relative to today so the tracker demo stays mid-cycle.
13. “Offline” for the sample path means no API or AI call. Page code still comes from the host, because there is no service worker.
14. `/sample` and `/manual` were added beyond the original folder list. `/history` was added later. Home is a fourth bottom-nav item so the explainer stays one tap away. History and About stay in the desktop sidebar and are linked from the bill screen and the header.
15. The dashboard’s 200-versus-201 example uses a 1 kW load and no taxes, is computed live by the engine, and is labeled approximate.
16. Cloud backup was added after a brief that had ruled out a database. It stays optional. There is no email-verification step. On sign-in, an empty device takes the cloud copy. Otherwise the bill, tracker, and appliances come from whichever side changed last, and history is the union of both, keyed by bill. Later edits upload about 1.5 seconds after they happen.
17. The welcome check runs in the browser after saved data loads. An app page can appear for a moment before a redirect to `/welcome`. The choice is remembered as `bb-welcomed`. There is no server session to check earlier.
18. The first-time step indicator hides after the person has opened Plan once.
19. Protected status from the printed history: if each of the six months printed before the bill is at or under the limit, the bill is treated as protected. That reading matched both October 2026 IESCO bills. A printed “Protected” or “Non-Protected” label still wins, and the person can change the answer. The countdown assumes protected rates return after six months in a row at or under the limit, and it is shown as “as per reports.”

</details>

## Limitations

- **Projections are estimates.** They extend the household’s own recent daily rate. With one reading the range is ±15%. With more readings the range uses the lowest and highest recent rates.
- **Tariff rows have different levels of evidence.** Verified, unverified, and placeholder values are marked in the table above. The 200-unit limit and the six-month lockout are unverified. The screen tells the household to check with its distribution company.
- **Taxes on hypothetical scenarios are approximate.** They use the tax ratio from the household’s own bill. They are not a reconstruction of GST, duty, FPA, QTA, or the other pass-through lines.
- **OCR can be wrong.** Bill and meter photos always pass through an editable confirm step. Sanity checks run, and low-confidence values are highlighted.
- **Rate limiting is in-memory.** It is best-effort on each serverless instance, not a shared quota.
- **There is no service worker.** The manifest can add the app to a home screen. Pages that have not been loaded yet still need a connection. This is not a fully offline PWA.
- **The live deployment depends on its host and on a valid `GEMINI_API_KEY` for photo reading and model-written explanations.** Templates and manual entry cover the gap when the key or the model is unavailable. Cloud backup also needs the Firebase web config described below.

When the engine and the printed bill disagree, the bill screen says so. The printed bill remains the amount due.

## Privacy

- Photos are compressed in the browser, sent once so the model can read numbers, and not retained by the extraction routes. They are not stored or logged by the app. Re-encoding also strips EXIF metadata, including location.
- The extraction schema has no name, address, CNIC, or reference-number field. Zod strips extra fields the model returns.
- The default store is this browser’s `localStorage`. No account is required. About → “Delete all my data” clears it. If the person is signed in, that action signs out first so the wipe is not written back over the cloud copy.
- Cloud backup is optional. A signed-in person has one Firestore document, `users/{uid}`, holding confirmed bill numbers, meter readings, appliances, and history. Drafts, model-written text, and photos are not uploaded. The bill record has no name, address, CNIC, or reference number. Data read back from Firestore is validated with Zod again.
- About → “Delete my cloud data” deletes that document and signs out. The sign-in email stays in Firebase Authentication. It is not written to Firestore.
- The Firebase web config identifies the project. [`firestore.rules`](firestore.rules) decide access: a person can read, write, and delete only `users/{uid}`, and unknown fields are rejected. The rules are not an open ruleset.
- The Firebase SDK loads after the person taps Sign in, or on a device that is already signed in. The sample path still makes no network call.
- The Google Calendar reminder sends only its text and dates, and only after the person taps the link.

## Getting started

**Requirements:** Node.js 20.9 or newer (developed on Node.js 24), npm, and Git. Photo reading and model-written explanations need a Gemini API key. The rest of the app runs without one.

### 1. Clone and install

```bash
git clone https://github.com/adnanar7/bijli-bachat.git
cd bijli-bachat
npm install
```

### 2. Configure the environment

**Windows (PowerShell)**

```powershell
Copy-Item .env.example .env.local
```

**macOS and Linux**

```bash
cp .env.example .env.local
```

Open `.env.local` and set `GEMINI_API_KEY`. Create a key in [Google AI Studio](https://aistudio.google.com/apikey). The key is server-side only. Do not put it in client code or commit `.env.local`.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `GEMINI_API_KEY` | For photo reading and model wording | Empty | Without it, scans ask the person to type the bill, and explanations use the templates. |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Primary model for bill and meter photos. |
| `GEMINI_FALLBACK_MODEL` | No | `gemini-3.5-flash-lite,gemini-3.1-flash-lite` | Tried in order, at most three, when the primary is overloaded, errors, is slow, or returns invalid output. The chain stays inside the same time budget. |
| `GEMINI_TEXT_MODEL` | No | `gemini-3.5-flash-lite` | Faster model for explanation wording, sized for the 8-second limit. |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | No | Empty | Optional cloud backup. |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | No | Empty | Optional cloud backup. |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | No | Empty | Optional cloud backup. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | No | Empty | Optional cloud backup. |

If any of the four `NEXT_PUBLIC_FIREBASE_*` values is empty, the Cloud backup card stays hidden and the app remains local-only. Those four values are public by design. Firestore rules, not secrecy of the web config, protect the documents.

### 3. Run it

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Useful demo routes: `/sample?id=safe`, `/sample?id=warning`, `/sample?id=crossed`, and `/sample?id=lockedout`. Add `?lang=en` or `?lang=ur` on any page.

### Optional cloud backup

1. In the [Firebase console](https://console.firebase.google.com), create a project. Analytics is not required.
2. **Authentication → Get started.** Enable **Google** and **Email/Password**.
3. **Firestore Database → Create database.** Production mode, location `asia-south1` (Mumbai).
4. **Firestore → Rules.** Paste [`firestore.rules`](firestore.rules) and publish.
5. **Project settings → Your apps → Web.** Register an app and copy `apiKey`, `authDomain`, `projectId`, and `appId` into the four `NEXT_PUBLIC_FIREBASE_*` variables.
6. **Authentication → Settings → Authorized domains.** Add the deployed domain, for example `your-app.vercel.app`.

### Deploy on Vercel

Import the repository. Set `GEMINI_API_KEY`. Add the four `NEXT_PUBLIC_FIREBASE_*` variables if cloud backup should be available, then deploy. `NEXT_PUBLIC_*` values are baked in at build time, so change them and redeploy.

The current public deployment is [https://bijli-bachat-khaki.vercel.app/](https://bijli-bachat-khaki.vercel.app/).

## Testing

```bash
npm test            # Vitest
npm run typecheck   # tsc --noEmit, strict
npm run lint        # ESLint
npm run build       # production build
```

`npm run test:watch` starts Vitest in watch mode.

The suite covers the engine, the guards, and the route safeguards. It includes:

- tariff boundaries at 0, 1, 100, 101, 199, 200, 201, 300, 301, 700, and 701, for both categories and both slab modes
- fixed charges under both bases
- cliff cost that stays monotonic and positive at 201 in this model
- verdict boundaries
- projection edges: zero days, a reading below the previous one, a future-dated reading, already over the limit, and a cycle longer than 35 days
- appliance calibration and plan ranking
- number-guard rejection, including Urdu digits and number words
- route safeguards with Gemini mocked: size, type, rate limit, a single retry, no raw errors leaked, and identity fields stripped
- the engine against the two IESCO fixture bills
- protected status from printed history, the countdown, and month parsing
- cloud merge rules, sign-in error mapping, the welcome-screen rule, and the Google Calendar link
- the missing-API-key path for Gemini

No coverage percentage is published here. Run `npm test` for the current result.

## Repository structure

```text
bijli-bachat/
├── public/
│   ├── icons/                 # App icons
│   └── manifest.json          # Home-screen manifest. No service worker.
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── extract/       # Bill photo → structured fields
│   │   │   ├── read-meter/    # Meter photo → digits
│   │   │   └── explain/       # Engine figures → wording
│   │   ├── page.tsx           # Home
│   │   ├── scan/              # Bill capture
│   │   ├── confirm/           # Review extracted or typed fields
│   │   ├── manual/            # Empty confirm form
│   │   ├── sample/            # Engine-generated demo bills
│   │   ├── bill/              # Breakdown and verdict
│   │   ├── tracker/           # Readings and projection
│   │   ├── plan/              # Appliances, what-if, action list
│   │   ├── history/           # Usage charts
│   │   ├── about/             # Privacy, limits, tariff table
│   │   ├── welcome/           # First-run choice
│   │   └── login/  signup/    # Optional account
│   ├── components/            # Gauge, verdict, bill form, tracker, shell
│   ├── data/                  # Sample bills and appliance presets
│   ├── engine/                # Tariff, projection, appliances, guards, tests
│   ├── i18n/                  # ur.ts, en.ts, language store
│   └── lib/                   # Gemini client, Zod schemas, store, Firebase glue
├── .env.example
├── firestore.rules
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── tsconfig.json
├── vitest.config.mts
└── README.md
```

## Acknowledgements and disclosure

BijliBachat AI was built for the **Capital Youth Expo Hackathon**, Innovation Sprint, **Track 3 — FinTech & Financial Inclusion**.

External services and libraries used by the app:

- **Google Gemini**, through `@google/genai`, for bill OCR, meter OCR, and explanation wording.
- **Firebase Authentication** and **Cloud Firestore**, optional, for sign-in and backup of confirmed records.
- **Google Calendar** links, only after the person taps the meter reminder.
- The open-source libraries in the stack table above.
- Fonts loaded with `next/font`: Noto Nastaliq Urdu, Noto Naskh Arabic, Inter, and Archivo Black.

Claude Code, an AI coding assistant from Anthropic, was used with the developer to write and test this codebase.

The project claims no official partnership, sponsorship, award, distribution-company endorsement, or government endorsement. Tariff figures that are not marked verified in the table above are assumptions, placeholders, or observations from two bills, and they need a check against the household’s own distribution company.
