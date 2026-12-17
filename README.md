<div align="center">

# CRUX

### One belief in. One checked trade out.

CRUX is the **permission layer for agentic social trades**, built on Centaur API v2. Say what you believe. Get one recommended trade — side, asset, why, what proves it wrong, and whether your rules allow it. Agents can ask the same question through one API call. Paper only: no orders, no custody, no invented data.

<p>
  <a href="https://crux-centaur.vercel.app"><img alt="Open the app in your browser" src="https://img.shields.io/badge/OPEN%20APP-IN%20BROWSER-5B48F5?style=for-the-badge&labelColor=17142B"></a>
  <a href="https://crux-centaur.vercel.app/api/guard"><img alt="Live API docs" src="https://img.shields.io/badge/API-LIVE%20DOCS-0A8F68?style=for-the-badge&labelColor=17142B"></a>
  <a href="https://nextjs.org"><img alt="Next.js 16" src="https://img.shields.io/badge/NEXT.JS-16-2A2E34?style=for-the-badge&logo=nextdotjs&logoColor=B9AFFF&labelColor=17142B"></a>
  <a href="https://www.typescriptlang.org"><img alt="TypeScript 5" src="https://img.shields.io/badge/TYPESCRIPT-5-2A2E34?style=for-the-badge&logo=typescript&logoColor=5B9BFF&labelColor=17142B"></a>
  <a href="https://tailwindcss.com"><img alt="Tailwind CSS 4" src="https://img.shields.io/badge/TAILWIND%20CSS-4-2A2E34?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8&labelColor=17142B"></a>
  <a href="https://vitest.dev"><img alt="Vitest: 80 tests passing" src="https://img.shields.io/badge/VITEST-80%20PASSING-2A2E34?style=for-the-badge&logo=vitest&logoColor=FCC72B&labelColor=17142B"></a>
  <a href="https://github.com/kaelah971/crux-centaur"><img alt="GitHub stars" src="https://img.shields.io/github/stars/kaelah971/crux-centaur?style=for-the-badge&logo=github&logoColor=B9AFFF&labelColor=17142B&color=2A2E34"></a>
</p>

<p>
  <a href="https://crux-centaur.vercel.app"><b>Open the app</b></a>
  &nbsp;·&nbsp;
  <a href="#for-agents-belief--recommended-trade">For agents</a>
  &nbsp;·&nbsp;
  <a href="#how-the-rules-gate-works">Rules gate</a>
  &nbsp;·&nbsp;
  <a href="#traders-you-can-watch">Traders</a>
  &nbsp;·&nbsp;
  <a href="#centaur-is-the-core-infrastructure">Centaur core</a>
  &nbsp;·&nbsp;
  <a href="#screens">Screens</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run locally</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/kaelah971/crux-centaur">Source</a>
</p>

<a href="docs/media/landing.webp"><img src="docs/media/landing.webp" alt="CRUX landing page: One belief in. One checked trade out. A phone preview shows the live market tape with floating recommended trade and rules check cards." width="920"></a>

</div>

## What CRUX does

Social trading calls spread fast: a screenshot, a one-line post, a conviction with no plan. CRUX adds the missing layer before you act — and keeps the record after.

1. **Say what you believe.** One plain-English sentence. A deterministic matcher ranks live Centaur theses against it. If nothing fits, CRUX returns no match instead of inventing one.
2. **Get one recommended trade.** Side, asset, the thesis, the written invalidation rule and who is actually holding — on one card.
3. **Let your rules decide.** Discipline, Explorer, Contrarian or your own thresholds return **Approved** or **Blocked**, with actual vs threshold on every check. Approved ideas can be tracked in a paper portfolio until the reason breaks, and every decision is logged.

Everything else supports that loop: the live **Market tape** on Home, **Trader replay** as supporting proof inside the app, the holdings check, the Rules Curve and shareable cards.

## For agents: belief → recommended trade

**CRUX Guard** gives agents the same question in one call.

```bash
curl -s -X POST https://crux-centaur.vercel.app/api/guard \
  -H 'content-type: application/json' \
  -d '{"belief":"AI capex keeps running hot into 2027","preset":"discipline"}'
```

One request returns:

- **`recommendation`** — `side`, `symbol`, `assetId`, `thesisId`, `title`, `why`, `invalidationRule`, `verdict`, `action` (`TAKE` or `SKIP`), `passedCount`, `totalRules`, and failing `blockers`.
- **`verdict` + `allowed`** — `APPROVED` or `BLOCKED` under the selected rules.
- **`rules` + `blockers`** — every check with its actual value, threshold and reason.
- **`beliefMatch`** — score, strength, matched terms, live theses evaluated and alternative matches.
- **`thesis`, `market`, `positions`, `evidence`, `note`** — the live claim, crowd context, actual holder counts and a one-line verdict summary.

Real response captured from production (trimmed):

```json
{
  "mode": "belief",
  "verdict": "BLOCKED",
  "recommendation": {
    "side": "LONG",
    "symbol": "ARTY",
    "action": "SKIP",
    "passedCount": 5,
    "totalRules": 7,
    "blockers": ["EXIT_LIQUIDITY_TRAP_CHECK", "LEAD_BACKER_SAMPLE_FLOOR"],
    "invalidationRule": "Reported AI usage or hyperscaler AI capital spending stalls or declines over several quarters."
  }
}
```

Already have a trade? Check it directly with `{"symbol":"CRWV","side":"long","preset":"discipline"}`. If the requested side opposes the live thesis side, Guard blocks with `SIDE_MISMATCH`. If nothing fits a belief, it returns `404 NO_BELIEF_MATCH`. Mixing `belief` with `symbol`/`side` returns `422 AMBIGUOUS_INPUT`. `GET /api/guard` returns the full schema and examples.

### MCP

`POST /api/mcp` is a stateless Streamable HTTP JSON-RPC 2.0 endpoint. Tools:

| Tool | What it does |
| --- | --- |
| `crux_recommend_trade` | One belief in, one rule-checked recommended trade out |
| `crux_check_trade` | Check a specific `symbol` + `side` under a preset |
| `crux_list_tickets` | List paper positions with their invalidation rule and state |
| `crux_ticket_status` | Read one paper position |

```bash
curl -s -X POST https://crux-centaur.vercel.app/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"crux_recommend_trade","arguments":{"belief":"AI capex keeps running hot into 2027","preset":"discipline"}}}'
```

Guard reads live data and returns a decision with reasons. It never places an order or moves funds.

## How the rules gate works

Rules live in your browser; the server re-runs the gate from fresh Centaur data before any paper position opens. Presets are starting points — every threshold can be tuned.

| Preset | Min 30D win rate | Min scored 30D sample | Max entry drift | Crowded side | Written invalidation rule | Live thesis | Backer attrition limit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Discipline** (default) | 45% | 20 | +8% | Blocked | Required | Required | 40% |
| **Explorer** | 35% | 10 | +15% | Blocked | Required | Required | 40% |
| **Contrarian** | 30% | 10 | +25% | Allowed | Required | Required | 50% |
| **Custom** | 20–80% | 0–200 | 0–40% | Toggle | Toggle | Toggle | 10–80% |

Each trade runs through eight checks:

1. **Directional standard thesis** — a long or short argument, not a technical note.
2. **Crowding and position alignment** — blocks the crowded side of a Crowd Fade or leadership divergence when the filter is on.
3. **Lead backer scored sample floor** — at least *N* scored 30D positions.
4. **Lead backer 30D win rate floor** — clears your floor; the denominator is always shown.
5. **Optional Sharpe floor** — off by default; can be required in a custom policy.
6. **Max entry price drift** — limits how far price has already run since the average open entry.
7. **Written invalidation rule** — a non-empty condition that would prove the thesis wrong.
8. **Thesis is live** — ended or stale theses cannot be tracked.

**Approved** → open a paper position, re-read the card, or wait. **Blocked** → find a trade that passes in Watchlist, skip and log the refusal, or override with a written reason of at least 12 characters. Every verdict records its rule breakdown.

## Traders you can watch

**Home → Trader replay** (the tab right after **Market tape**), **Portfolio → Trader replay**, the public page at **[crux-centaur.vercel.app/replay](https://crux-centaur.vercel.app/replay)**, or the API. Inside the app it sits right after Market tape; the public page is supporting proof, with a CTA back to the belief → trade loop.

- **350+ tracked X accounts, searchable.** `/api/traders` pages through Centaur's full X trader directory (352 accounts at the time of writing) and merges the top `/traders/rankings` activity list. Search by `@handle` or name, browse all accounts, or use quick picks (familiar handles plus the most active tracked accounts). Pick up to **four** accounts for a basket. No more six-handle demo list.
- **Execution rules.** Hold each call **1D, 7D or 30D**; stop-loss cap **off, −5%, −10% or −15%**; size per call **10%, 25%, 50% or 100%** of **$1,000** starting cash. No leverage; a call is skipped when the per-call cash is already deployed.
- **How a call is planned.** Every Centaur `/v2/positions` row for the selected accounts over the last 90 days becomes one paper call. Entry is Centaur's recorded open price. A hold exit fills at the first daily close on or after the hold period. A stop fills at the stop price when a daily close breaches it. Young calls are marked to the latest daily close. Daily closes only — no intraday, gap, fee or slippage modelling.
- **What the panel shows.** Paper equity curve against BTC buy-and-hold from the first call day; end value, total return, edge vs BTC, max drawdown, closed win rate and profit factor; and the calls list with **Hold exit**, **Stopped** or **Open mark** labels.
- **Honest limits.** Centaur position history covers a rolling 90-day window, so samples are small. Provisional open prices are labelled; calls on assets without a usable public daily series are skipped and counted. Past results do not predict future returns.

```bash
# Search the tracked directory
curl -s "https://crux-centaur.vercel.app/api/traders?search=killa"

# Replay a basket: 7-day hold, 10% stop, 25% size
curl -s "https://crux-centaur.vercel.app/api/trader-replay?traders=KillaXBT,aleabitoreddit&hold=7&sl=10&size=25"
```

## The record: paper portfolio, track record, holdings

- **Paper portfolio, not orders.** Every position starts as **Tracking**, can move to **Review** or **Exit triggered**, then **Closed**. Nothing is bought, sold or held. *Sync live* re-reads Centaur and flags an ended, stale or merged thesis, backer attrition past your limit, holders leaving, leadership reversal, a confirmed invalidation rule, or a signed Centaur webhook (verified on the raw body with `CENTAUR_WEBHOOK_SECRET`).
- **Marks and the Rules Curve.** Crypto prices come from Hyperliquid; listed stocks, ETFs, indices and commodities use Yahoo Finance. Every mark prints its source; missing data shows an explicit unavailable state. The Rules Curve is a forward $1,000 paper curve from your first rule-approved position, equal-weight, marked live or at close, with BTC as the benchmark. Overrides are excluded and duplicate theses collapse to the first entry. It is a live paper record, not a backtest or a promise.
- **Holdings check.** *Why do I still hold this?* Open `/holdings?symbol=CRWV` (or Portfolio → Holdings check). It returns **Reason alive**, **Alive · crowded**, **Going quiet**, **Reason ended** or **No live reason**, with who is holding, open interest and the invalidation rule.
- **Decision log, ended theses and share cards.** Every approval, refusal, override and triggered exit is stored with its evidence snapshot, rule breakdown, sources and Centaur request IDs. Ended theses stay reviewable with citations and what happened after Centaur ended them. Share any live thesis at `/thesis/<thesisId>?a=<assetId>` (PNG at `/api/thesis-card/<thesisId>?a=<assetId>`) or a decision at `/receipt/<entryId>`.

## Centaur is the core infrastructure

CRUX is not a market-data app with a Centaur call attached. Centaur API v2 supplies the theses, positioning, holders, track records and trader history every screen, verdict and paper position depends on. CRUX adds the permission workflow on top — belief matching, saved rules, paper tracking, exit checks and an auditable record.

| What CRUX needs | Where Centaur supplies it | Without Centaur |
| --- | --- | --- |
| **Belief → live thesis** | Structured theses: claim, must-be-true, invalidation rule, counter-thesis (`/v2/theses`, `/v2/theses/{id}`) | No match, no recommended trade, no card |
| **Crowding and leadership** | Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas, Trending | No crowded side, no leadership gap, no entry drift to check |
| **Who is actually in it** | Thesis backers + `/v2/positions/open` | No holder counts, no backer or holding attrition |
| **Lead backer record** | `/v2/traders/stats` + `/v2/traders` | No win-rate or sample floors, no X lookup |
| **Tracked traders & calls** | `/v2/traders` (350+ X accounts), `/v2/traders/rankings`, `/v2/positions` (90 days) | No Trader replay, no searchable trader catalog |
| **What ended and why** | `/v2/theses?state=ended` + signed webhooks | No ended-thesis review, no automatic updates |
| **Market prices** | Hyperliquid (crypto) and Yahoo Finance (listed assets) | Charts and paper marks show an explicit unavailable state |

Without Centaur, almost nothing that matters remains: the static landing page, the on-device profile and saved rules, the deterministic engines with their offline tests, and existing paper positions you can still view or close. Everything live stops. There is no fallback provider, no cached snapshot and no invented value — if Centaur is unavailable, CRUX says so.

Centaur calls run through a server-only client (`src/lib/centaur.ts`); the API key never reaches the browser.

## Screens

Captures come from the production build with a demo on-device profile (`@KillaXBT`) and real live Centaur data. The tape moves continuously, so numbers will differ when you open the app. Click any image for full size.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/home-market.webp"><img src="docs/media/home-market.webp" alt="Home market tape with a live S&P 500 chart, top movers, themes and latest theses"></a><br>
      <sub><b>Market tape.</b> A live S&amp;P 500 chart with four ranges, real 24h movers, theme performance and the latest Centaur theses.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/home-today.webp"><img src="docs/media/home-today.webp" alt="Today in your portfolio with paper positions, live marks, holder checks and trade card"></a><br>
      <sub><b>Today.</b> Every open paper position with its live mark, holder check, open interest, today&apos;s trade card and a one-tap sync.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/belief-to-thesis.webp"><img src="docs/media/belief-to-thesis.webp" alt="Belief composer showing one sentence matched to a live recommended trade with its invalidation rule"></a><br>
      <sub><b>Belief → recommended trade.</b> One sentence matches live Centaur theses deterministically. The top match opens as a recommended trade with its invalidation rule.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/gatekeeper.webp"><img src="docs/media/gatekeeper.webp" alt="Gatekeeper sheet showing an Approved verdict, the rules and the open paper position action"></a><br>
      <sub><b>Gatekeeper.</b> Every trade is checked against your saved rules with real numbers and approved or blocked with reasons.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/portfolio.webp"><img src="docs/media/portfolio.webp" alt="Paper portfolio with open positions, holder checks and status tiles"></a><br>
      <sub><b>Paper portfolio.</b> Open positions with entry and live prices, holder checks, status counts and an explicit invalidation rule on every position.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/track-record.webp"><img src="docs/media/track-record.webp" alt="Track record with the CRUX Rules Curve plotted against BTC and summary tiles"></a><br>
      <sub><b>Track record.</b> A forward paper equity curve against BTC, closed win rate and every mark from entry to now.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/decision-log.webp"><img src="docs/media/decision-log.webp" alt="Decision log with an expanded record showing evidence, rule breakdown and sources"></a><br>
      <sub><b>Decision log.</b> Every approval, refusal, override and triggered exit with its evidence, rule breakdown, sources and Centaur request IDs.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/trader-replay.webp"><img src="docs/media/trader-replay.webp" alt="Trader replay with searchable tracked X accounts, a paper equity curve against BTC and calls list"></a><br>
      <sub><b>Trader replay.</b> The Home tab right after Market tape: search 350+ tracked X accounts, pick up to four, set hold, stop-loss and size, and replay their real Centaur positions against BTC.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/trader-replay-mobile.webp"><img src="docs/media/trader-replay-mobile.webp" width="390" alt="Trader replay on a 390 pixel mobile viewport with the account search and replay controls"></a><br>
      <sub><b>Trader replay on mobile.</b> Search, pick a basket and run the replay at 390px with no overflow.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/onboarding.webp"><img src="docs/media/onboarding.webp" alt="CRUX onboarding start screen with Tune it to me and I know my way"></a><br>
      <sub><b>Onboarding.</b> Choose markets and narratives, write one belief, and optionally connect a tracked X account. Or skip straight to the app.</sub>
    </td>
  </tr>
</table>

## Check it yourself

The public API routes are live on production and need no key:

```bash
# 1. One belief in, one checked trade out
curl -s -X POST https://crux-centaur.vercel.app/api/guard \
  -H 'content-type: application/json' \
  -d '{"belief":"AI capex keeps running hot into 2027","preset":"discipline"}'

# 2. Check a specific trade
curl -s -X POST https://crux-centaur.vercel.app/api/guard \
  -H 'content-type: application/json' \
  -d '{"symbol":"CRWV","side":"long","preset":"discipline"}'

# 3. Tracked traders: search the directory, then replay a basket
curl -s "https://crux-centaur.vercel.app/api/traders?search=killa"
curl -s "https://crux-centaur.vercel.app/api/trader-replay?traders=KillaXBT,aleabitoreddit&hold=7&sl=10&size=25"

# 4. Holdings check and Rules Curve
curl -s "https://crux-centaur.vercel.app/api/holdings-check?symbol=CRWV"
curl -s https://crux-centaur.vercel.app/api/rules-curve
```

Open **[the app](https://crux-centaur.vercel.app)** to write a belief and get a recommended trade. Open **[Trader replay](https://crux-centaur.vercel.app/replay)** for the public replay page, or **Home → Trader replay** inside the app. Thesis IDs and prices change with the live tape, so use the app to open the current one.

## Run it locally

Requirements: **Node.js 24** and a Centaur API key. Webhook registration additionally needs a Centaur partner key with `webhooks.manage`.

```bash
git clone https://github.com/kaelah971/crux-centaur.git
cd crux-centaur
npm ci
cp .env.example .env.local     # set CENTAUR_API_KEY
npm run dev                    # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Strict TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | 80 deterministic Vitest tests; no network required |
| `npm run build` | Production build |
| `npm start` | Serve the production build |

Without Vercel setup, local paper positions, records and webhook events are stored in `.data/crux-store.json` (gitignored). Profile, saved theses, watchlist and onboarding choices live in `localStorage` under `crux.app.v1`; saved rules live under `crux.rules.v1`. There is no account system. To replay onboarding, open the profile pill → **Retune interests & belief**, or clear site data for the deployment.

| Variable | Purpose |
| --- | --- |
| `CENTAUR_API_KEY` | Centaur API v2 server key (required for live data) |
| `CENTAUR_WEBHOOK_SECRET` | Verifies signed Centaur webhook deliveries on the raw body |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store for shared production state |
| `CRUX_STORE_DRIVER=file` / `CRUX_STORE_PATH` | Use a local JSON file for state instead of Blob |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Optional Telegram forwarding for alerts |

```text
src/app/page.tsx                 Static landing page; zero API calls
src/app/(shell)/                 App routes: /app, /theses, /search, /terminal, /trade, /portfolio
src/app/replay/                  Public Trader replay page
src/app/holdings/                Standalone public holdings check
src/app/thesis/[id]/             Public thesis card page
src/app/receipt/[id]/            Public decision record page
src/app/api/guard/               Belief → recommended trade + trade check (REST)
src/app/api/mcp/                 MCP server: crux_recommend_trade, crux_check_trade, tickets
src/app/api/traders/             Searchable tracked-trader directory (350+ X accounts)
src/app/api/trader-replay/       Trader replay equity curve
src/app/api/...                  tickets, book, track-record, backtest, rules-curve, holdings-check,
                                 thesis-card, receipt, alerts, webhooks, market
src/components/                  Shell, Gatekeeper sheet, Trade Card, paper portfolio, holdings panel,
                                 trader replay, decision log, charts, onboarding
src/lib/                         Centaur client, deterministic engines (policy, belief, guard,
                                 trade read, monitor, backtest, replay math, equity math, holdings),
                                 store, share cards
src/tests/                       80 Vitest tests
docs/media/                      Screenshots used in this README
```

Decision logic lives in pure, network-free modules so it can be unit-tested and previewed in the browser. The server re-runs the gate from fresh Centaur data before writing any position; the browser preview is never trusted for state changes.

## Limits and principles

- **Paper portfolio only.** CRUX places no orders, holds no funds and stores no exchange keys. Tracking and exit alerts are deterministic records, not trade execution.
- **No invented data.** When Centaur or a price feed fails, the interface says so. Missing price marks show `—` with an explanation.
- **Small samples are shown honestly.** Backer counts, scored 30D samples and denominators appear next to every win rate.
- **X lookup is limited to Centaur's tracked directory.** A handle that is not tracked returns a clear message. Lookup shows the account's real recent calls and 30D record — never global theses attributed to it. There is no X login, posting, direct messaging or scraped bio.
- **State is split by design.** Profile, rules and watchlist stay in your browser; paper positions, records and webhook events live on the server store. Clearing site data resets the local profile, and there is no account recovery.
- **Not investment advice.** Rules and scores describe public data and your own thresholds; they do not predict prices.

## Credits

Built for the [Centaur Builder Challenge](https://www.centaur.io/campaigns/builder-challenge) (December 2026). Built with [Centaur API v2](https://www.centaur.io), [Next.js 16](https://nextjs.org), [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org), [Tailwind CSS 4](https://tailwindcss.com), [Vercel](https://vercel.com) and [Vitest](https://vitest.dev). Market candles and quotes come from Hyperliquid and Yahoo Finance. X account data comes from Centaur's tracked trader directory.

**Live app:** [crux-centaur.vercel.app](https://crux-centaur.vercel.app) · **Source:** [github.com/kaelah971/crux-centaur](https://github.com/kaelah971/crux-centaur)
