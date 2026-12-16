# CRUX — Don't just copy the call. Know what kills it.

**The permission layer for social trades.** CRUX turns a one-sentence belief into a live, structured Centaur thesis, shows who actually holds the position, runs it through your saved guardrails, and arms a paper kill-switch on the thesis' own wrong-if.

Built live on **Centaur API v2** for the [Centaur Builder Challenge](https://www.centaur.io/campaigns/builder-challenge).

- **Live app:** https://crux-centaur.vercel.app
- **Repo:** https://github.com/kaelah971/crux-centaur
- **Stack:** Next.js 16.5 (App Router) · TypeScript strict · Tailwind CSS v4 · Vitest · Vercel Functions + private Vercel Blob
- **Tests:** 35 passing (`npm test`) — deterministic engines, policy gate, kill-switch, saved-rule suggestion pre-filter, belief-to-thesis matcher and Centaur webhook signature vectors

![CRUX landing page](docs/screenshots/00-landing.png)

---

## The 2026 structural overhaul

CRUX was rebuilt from the ground up as a belief-first trading workflow — not a one-page radar.

| Before | Now |
| --- | --- |
| Light iOS-style screens; Home, Radar, Watchbook and Ledger as separate destinations | White / pale-lavender **Hence-inspired** UI with CRUX's original **#5b48f5 violet** brand accents, hairline panels and a five-tab information architecture |
| No onboarding; empty states with nowhere to start | **Two-path onboarding**: *Tune it to me* (markets → narratives → belief → X import) or *I know my way* (neutral feed) |
| Tickers were the only entry point | **Belief → live thesis** via a deterministic matching engine and `/api/belief` |
| Fake social profiles would need scraping | **Real X account import** powered by Centaur's tracked trader directory (`/traders`, `/traders/stats`, `/theses?traderId=`) |
| Radar list + hidden sheet | **Terminal**: ticker strip, live universe, what Centaur sees, top thesis, and the Gatekeeper sheet |
| Watchbook / Ledger off the tab bar | **Portfolio** re-homes everything: Paper book, Watchlist (matched to your rules), Rules and Proof ledger |
| Rules saved but buried | Rules are first-class: visible in the sidebar, tunable in Portfolio → Rules, and they drive every verdict and matched idea |

Old routes still work as forwards: `/radar` → `/terminal` (preserving `asset` / `thesis` deep links), `/watchbook` → `/portfolio?tab=paper`, `/ledger` → `/portfolio?tab=ledger`.

### Five tabs, one continuous loop

| Tab | Route | What it does |
| --- | --- | --- |
| **Home** | `/app` | Greeting, universe chips, a live market pulse built from real Centaur open returns, *Daily recap*, latest thesis cards, theme distribution, *Get started* checklist and the saved-rules card |
| **Theses** | `/theses` | *Discover* (What do you believe? composer, idea of the day, topic tabs, live thesis cards) and *My theses* (All / Saved / Created / Following / Paper / Archived) |
| **Search** | `/search` | One search across live assets, structured theses, themes and tracked X traders; searching a trader opens their real profile preview |
| **Terminal** | `/terminal` | Ticker strip, universe browser, asset header with real reference metrics, *What Centaur sees* (five live signal views), top thesis with must-be-true & wrong-if, and the Gatekeeper sheet |
| **Portfolio** | `/portfolio` | *Paper book* (armed kill-switch tickets), *Watchlist* (saved assets/theses + live "Matched to your rules"), *Rules* (presets, fine-tune, reset, universe, X account) and *Proof ledger* (receipts, Graveyard, webhooks) |

On desktop the five destinations live in a collapsible left sidebar; on mobile they are a floating bottom bar with **Search** as the raised centre action — the same spatial model as the reference app.

### Onboarding that actually sets the product up

![Onboarding](docs/screenshots/16-onboarding-start.png)

1. **How do you want to start?** — *Tune it to me* (~60 seconds) or *I know my way* (neutral feed, straight to Home).
2. **Where do you play?** — multi-select from the asset classes live in Centaur: Stocks, Crypto, ETFs & indices, Commodities.
3. **What do you believe in?** — narratives derived from live thesis categories: AI & compute, Crypto & liquidity, Macro & rates, Valuation & earnings, Flow & positioning, Sector themes.
4. **What do you believe?** — one sentence, e.g. *"AI capex keeps running hot into 2027"*. CRUX calls `/api/belief` and shows a **Starter read**: the closest live theses, the claim, the statement, the wrong-if and the shared terms. The premise is seeded into *My theses → Created* and the closest live thesis is followed.
5. **Connect your X** (optional) — enter `@KillaXBT`, `@aleabitoreddit` or `@CryptoMichNL`, preview the real tracked profile and its 30D stats / live theses, then Import or *Not me*.
6. **Your universe is ready** — summary of mode, markets, narratives, first thesis and X account. Everything is retunable later from the profile pill or Portfolio → Rules.

Profile, saved/followed theses, watchlist, created premises and onboarding choices live in `localStorage` (`crux.app.v1`). Rules live in `crux.rules.v1`. No account, no wallet, no server-side profile database.

### Belief → live thesis, deterministically

`src/lib/belief-engine.ts` is a pure, network-free matcher:

- tokenises the sentence (conservative plural-only stemmer, hyphen-aware `re-rate` → `rerate`),
- maps financial concepts such as *rate cuts* → rates/macro, *AI capex* → AI/compute, *leverage flush* → crypto/liquidity, while excluding ambiguous words from the thesis side so "growth rate" is not mistaken for a Fed thesis,
- scores title, statement, must-be-true/wrong-if, category/horizon, asset name and explicit ticker mentions,
- uses selected onboarding narratives/markets only as a light prior,
- returns `strong` / `related` / `loose` matches plus the terms that actually overlapped.

Pure and unit-tested: identical inputs always produce identical ranking. The API route evaluates the 50 live Centaur theses and returns the top matches; gibberish with no context returns **zero** matches rather than inventing one.

### Real X import, no scraping, no fake profiles

When you enter an X handle, CRUX calls its own `/api/x/lookup` route, which:

1. searches Centaur's live trader directory (`GET /v2/traders?search=<handle>`),
2. requires an exact, case-insensitive handle match on an X account (otherwise returns an honest "not tracked yet" message),
3. fetches `GET /v2/traders/stats?traderIds=…` for the 30D win rate, scored sample and coverage,
4. fetches `GET /v2/theses?traderId=…` and resolves asset symbols for the live theses that account backs.

Importing adds the tracked account to your on-device profile and follows its live theses. Search uses `/api/x/search` for type-ahead profile results. There is no X login, no posting, no DMs and no scraped bio.

---

## Screens

| Home `/app` | Daily recap | Theses — Discover | My theses |
| --- | --- | --- | --- |
| ![Home](docs/screenshots/01-home-desktop.png) | ![Daily recap](docs/screenshots/02-home-daily-recap.png) | ![Theses Discover](docs/screenshots/03-theses-discover.png) | ![My theses](docs/screenshots/04-theses-my.png) |
| **Search** | **Terminal** | **Gatekeeper — Overview** | **Gatekeeper — Thesis** |
| ![Search](docs/screenshots/05-search.png) | ![Terminal](docs/screenshots/06-terminal-desktop.png) | ![Overview tab](docs/screenshots/07-gate-overview.png) | ![Thesis tab](docs/screenshots/08-gate-thesis.png) |
| **Gatekeeper — Gate** | **Portfolio — Paper book** | **Paper ticket** | **Watchlist — matched to your rules** |
| ![Gate tab](docs/screenshots/09-gate-gate.png) | ![Paper book](docs/screenshots/10-portfolio-paper.png) | ![Paper ticket](docs/screenshots/11-portfolio-paper-ticket.png) | ![Matched to rules](docs/screenshots/12-portfolio-watchlist.png) |
| **Rules** | **Proof ledger** | **Thesis Graveyard** | **Onboarding — belief → Starter read** |
| ![Rules](docs/screenshots/13-portfolio-rules.png) | ![Proof ledger](docs/screenshots/14-portfolio-ledger.png) | ![Graveyard](docs/screenshots/15-graveyard.png) | ![Starter read](docs/screenshots/17-onboarding-belief.png) |

| Onboarding — connect X | Onboarding — finish | Mobile — Home | Mobile — Theses |
| --- | --- | --- | --- |
| ![Connect X](docs/screenshots/18-onboarding-x.png) | ![Finish](docs/screenshots/19-onboarding-finish.png) | ![Mobile Home](docs/screenshots/20-mobile-home.png) | ![Mobile Theses](docs/screenshots/21-mobile-theses.png) |
| **Mobile — Terminal** | **Mobile — Gatekeeper** | **Mobile — Watchlist** | **Mobile — Onboarding** |
| ![Mobile Terminal](docs/screenshots/22-mobile-terminal.png) | ![Mobile Gate](docs/screenshots/23-mobile-gate.png) | ![Mobile Watchlist](docs/screenshots/24-mobile-watchlist.png) | ![Mobile onboarding](docs/screenshots/26-mobile-onboarding.png) |

> Screenshots were captured on **Dec 16, 2026** from the production deployment using a demo on-device profile (Centaur-tracked X account `@KillaXBT`, real live Centaur data). The live tape changes continuously, so numbers will differ. The landing page (`docs/screenshots/00-landing.png`) is static and makes zero API calls.

---

## 3-minute judge walkthrough (live deployment)

Open **https://crux-centaur.vercel.app**. The landing page is static marketing only (no sidebar, no tab bar, no live API calls); **Open app** leads to `/app`.

### 1. Onboard in 30 seconds (or skip)

First visit opens **How do you want to start?** (localStorage is empty). Pick either path:

- **Tune it to me** → select *Stocks* + *Crypto* → *AI & compute* + *Crypto & liquidity* → type **"AI capex keeps running hot into 2027"** → **Show the trade** → the Starter read maps it to live Centaur theses (e.g. ARTY / NVDA / memory theses), shows the overlap and wrong-if. **Continue** → **Connect your X** → type `KillaXBT` → **Import** (real tracked profile, 244.1K followers, 54.9% 30D win rate over 71 scored positions, 6 live theses) → **Continue** → **Enter CRUX**.
- **I know my way** → lands on Home immediately with a neutral feed. You can retune later from the profile pill → *Retune interests & belief*.

On mobile, the profile pill is top-right; on desktop it is the row at the bottom of the sidebar. To replay onboarding on the same browser, use the profile pill → *Retune interests & belief*.

### 2. Home reads the tape, not a mock

1. **Home** (`/app`): greeting, universe chips (*For you* when tuned, *All markets*, Stocks, Crypto, ETFs & indices, Commodities), and the **market pulse** card.
2. The pulse headline and the diverging-bar chart are computed from the live snapshot: open return since average entry for the ten largest crowded setups. Copy states the exact sample size and average; green = in profit, coral = underwater; it never claims to be a price forecast.
3. Open **Daily recap** for the three-point generated brief, the top traps list and the thesis desk.
4. Right rail: **Get started** checklist (Connect X, State a belief, Arm a paper ticket, Tune your rules — each derived from real state), **Live theses** theme distribution, **Your permission layer** summary and the Graveyard shortcut.

### 3. Theses: belief → thesis, and My theses

5. Open **Theses** (`/theses`). In **Discover**, type a sentence in *What do you believe?* and press Enter — the global belief sheet maps it to live theses with shared terms and wrong-if. Example: *"memory demand outruns supply for years"* → DRAM / MU / memory-related theses.
6. The **Idea of the day** card is the highest-importance live thesis; it shows must-be-true and wrong-if side by side. Use the topic pills to filter, and **Start with this idea** to follow a thesis and jump to its Terminal.
7. Switch to **My theses**: All / Saved / Created / Following / Paper / Archived. Your written premise appears under Created with its closest live match; every tab has a real empty state and all actions persist in `localStorage` (`crux.app.v1`).

### 4. Search across the universe

8. Open **Search** (`/search`). Type a ticker/theme like `memory` for live assets and theses. Type `Killa` (or `Serenity`) under *X traders* to find tracked X accounts; clicking **Preview** opens the real Centaur profile card with 30D performance and live theses — the same Import flow as onboarding.

### 5. Terminal and the Gatekeeper sheet

9. Open **Terminal** (`/terminal`, or just tap Search and back). The ticker strip shows the largest live open returns; the left **Universe** panel filters All / Traps / Stealth / Momentum / Neutral and searches tickers or thesis titles.
10. Select an asset (first load is typically a trapped asset such as **BTC**). The header shows the regime, real reference metrics (open return, crowd, leaders, live theses), a live quote / average entry when Centaur provides one, and **Read thesis** / **Open gate**.
11. **What Centaur sees** lists only the live views that flagged the asset: Crowd Fade, Leaders vs crowd, Early opportunity, Specialist ideas, Trending 7D. **Top live thesis** shows claim, statement, must-be-true and wrong-if.
12. Tap **Open gate** (or **Open Gatekeeper**). The sheet opens directly on the **Gate** tab:
    - BTC is typically **BLOCKED** under the saved **Discipline** policy (e.g. 5/7 rules passed, with the *Exit-liquidity & crowd alignment* and *Lead backer — 30D win rate* reasons shown inline).
    - Tap **Contrarian**: the same live data recomputes instantly and the trap rule is disabled, so the verdict can flip to Approved. Flip back to **Discipline** to see it block again.
    - **Overview** explains why the asset is flagged. **Thesis** shows the debate counter-thesis, must-be-true, wrong-if, web-check citations and the **Backer integrity** table (who holds a position vs who only voiced support, with 30D win rate and scored sample).
13. Approved ideas can be armed right there: **Arm Kill-Switch Ticket** writes a paper ticket and logs a receipt. Blocked ideas offer **Log refusal** (receipt) or **Contrarian override** (requires a written reason of at least 12 characters and is logged as `CONTRARIAN_OVERRIDE`).
14. The share circle opens a 1200×630 verdict card (`/api/card`) rendered from the same live bundle and saved policy.

### 6. Portfolio: paper book, matched rules, saved rules, receipts

15. **Portfolio → Paper book** (`/portfolio?tab=paper`): production currently has **2 armed paper tickets** — COHR (12/12 backers, 4/4 holding) and CRWV (14/14 backers, 2/2 holding). Each shows its wrong-if, backer integrity bars and actions: **Sync live** (re-reads Centaur and moves `ARMED → WARNING → KILL_SWITCH_TRIGGERED`), **Stress-test** (clearly labelled deterministic what-if exodus), **Wrong-if hit** (two-tap confirm), **Close**, and *More details* (must-be-true, crux, lead backer, prices, request IDs). **Paper tickets only — CRUX never places orders.**
16. **Portfolio → Watchlist** (`/portfolio?tab=watchlist`): the **Matched to your rules** section calls `/api/suggest` with your saved policy. Under Discipline it evaluates 9 live candidates and shows **4 passing** — CRWV, CIBR, NCLD, COHR — each with lead backer, 30D win rate and scored sample, and an **Open gate** button that deep-links straight into that thesis on the Terminal Gate tab. Saved assets and saved/following theses appear below.
17. Change a preset in **Rules**, then return to Watchlist: *Matched to your rules* refetches with the new policy and the list/count updates (e.g. Explorer loosens the sample and win-rate floors). Rules are saved automatically on the device, and the server re-runs them from fresh evidence before any ticket is armed.
18. **Portfolio → Rules** (`/portfolio?tab=rules`): Discipline / Explorer / Contrarian presets, collapsible fine-tune sliders and toggles, *Reset to Discipline*, your tuned universe, connected X account, and an explanation of how rules drive gates, matched ideas and kill-switches.
19. **Portfolio → Proof ledger** (`/portfolio?tab=ledger`): summary tiles, filterable expandable receipts (evidence snapshot, rule breakdown, sources, Centaur request IDs), the **Thesis Graveyard** (real recently ended theses with citations) and the **Webhook channel** (live endpoint registered with Centaur, verified signed deliveries including a real `positioning.crowd_fade.updated` event).

---

## How Centaur API v2 drives CRUX

| Centaur read | What CRUX uses | Where it appears |
| --- | --- | --- |
| `GET /v2/signals/crowd-fade` | Crowded direction, trader count, net, average entry, live price, open return, fade direction | Trap classification, Home pulse bars, Terminal metrics, Gatekeeper Overview |
| `GET /v2/signals/smart-money` | Leader vs crowd direction, gap, eligible counts, long/short mix, open return | Leader divergence cards, trap side, Smart Money Reversal trigger |
| `GET /v2/signals/early-opportunities` | Trader count, direction, movement %, open return | Stealth Alpha classification, Signal profile |
| `GET /v2/signals/specialist-ideas` | Specialist count, direction, per-specialist win rate, open return | Stealth Alpha, Signal profile |
| `GET /v2/signals/trending?windowDays=7` | Trader count before/now, delta, net now/before, open return | Crowded Momentum, Signal profile |
| `GET /v2/theses?limit=50` | Ranked live theses: claim, statement, category, horizon, must-be-true, wrong-if, debate | Belief matcher, Theses hub, Home, Search, Terminal, Gatekeeper |
| `GET /v2/theses?traderId=…&limit=…` | Live theses backed by a tracked X account | X connect preview and import |
| `GET /v2/theses?state=ended` | Ended theses with end reason + citations | Thesis Graveyard |
| `GET /v2/theses/{id}?backerLimit=50` | Debate counterpart, context note/citations, backers, holding positions, thesis reasons | Gatekeeper Thesis tab, backer integrity, kill-switch evidence |
| `GET /v2/traders?search=…` | Public tracked trader directory (X handle, display name, avatar, audience) | X lookup and X search — never guessed |
| `GET /v2/traders/stats?traderIds=…` | 30D win rate, positions count, scored sample, coverage, Sharpe, median return | Gate rules, backer table, X profile preview, matched ideas |
| `GET /v2/assets?assetIds=…` | Ticker symbols, names, resolved asset classes | Everywhere tickers or market filters appear |
| `POST/GET /v2/webhooks` + inbound `thesis.ended` / `positioning.*` | Endpoint registration, signed deliveries, automatic kill-switch firing | Webhook channel panel, immediate ticket sync |

All reads go through the server-only client in `src/lib/centaur.ts` (key never reaches the browser; TTL cache + Next Data Cache). If Centaur is unavailable, CRUX shows an explicit error and **never falls back to mock data**.

### New API routes in this overhaul

| Route | Purpose |
| --- | --- |
| `POST /api/belief` | Deterministic belief → live thesis matching (`src/lib/belief-engine.ts`) |
| `GET /api/x/lookup?handle=` | Exact tracked X account lookup: profile, 30D stats, live theses it backs |
| `GET /api/x/search?q=` | Tracked X account search for the Search tab |
| Existing `GET /api/radar`, `GET /api/inspect`, `POST /api/suggest`, `POST/GET /api/tickets`, `GET /api/ledger`, `GET /api/card`, `POST/GET /api/webhooks/*` | Unchanged contracts, re-used by the new shell |

---

## Deterministic engines

All decision logic lives in pure, network-free modules: [`src/lib/crux-engine.ts`](src/lib/crux-engine.ts), [`src/lib/policy-engine.ts`](src/lib/policy-engine.ts) and [`src/lib/belief-engine.ts`](src/lib/belief-engine.ts). The browser uses them for instant previews; the server re-runs the gate from fresh Centaur data before writing a ticket, so the client is never trusted.

### Guardrail policies

| Policy | Min 30D win rate | Min scored 30D sample | Max entry drift | Block crowded-side traps | Require wrong-if | Require live thesis | Backer attrition limit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Discipline** (default) | 45% | 20 | +8% | On | On | On | 40% |
| **Explorer** | 35% | 10 | +15% | On | On | On | 40% |
| **Contrarian** | 30% | 10 | +25% | **Off** | On | On | 50% |
| Custom sliders | 20–80% | 0–200 | 0–40% | toggle | toggle | toggle | 10–80% |

Rules evaluated for every setup (each shows actual value, threshold and a plain-English reason):

1. `DIRECTIONAL_THESIS_CHECK` — anchor must be a standard long/short thesis.
2. `EXIT_LIQUIDITY_TRAP_CHECK` — blocks the crowded side of a trap when enabled (Contrarian turns this off).
3. `LEAD_BACKER_SAMPLE_FLOOR` — highest-weighted backer needs at least *N* scored 30D positions.
4. `LEAD_BACKER_WIN_RATE_FLOOR` — that backer's 30D win rate must clear your floor (denominator shown).
5. `LEAD_BACKER_SHARPE_FLOOR` — optional (available via policy input; `null` by default).
6. `ENTRY_DRIFT_GUARDRAIL` — price movement in the thesis direction since average entry; says so honestly when no reference exists.
7. `THESIS_WRONG_IF_REQUIRED` — non-empty structured `wrongIf`.
8. `THESIS_LIVE_CHECK` — ended/stale theses are blocked.

Outcomes: **APPROVED → Arm Kill-Switch Ticket**; **BLOCKED → Log refusal** or **Contrarian override** (≥ 12-character reason, logged with failed rules). Saved rules in `localStorage` drive verdicts and the Watchlist's *Matched to your rules* pre-filter (`pickSuggestionCandidates` + `/api/suggest`).

### Kill-switch evaluation

Tickets snapshot the initial backer and holding-backed backer cohorts, price reference and policy (including your `maxBackerAttritionPct`). `Sync live` re-reads the thesis detail, backer holdings and smart-money direction, then moves `ARMED → WARNING → KILL_SWITCH_TRIGGERED` when:

- the thesis ended (`invalidated`, `played_out`, `expired`, others) or became stale,
- a merged/superseded thesis id is observed,
- backer attrition exceeds your saved limit,
- holding-backed backers exit beyond your limit (leaders-only exodus is called out),
- the smart-money direction flips against the thesis,
- you confirm the wrong-if by hand (two-step),
- or a verified Centaur webhook (`thesis.ended`, `positioning.smart_money.updated`, `positioning.crowd_fade.updated`) matches an armed ticket.

The webhook endpoint `/api/webhooks/centaur` verifies the raw-body HMAC-SHA256 signature with `CENTAUR_WEBHOOK_SECRET` against Centaur's published vectors and records verified deliveries.

---

## Running locally

Requirements: **Node.js 24** and a Centaur API key (new keys get every read scope; webhooks additionally need an active partner account).

```bash
git clone https://github.com/kaelah971/crux-centaur.git
cd crux-centaur
npm ci
cp .env.example .env.local     # then set CENTAUR_API_KEY=your-key
npm test                       # 35 tests, no network needed
npm run dev                    # http://localhost:3000
```

Without any Vercel setup, CRUX stores paper tickets and ledger entries in `.data/crux-store.json` (gitignored). With a real key the app loads live Centaur data immediately; API errors are shown explicitly.

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run build       # production build (all data routes are dynamic; landing is static)
```

Optional server environment for the full production behaviour: `CENTAUR_WEBHOOK_SECRET` (signature verification), `BLOB_READ_WRITE_TOKEN` (Vercel Blob store; set `CRUX_STORE_DRIVER=file` locally to use `.data/crux-store.json`, or `CRUX_STORE_PATH` to move that file).

### Resetting your on-device demo state

Profile/onboarding memory lives in `localStorage` under `crux.app.v1`; rules live under `crux.rules.v1`. To replay first-run onboarding, open the profile pill → **Retune interests & belief**, or clear site data for the deployment. No server state is touched.

---

## Limits & honesty

- **Paper tickets only.** CRUX places no orders and holds no funds; "arming" and "firing" are deterministic alerts and audit records.
- **No fake data.** If Centaur fails, the app shows an explicit error state; missing price references display `—` with an explanation instead of an invented number.
- **Charts are labelled derived views.** Home shows real open return since average entry across live crowded setups; Terminal's *Signal profile* bars normalise each Centaur view's own live input. Neither is a historical price chart.
- **X import is limited to Centaur's tracked directory.** A handle that is not tracked returns an honest 404-style message; bios and recent posts are not invented.
- **Social sentiment samples are small.** Backer counts and scored 30D samples are shown with denominators everywhere; 9 evaluated candidates feeding 4 matched ideas is a feature of the strict policy, not a bug.
- **On-device memory.** Profile, saved theses, watchlist and created premises are browser-local by design (no account system). Paper tickets, receipts and webhook events are server-stored (Blob in production, local file in dev).

---

## Repository map

| Path | Role |
| --- | --- |
| `src/app/page.tsx` | Static landing page (zero API calls; all CTAs → `/app`) |
| `src/app/(shell)/layout.tsx`, `src/components/AppShell.tsx` | Persistent app shell: desktop sidebar, mobile top bar + 5-tab bar with raised Search, onboarding gate, global sheets, toasts |
| `src/components/app/Onboarding.tsx` | Two-path onboarding + Starter read + X connect step + summary |
| `src/components/app/HomeClient.tsx` | Home pulse, recap, themes, checklist, paper preview |
| `src/components/app/ThesesClient.tsx`, `ThesisCard.tsx` | Discover / My theses, premise & paper ticket cards, thesis cards |
| `src/components/app/TerminalClient.tsx` | Terminal, universe panel, signal profile, Gatekeeper launch & deep links |
| `src/components/app/SearchClient.tsx` | Search across assets, theses, X traders |
| `src/components/app/PortfolioClient.tsx`, `XConnect.tsx`, `NewThesisSheet.tsx` | Portfolio tabs, real X lookup/import panel, global belief sheet |
| `src/components/InspectorSheet.tsx`, `WatchbookClient.tsx`, `LedgerClient.tsx`, `GuardrailControls.tsx` | Gatekeeper sheet, paper book, proof ledger/graveyard/webhooks, guardrail controls (re-homed into the white/violet theme) |
| `src/lib/belief-engine.ts`, `thesis-view.ts`, `feed.ts` | Pure belief matcher, client-safe topic/market helpers, server-side pulse/recap view models |
| `src/lib/app-store.ts`, `rules-store.ts`, `checklist.ts`, `ui-store.ts`, `toast-store.ts` | Local-first profile/saved memory, saved rules, checklist, overlays, toasts |
| `src/lib/centaur.ts`, `hydrate.ts`, `crux-engine.ts`, `policy-engine.ts`, `store.ts`, `ledger.ts`, `webhook-signature.ts`, `webhook-status.ts` | Server Centaur client/hydration and deterministic domain engines |
| `src/app/api/*` | Radar, inspect, suggest, tickets, ledger, card, belief, X lookup/search, webhooks |
| `src/tests/*` | 35 Vitest tests (engines + belief matcher + webhook vectors) |
| `docs/DEMO_SCRIPT.md`, `docs/X_POST.md` | Recording script and submission copy |

---

## Demo & submission

- **Demo script:** [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- **X post copy:** [`docs/X_POST.md`](docs/X_POST.md)
- **Live app:** https://crux-centaur.vercel.app

Built for the Centaur Builder Challenge — **Dec 16, 2026**.
