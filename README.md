# CRUX — Exit-Liquidity Radar & Thesis Kill-Switch

**Don't just copy the call — know what kills it.**

CRUX is a **pre-trade permission gate** and **thesis invalidation monitor** for social trades, built live on **Centaur API v2** for the [Centaur Builder Challenge](https://www.centaur.io/campaigns/builder-challenge).

- **Live app:** https://crux-centaur.vercel.app
- **Repo:** https://github.com/kaelah971/crux-centaur
- **Stack:** Next.js 16.5 (App Router) · TypeScript strict · Tailwind CSS v4 · Vitest · Vercel Functions + private Vercel Blob
- **Tests:** 28 passing (`npm test`) — deterministic engines, policy gate, kill-switch, rule-aware suggestion pre-filter, and Centaur's published webhook signature vectors

![CRUX landing page](docs/screenshots/00-landing.png)

Inside the app: a light, iOS-style trading-app UI — a Home dashboard, a Radar with a tabbed Gatekeeper sheet, a Watchbook and a Proof Ledger. Same fonts (Geist / Space Grotesk), same live Centaur data and deterministic engines.

| Home dashboard `/app` | Radar list `/radar` | Gatekeeper sheet · Overview |
| --- | --- | --- |
| ![Home dashboard](docs/screenshots/01-home.png) | ![Radar list](docs/screenshots/02-radar.png) | ![Overview tab](docs/screenshots/03-sheet-overview.png) |
| **Gatekeeper · Thesis tab** | **Gatekeeper · Gate tab** | **Watchbook `/watchbook`** |
| ![Thesis tab](docs/screenshots/04-sheet-thesis.png) | ![Gate tab](docs/screenshots/05-sheet-gate.png) | ![Watchbook](docs/screenshots/06-watchbook.png) |

![Proof Ledger](docs/screenshots/07-ledger-full.png)

---

## The problem

Retail traders lose money following social calls in two repeatable ways:

1. **Becoming exit liquidity.** By the time a ticker is loud on X and Telegram, the crowd is already crowded on one side — and the leaders who got in early are leaning the other way.
2. **Thesis amnesia.** People copy a ticker and an entry, then hold through chop with no written answer to *"what would prove this wrong?"* — or notice too late that the original backers quietly left.

Centaur turns public trader activity into structured data: crowd and leader positioning, track records with real sample sizes, and **theses with `mustBeTrue`, `wrongIf`, debates and live backers**. CRUX adds the layer above it: **signals propose; permissions govern.**

## What CRUX does

| Page | What a visitor does | Centaur reads behind it |
| --- | --- | --- |
| **`/` Landing** | Clean light marketing page in the same violet iOS style, with its own slim header (no sidebar, no tab bar, **no live data** — zero API calls): hero, static phone mock + app preview images, how-it-works, feature grid and a Thesis Graveyard CTA. Every **Open app / Open the app** button leads to the **Home dashboard** (`/app`); all live calls, gates and kill-switches live inside the app. | — (static) |
| **`/app` Home** | App home dashboard: hero **Top signal right now** gradient card, four regime tiles (Traps / Stealth Alpha / Momentum / Neutral — each deep-links to the filtered radar), a **Top signals** carousel, a Watchbook preview and a Graveyard shortcut. | `GET /v2/signals/*`, `GET /v2/theses`, `GET /v2/assets` |
| **`/radar` Radar & Gate** | Saved-rules pill (**Your rules: Discipline · 45% win rate · 20 scored sample …**), search pill, Signals / Live theses segmented tabs, regime filter pills and clean signal cards. A **Matched to your rules** strip evaluates live theses against your saved rules (via `/api/suggest`) and shows the ones that pass. Tapping any card or match opens the **Gatekeeper sheet** (bottom sheet on mobile, centered modal on desktop) with three tabs: **Overview** (live signals + quick verdict), **Thesis** (thesis switcher, must-be-true, *Thesis breaks if*, debate vs counter-thesis, web check, holdings-backed backers list), **Gate** (verdict, Discipline / Explorer / Contrarian presets, collapsible fine-tune sliders & toggles, rule checks, arm / refuse / override actions). Rules are **saved automatically on the device** (localStorage `crux.rules.v1`) and drive every verdict and suggestion. The share button opens the verdict card. | `GET /v2/signals/crowd-fade`, `/v2/signals/smart-money`, `/v2/signals/early-opportunities`, `/v2/signals/specialist-ideas`, `/v2/signals/trending`, `GET /v2/theses`, `GET /v2/assets/{id}/theses`, `GET /v2/theses/{id}`, `GET /v2/traders/stats`, `GET /v2/assets` |
| **`/watchbook` Watchbook** | Each armed ticket is a **paper watch** on one thesis, shown as a clean card: wrong-if, backer & holding progress bars, live thesis state, and pill actions — **Sync live** (re-reads Centaur, moves `ARMED → WARNING → KILL_SWITCH_TRIGGERED`), **Stress-test** (clearly labelled deterministic what-if exodus), **Wrong-if hit** (two-tap confirm) and **Close**. Details collapse into "More details". | `GET /v2/theses/{id}` (no-cache), `GET /v2/signals/smart-money` |
| **`/ledger` Proof Ledger** | Summary tiles, filter pills, expandable receipts (evidence snapshot, rule breakdown, sources, Centaur `requestId`), the **Thesis Graveyard** (real recently ended theses with citations) and the **Webhook channel** (registered endpoint + verified deliveries). | `GET /v2/theses?state=ended`, `GET /v2/webhooks`, inbound signed `thesis.ended` / `positioning.*` deliveries |

Every setup also has a **shareable Verdict Card** (1200×630 PNG rendered on demand by `/api/card`, opened from the share button in the sheet header):

| Blocked under Discipline | Approved after policy flip | Approved under Discipline |
| --- | --- | --- |
| ![Blocked verdict card](docs/screenshots/08-verdict-card-blocked.png) | ![Contrarian verdict card](docs/screenshots/09-verdict-card-contrarian.png) | ![Approved verdict card](docs/screenshots/10-verdict-card-approved.png) |

> Screenshots and counts in this README were captured on **Dec 16, 2026** against the live API. Centaur data changes continuously, so the live app will show different assets and numbers over time.

---

## 10-Minute Judge Verification (Do X → See Y)

### Option A — on the live deployment (2 minutes)

Open **https://crux-centaur.vercel.app** (clean landing — no live data shown there) and click **Open the app** (or **Open app** in the header): it takes you to the **Home dashboard** at `/app`. Inside the app, desktop has a collapsible sidebar and mobile has a floating pill tab bar (Home · Radar · Watchbook · Ledger); the marketing landing page has neither. Click **Radar & Gate** in the sidebar / tab bar to reach `/radar`, where signals and the gate live.

| # | Do this | See this |
| --- | --- | --- |
| 0 | Tap **Radar & Gate**. Look at the pill under the title and the **Matched to your rules** strip. | **Your rules: Discipline** with its thresholds (saved automatically on this device), and live theses that pass those rules today — COHR, CRWV, NCLD, CIBR-style cards with a green **Passes** pill. Change a preset once and this list updates everywhere. |
| 1 | On **Radar**, tap the **NVDA** card. | The Gatekeeper sheet slides up (bottom sheet on mobile, centered modal on desktop) with the **Overview** tab: big `NVDA`, pill **GATE · BLOCKED**, a "Blocked under discipline" card, and the live **Crowd Fade** signal — *Crowd crowded long: 58 traders, net +51. Fade leans short* — on a clean card with the real numbers. |
| 2 | Tap the **Thesis** tab. | The live NVIDIA thesis #7237 with *Must be true*, *Thesis breaks if* (the wrong-if), **The debate** vs the bear counter-thesis, a collapsible **Web check** with citations, and **Backers** — top backers with 30D win rates, scored counts and *Holds / No position* pills. Switch theses with the horizontal chips above the card. |
| 3 | Tap the **Gate** tab. | Big **Blocked** verdict card (e.g. *6 of 7 rules passed*), **Your rules — Saved on this device** (changes apply to every verdict and suggestion), the Discipline / Explorer / Contrarian segmented preset control, **Fine-tune thresholds & toggles** (collapsed sliders + iOS switches), and **Rule checks** — failed rules show their reason and threshold inline; passed rules collapse under *Details*. |
| 4 | Tap **Contrarian**, then **Discipline**. | The verdict recomputes instantly and deterministically: the same live data flips to **Approved** under Contrarian (still requires a live thesis + wrong-if) and back to **Blocked** under Discipline. |
| 5 | Close the sheet (back circle), tap the **Neutral** filter pill, open **COHR** (or CRWV / NCLD), go to the **Gate** tab and tap **Arm Kill-Switch Ticket**. | COHR/CRWV/NCLD are **Approved 7/7** under the default Discipline policy. Arming creates a real paper ticket with a live snapshot and offers **Open Watchbook**. On a Blocked setup you instead see **Log refusal** (appends a `TRAP_BLOCKED` receipt) and **Contrarian override** (requires a ≥ 12-character written reason, logged as `CONTRARIAN_OVERRIDE`). |
| 6 | In **Watchbook**, tap **Sync live** on CRWV, then **Stress-test**. | Sync re-reads Centaur and reports e.g. *Synced live: ARMED · 14/14 backers · 2/2 holding*. Stress-test simulates holding-backed backers exiting and shows a clearly labelled amber card (*live data unchanged*) where the kill-switch fires with the exact trigger wording. **More details** reveals must-be-true, crux, lead backer, price references and request IDs. |
| 7 | Open **Proof Ledger**. Tap a receipt to expand it; scroll to the bottom. | Evidence snapshot + per-rule breakdown + Centaur `requestId`. **Thesis Graveyard** lists real ended theses (`invalidated`, `played_out`, `expired`) with citation links. **Webhook channel** shows the active endpoint, the signing secret as configured, and the verified deliveries (`trade_event.created · Test` plus a real `positioning.crowd_fade.updated`). |
| 8 | Back in the sheet, tap the **share circle** (top right). | A 1200×630 shareable Verdict Card PNG rendered from the same live data and the exact policy you have selected. |

### Option B — from a clean clone (5 minutes)

Requirements: **Node.js 24** and a Centaur API key (new keys get every read scope; webhooks additionally need an active partner account).

```bash
git clone https://github.com/kaelah971/crux-centaur.git
cd crux-centaur
npm ci
cp .env.example .env.local     # then set CENTAUR_API_KEY=your-key
npm test                       # 25 tests, no network needed
npm run dev                    # http://localhost:3000 → landing; /app, /radar, /watchbook, /ledger inside
```

Without any Vercel setup, CRUX stores tickets and ledger entries in `.data/crux-store.json` (gitignored). With a real key the app loads live Centaur data immediately; it **never** falls back to mock data — API errors are shown explicitly.

Other useful commands:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run build       # production build (all data routes are dynamic)
```

---

## How Centaur data drives CRUX

CRUX is not a skin over one endpoint. Every decision fuses several Centaur v2 reads, and removing Centaur removes the product.

| Centaur read | What CRUX uses from it | Where it shows up |
| --- | --- | --- |
| `GET /v2/signals/crowd-fade` | `direction`, `traderCount`, `net`, `fadeDirection`, `averageEntry`, `currentPrice`, `openReturnPercent` | **Exit-Liquidity Trap** classification, signal snapshot, entry-drift reference, deal card |
| `GET /v2/signals/smart-money` | `gap`, `smart.{direction, longs, shorts, eligibleCount, netPercent, openReturnPercent}`, `crowd.{…}` | Leader-vs-crowd divergence cards, trap-side direction, **Smart Money Reversal** kill-switch trigger |
| `GET /v2/signals/early-opportunities` | `traderCount`, `direction`, `movementPercent`, `openReturnPercent` | **Stealth Alpha** classification |
| `GET /v2/signals/specialist-ideas` | `specialists[].{traderId, evaluatedCount, winRatePercent}`, `direction` | Stealth Alpha specialist cluster display |
| `GET /v2/signals/trending` (`windowDays=7`) | `countBefore`, `traderCount`, `delta`, `netNow`, `netBefore` | **Crowded Momentum** classification |
| `GET /v2/theses` (`limit=50`) | Ranked live theses (`side`, `title`, `status`, `importance`, `backerCount`, `wrongIf`, `debate`) | Live Theses browser, per-asset thesis counts, radar tie-ins |
| `GET /v2/assets/{assetId}/theses` | Every live thesis on the selected asset (standard + technical) | Thesis switcher in the inspector |
| `GET /v2/theses/{thesisId}?backerLimit=50` | `thesis` (+ `end`, `debate`), `backers.items[].holding`, `weight`, `contextNote.citations` | Structured thesis view, bull-vs-bear debate, backer integrity snapshot, kill-switch snapshots |
| `GET /v2/traders/stats?traderIds=…` | `summary.timeBasedPerformances.30D.{winRatePercentage, positionsCount, coverage.sampledPositionsCount, sharpeRatio}` + `source.handle/profileUrl` | Lead-backer guardrails with denominators, backer table |
| `GET /v2/assets?assetIds=…` | `symbol`, `name`, `resolvedAssetClass` | Tickers everywhere (signals only return numeric `assetId`s) |
| `GET /v2/theses?state=ended` | Ended theses, `end.reason`, `end.at`, `end.check.citations` | **Thesis Graveyard** post-mortem feed |
| `POST/GET /v2/webhooks`, inbound `thesis.ended` | Endpoint registration, signed deliveries, `thesis.ended` payload | **Webhook channel** panel + automatic kill-switch firing |

---

## Deterministic rules

All decision logic lives in two pure, network-free modules: [`src/lib/crux-engine.ts`](src/lib/crux-engine.ts) and [`src/lib/policy-engine.ts`](src/lib/policy-engine.ts). The browser uses them for instant previews; the server re-runs them from fresh data before it writes a ticket, so the client is never trusted.

### Regime classification (`classifyMarketRegime`)

| Regime | Rule (evaluated in order) | Trap side |
| --- | --- | --- |
| **Exit-Liquidity Trap** | Asset is in **Crowd Fade**, or appears in **Smart Money vs Crowd** with leaders and crowd leaning opposite ways | Crowd's side (or the crowded side of the Crowd Fade) |
| **Stealth Alpha** | Not a trap, and flagged by **Early Opportunities** or **Specialist Ideas** | — |
| **Crowded Momentum** | Not above, and flagged by **Trending (7D)** | — |
| **Neutral Discovery** | None of Centaur's signal views flag the asset (it may still carry live theses) | — |

A trap flag only blocks a thesis **on the crowded side**. A SHORT thesis on an asset where the crowd is crowded long is on the fade side and passes the trap rule — the gate is direction-aware.

### Guardrail policies (`evaluatePolicyGate`)

| Policy | Min 30D win rate | Min scored 30D sample | Max entry drift | Block crowded-side traps | Require wrong-if | Require live thesis | Backer attrition limit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Discipline** (default) | 45% | 20 | +8% | On | On | On | 40% |
| **Explorer** | 35% | 10 | +15% | On | On | On | 40% |
| **Contrarian** | 30% | 10 | +25% | **Off** | On | On | 50% |
| Custom sliders | 20–80% | 0–200 | 0–40% | toggle | toggle | toggle | 10–80% |

Rules evaluated for every setup (each shows actual value, threshold, and a plain-English reason):

1. `DIRECTIONAL_THESIS_CHECK` — the thesis must be a standard `long`/`short` thesis (technical summaries cannot anchor a kill-switch).
2. `EXIT_LIQUIDITY_TRAP_CHECK` — blocks the crowded side of a trap when the filter is on.
3. `LEAD_BACKER_SAMPLE_FLOOR` — the highest-weighted backer must have at least *N* scored 30D positions.
4. `LEAD_BACKER_WIN_RATE_FLOOR` — that backer's 30D win rate must clear your floor (with the denominator on screen).
5. `LEAD_BACKER_SHARPE_FLOOR` — optional (available via API / policy input; `null` by default).
6. `ENTRY_DRIFT_GUARDRAIL` — price movement in the thesis direction since the average open entry, from the asset's live signal snapshot. If no price reference exists, the rule says so instead of pretending the price risk was checked.
7. `THESIS_WRONG_IF_REQUIRED` — a non-empty structured `wrongIf` string is mandatory.
8. `THESIS_LIVE_CHECK` — ends and stale theses are blocked.

Outcomes: **APPROVED** → *Arm Kill-Switch Ticket*; **BLOCKED** → *Log refusal to Proof Ledger*, or a **Contrarian override** that requires a written reason of **≥ 12 characters** and is recorded as `CONTRARIAN_OVERRIDE` with every failed rule attached.

### Kill-switch evaluation (`evaluateKillSwitch`)

| Trigger | What is compared | Result |
| --- | --- | --- |
| **Thesis ended** | Live `thesis.end` non-null (`invalidated`, `target_hit`, `expired`, `played_out`) or `status = "stale"` | `KILL_SWITCH_TRIGGERED` (ended) / `WARNING` (stale) |
| **Backer exodus** | Live `backerCount` vs the count snapshotted at lock; fires at ≥ your attrition limit | `KILL_SWITCH_TRIGGERED` |
| **Holding-backed backers exited** | Backers with `holding != null` at lock vs the live holding set (top 50 counting backers) | `KILL_SWITCH_TRIGGERED` at ≥ limit; `WARNING` below |
| **Smart Money reversal** | Leaders' direction in `/v2/signals/smart-money` turning against a ticket that was aligned (or unflagged) at lock | `KILL_SWITCH_TRIGGERED` |
| **Wrong-if confirmed by user** | Explicit two-click confirmation on a ticket | `KILL_SWITCH_TRIGGERED` + ledger entry |
| **Webhook `thesis.ended`** | Signed Centaur delivery for the ticket's thesis | Auto-fires the ticket + ledger entry |

A fired kill-switch stays fired on that ticket until you close it, so history is never silently rewritten. Closing or confirming manually is appended to the Proof Ledger.

---

## Built against the real v2 contract

This project was deliberately engineered against live responses rather than docs-by-assumption. A few real-world details that shaped the code (useful for other builders):

- **Signal paths are `/v2/signals/*`**, not `/v2/position-intelligence/*`. Responses are nested (`smart.{longs, shorts, eligibleCount, netPercent}`, `crowd.{…}`) and carry only numeric `assetId`s — tickers come from `/v2/assets`.
- **`mustBeTrue` and `wrongIf` are single strings** on a thesis, not arrays. The bull-vs-bear "cruxes" are exposed as one `debate.{id, crux, counterpartIds}` field; the opposing thesis is fetched separately.
- **Backers only exist on the detail read** (`GET /v2/theses/{id}`), and a backer has no `status: OPEN`. It has `holding: {positionId, direction, openedAt} | null`. Many backers support a thesis with a voice or trade view without holding: on NVDA thesis #7237, 38 backers but only 18 hold. CRUX therefore snapshots **both** the backer count and the holding-backed backer IDs — measuring attrition against "all backers must hold" would look like 53% attrition on day zero.
- **Trader track records live under `summary.timeBasedPerformances.30D`** (`winRatePercentage`, `positionsCount`, `coverage.sampledPositionsCount`, `sharpeRatio`), not flat fields. A "specialist" can show 80% win rate in the Specialist Ideas cluster over 5–15 evaluated positions while their full 30D record is 34–49% over 100+ positions — CRUX always labels which sample a number belongs to.
- **Rankings take a `metric`** (`win_rate`, `sharpe_ratio`, …) and no `window` parameter; the window is `timeBasedPerformanceWindow`, default `30D`.
- **Webhooks are partner-scoped and signed.** Registration needs `webhooks.manage` (active partner account). Deliveries carry `Centaur-Signature: t=…,v1=…` (HMAC-SHA256 over `<t>.<raw body>` with the `whsec_…` secret, 300 s tolerance). `thesis.*` events arrive after Centaur's daily run, not in real time — so REST polling ("Sync live") is the primary kill-switch path and webhooks are an accelerant. The receiver verifies against the raw body and passes Centaur's published test vectors.
- **Theses only exist for some assets.** 7 Stealth Alpha and 5 Momentum assets currently have no live thesis, so CRUX shows the signal but refuses to arm a kill-switch without a `wrong-if`. That refusal is a feature.

---

## Architecture

```text
Browser (React 19 client components)
  │  pure engine preview: classifyMarketRegime · evaluatePolicyGate · simulateExodus
  ▼
Next.js 16 App Router (Node runtime, Vercel Functions)
  ├─ Server Components  /  /watchbook  /ledger          live data + store reads
  ├─ Route Handlers     /api/radar  /api/inspect  /api/tickets  /api/tickets/[id]
  │                     /api/ledger  /api/card  /api/webhooks/centaur  /api/webhooks/status
  ├─ src/lib/centaur.ts        server-only Centaur client, typed errors, 15s–5min TTL cache
  ├─ src/lib/hydrate.ts        joins signals + theses + assets + stats into view models
  ├─ src/lib/crux-engine.ts    pure regime classifier, entry drift, kill-switch, ticket builder
  ├─ src/lib/policy-engine.ts  pure guardrail gate + presets + input sanitisation
  ├─ src/lib/webhook-signature.ts  Centaur-Signature verification (raw body, constant time)
  └─ src/lib/store.ts          CRUX store: private Vercel Blob (prod) · JSON file (local)
        │
        ├──► https://api.centaur.io/v2   (x-api-key header, server-only)
        └──► Vercel Blob  crux/state.json  { tickets, ledger, webhookEvents }
```

**Security & trust boundaries**

- `CENTAUR_API_KEY`, `CENTAUR_WEBHOOK_SECRET`, `BLOB_READ_WRITE_TOKEN` are server-side only — no `NEXT_PUBLIC_` secret exists. `src/lib/centaur.ts` and `src/lib/store.ts` import `server-only`.
- Thesis text, titles, statements and context notes come from untrusted social posts and web checks; they are rendered **only as React text nodes** (never `dangerouslySetInnerHTML`), and the engines evaluate structured fields rather than feeding raw posts to an LLM.
- `POST /api/tickets` and `POST /api/tickets/[id]` never trust the browser's preview: they re-hydrate live evidence and re-run the pure gate server-side, sanitise every policy field and clamp it to a safe range.
- The webhook receiver verifies the signature on the raw body before parsing, rejects stale timestamps (> 300 s), deduplicates on event `id`, and caps the stored log at 50 entries. Webhook registration is an operator script, not a public button.

**Persistence** — production uses a private Vercel Blob store (`BLOB_READ_WRITE_TOKEN` automatically injected by the linked store); local development uses `.data/crux-store.json`. A process-local mutex serialises read-modify-write cycles inside one instance.

---

## Honest limitations

- **Paper tickets only.** CRUX never places orders, custodies funds or touches exchanges. A ticket is a monitored watch with an audit trail.
- **Post-announcement public data.** Centaur measures public positioning and fixed-window (`1D`, `7D`, `30D`) post-announcement returns, not private order books or realised PnL.
- **30D is the gate's window.** The lead-backer guardrails use the 30D time-based performance sample. An optional Sharpe floor exists in the engine but is off by default.
- **Entry drift needs a price reference.** Drift is computed from the average open entry and current price in the asset's live signal snapshot (Crowd Fade → Early Opportunities → Specialist Ideas → Trending → Smart Money). Assets outside every signal view show *"no price reference — drift check skipped"* rather than a fabricated number.
- **Holding snapshots use the top 50 counting backers** returned by `GET /v2/theses/{id}?backerLimit=50` (Centaur's maximum).
- **Webhooks are partner-scoped and daily for theses.** `thesis.ended` events arrive after Centaur's daily run; "Sync live" uses REST and works without webhook access. The live deployment's endpoint is registered and its receiver is verified, but a real `thesis.ended` is naturally rare in a day.
- **Synthetic stress tests are labelled.** The Watchbook's stress-test button computes a what-if exodus locally and never writes to the store or claims live status.
- **Public demo, shared state.** Anyone visiting the live deployment shares one Watchbook and Proof Ledger. For a production multi-user build you would add authentication and per-user stores (the store interface is one file).
- **No rate-limit layer in front of the public API routes.** Centaur reads are cached in-memory for 15 s–5 min and a single inspect hydration batches up to 50 backers into one `/traders/stats` call, but a hostile actor could still spend the demo key's allowance. Put the app behind auth or an edge rate limit before heavy traffic.

---

## Local development

```bash
# 1. Install (Node 24)
npm ci

# 2. Configure
cp .env.example .env.local
#   CENTAUR_API_KEY=your-key
#   CRUX_STORE_DRIVER=file        # optional; local file store is the default without a Blob token

# 3. Run
npm run dev          # http://localhost:3000
npm test             # 25 unit tests (Vitest)
npm run typecheck
npm run lint
npm run build && npm start
```

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `CENTAUR_API_KEY` | yes | Centaur API v2 key. Server-only. |
| `CENTAUR_DATA_MODE` | no | `live` (default). There is no mock mode: API errors are surfaced, never faked. |
| `BLOB_READ_WRITE_TOKEN` | production | Private Vercel Blob token. When present, tickets/ledger/webhook log persist to Blob. |
| `CRUX_STORE_DRIVER` | no | `blob` or `file` to force a store driver; default picks Blob if the token exists, else file. |
| `CRUX_STORE_PATH` | no | Override local JSON path (default `.data/crux-store.json`). |
| `CENTAUR_WEBHOOK_SECRET` | for webhooks | `whsec_…` signing secret (comma-separate during rotation). Enables signature verification in `/api/webhooks/centaur`. |

---

## API routes

| Route | Method | What it does |
| --- | --- | --- |
| `/api/radar` | `GET` | Hydrated radar: classified assets, live theses, asset map, degraded-source notices. |
| `/api/inspect?assetId=&thesisId=` | `GET` | Gatekeeper bundle: signals, regime, asset theses, selected thesis detail, backers + 30D stats, debate counterpart, gate evidence, request IDs. |
| `/api/tickets` | `GET` | Stored tickets (newest first) + ledger stats. |
| `/api/tickets` | `POST` | `{ intent: "refuse" \| "arm", assetId, thesisId, policy, overrideReason? }`. Re-hydrates and re-evaluates server-side. Blocked arm without a ≥12-char override returns `422` and logs `TRAP_BLOCKED`. Success returns `201` with the ticket and ledger entry. |
| `/api/tickets/[id]` | `POST` | `{ action: "sync" \| "close" \| "manual_wrong_if" }`. `sync` re-reads the thesis live + Smart Money direction, evaluates the kill-switch, updates the ticket and logs `KILL_SWITCH_FIRED` on transition. |
| `/api/ledger` | `GET` | Ledger entries (newest first) + stats. |
| `/api/suggest` | `POST` | Rule-aware suggestions: `{ policy }` → pre-filters live theses per policy (`pickSuggestionCandidates`), hydrates candidates with cacheable reads, runs the real gate and returns the passing ones ("Matched to your rules"; 60s server cache per policy). |
| `/api/card?assetId=&thesisId=&preset=…` | `GET` | 1200×630 PNG Verdict Card (`next/og` ImageResponse) evaluated with the supplied policy parameters. |
| `/api/webhooks/centaur` | `POST` | Signed Centaur webhook receiver (`Centaur-Signature`, raw body). Auto-fires matching tickets on `thesis.ended`; logs verified deliveries. |
| `/api/webhooks/status` | `GET` | Webhook management availability, registered endpoints, receiver-secret status, recent verified deliveries. |

---

## Webhook operations (operator scripts)

The repo ships two small operator scripts (never called from the browser):

```bash
# Inspect the CRUX store (uses .env.local; pass CRUX_STORE_DRIVER=blob to target Vercel Blob)
node --env-file=.env.local --conditions=react-server --import tsx scripts/init-state.mts
# Reset to an empty store
node --env-file=.env.local --conditions=react-server --import tsx scripts/init-state.mts --reset

# Webhooks (key needs webhooks.manage — active partner account)
node --env-file=.env.local scripts/register-webhook.mjs --list
node --env-file=.env.local scripts/register-webhook.mjs https://<domain>/api/webhooks/centaur
#   → prints the endpoint id/status/events and writes the one-time signing secret to .webhook-secret
# Add that value to Vercel as CENTAUR_WEBHOOK_SECRET, redeploy, then:
node --env-file=.env.local scripts/register-webhook.mjs --test https://<domain>/api/webhooks/centaur
```

The live deployment's endpoint `https://crux-centaur.vercel.app/api/webhooks/centaur` is registered as `ACTIVE` (schema v2; events `thesis.ended`, `positioning.smart_money.updated`, `positioning.crowd_fade.updated`). Centaur's own delivery log shows two deliveries, both `SUCCEEDED` on the first attempt with HTTP `200`:

- `trade_event.created` — the signed test delivery (`test: true`)
- `positioning.crowd_fade.updated` — a real positioning-view update delivered by Centaur because the Crowd Fade top 10 changed

Both were verified on the raw body by `/api/webhooks/centaur` and are visible in the Proof Ledger's webhook panel. The live demo also carries real receipts from setup: two refused traps (NVDA, BTC) and two approved, armed tickets (CRWV, COHR).

---

## Tests

`npm test` runs 28 deterministic Vitest tests in [`src/tests/engines.test.ts`](src/tests/engines.test.ts):

- regime classification (Crowd Fade trap, leader-vs-crowd divergence trap side, Stealth Alpha, trap priority on overlap, Momentum, Neutral)
- directional entry drift + reference selection
- policy gate approvals, direction-aware trap blocking, Contrarian flip, sample/win-rate floors with denominators, drift/missing wrong-if/ended/stale/technical blocks, optional Sharpe floor, input sanitisation
- ticket snapshot semantics (38-like backer sets vs holding sets), kill-switch firing on thesis end, backer exodus, holding-backed exits, Smart Money reversal (and non-firing for override tickets), manual wrong-if, stale/missing states, closed/triggered idempotency, simulated exodus purity
- rule-aware suggestion pre-filter (`pickSuggestionCandidates`): skips crowded-side trap theses when the trap filter is on, allows the fade side, includes trap-side theses under Contrarian, keeps one candidate per asset and honours the live-thesis / wrong-if rules and candidate cap
- ledger stats and Centaur's published webhook signature test vectors (valid, modified body, wrong secret, stale timestamp, missing header)

---

## Demo & submission assets

- **2-minute demo recording script:** [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- **X post & submission copy:** [`docs/X_POST.md`](docs/X_POST.md)

Built for the **Centaur Builder Challenge** (submissions close Dec 16, 2026, 23:59 UTC). Centaur API v2 is the sole data source; all product logic, UI, copy and tests in this repository were written for this submission.
