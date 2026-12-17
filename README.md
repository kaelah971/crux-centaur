<div align="center">

# CRUX

### Check the trade before you copy it. Then track the reason.

CRUX is a permission layer for social trades, built on Centaur API v2. Centaur is the core infrastructure: CRUX has no second thesis or positioning provider. Write one sentence about what you believe and CRUX maps it to a live, structured Centaur thesis, shows who is actually positioned, checks the idea against your saved rules, and tracks approved ideas in a paper portfolio until the thesis is invalidated. No orders, no custody, and no invented data.

<p>
  <a href="https://crux-centaur.vercel.app"><img alt="Open the app in your browser" src="https://img.shields.io/badge/OPEN%20APP-IN%20BROWSER-5B48F5?style=for-the-badge&labelColor=17142B"></a>
  <a href="https://crux-centaur.vercel.app/api/guard"><img alt="Live on Centaur API v2" src="https://img.shields.io/badge/LIVE-CENTAUR%20API%20V2-0A8F68?style=for-the-badge&labelColor=17142B"></a>
  <a href="https://nextjs.org"><img alt="Next.js 16" src="https://img.shields.io/badge/NEXT.JS-16-2A2E34?style=for-the-badge&logo=nextdotjs&logoColor=B9AFFF&labelColor=17142B"></a>
  <a href="https://www.typescriptlang.org"><img alt="TypeScript 5" src="https://img.shields.io/badge/TYPESCRIPT-5-2A2E34?style=for-the-badge&logo=typescript&logoColor=5B9BFF&labelColor=17142B"></a>
  <a href="https://tailwindcss.com"><img alt="Tailwind CSS 4" src="https://img.shields.io/badge/TAILWIND%20CSS-4-2A2E34?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8&labelColor=17142B"></a>
  <a href="https://vitest.dev"><img alt="Vitest: 72 tests passing" src="https://img.shields.io/badge/VITEST-72%20PASSING-2A2E34?style=for-the-badge&logo=vitest&logoColor=FCC72B&labelColor=17142B"></a>
  <a href="https://github.com/kaelah971/crux-centaur"><img alt="GitHub stars" src="https://img.shields.io/github/stars/kaelah971/crux-centaur?style=for-the-badge&logo=github&logoColor=B9AFFF&labelColor=17142B&color=2A2E34"></a>
</p>

<p>
  <a href="https://crux-centaur.vercel.app"><b>Open the app</b></a>
  &nbsp;·&nbsp;
  <a href="https://crux-centaur.vercel.app/replay"><b>Trader replay</b></a>
  &nbsp;·&nbsp;
  <a href="#screens">Screens</a>
  &nbsp;·&nbsp;
  <a href="#what-crux-does">What it does</a>
  &nbsp;·&nbsp;
  <a href="#how-the-rules-gate-works">Rules gate</a>
  &nbsp;·&nbsp;
  <a href="#centaur-is-the-core-infrastructure">Centaur core</a>
  &nbsp;·&nbsp;
  <a href="#for-agents-guard-rest--mcp">Guard API</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run locally</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/kaelah971/crux-centaur">Source</a>
</p>

<a href="docs/media/landing.webp"><img src="docs/media/landing.webp" alt="CRUX landing page: Check the trade. Then track the reason. A phone preview shows the live market tape and a gate verdict card." width="920"></a>

</div>

## Screens

Captures come from the current production build with a demo on-device profile (`@KillaXBT`) and real live Centaur data. The tape moves continuously, so prices and counts will differ when you open the app. Click any image for full size.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/onboarding.webp"><img src="docs/media/onboarding.webp" alt="CRUX onboarding start screen with Tune it to me and I know my way"></a><br>
      <sub><b>Onboarding.</b> Choose markets and narratives, write one belief, and optionally connect a tracked X account. Or skip straight to the app.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/home-market.webp"><img src="docs/media/home-market.webp" alt="Home market tape with a live S&P 500 chart, top movers, themes and latest theses"></a><br>
      <sub><b>Market tape.</b> A live S&amp;P 500 chart with four ranges, real 24h movers, theme performance and the latest Centaur theses.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/home-today.webp"><img src="docs/media/home-today.webp" alt="Today in your portfolio with three paper positions, live marks, holder checks and trade card"></a><br>
      <sub><b>Today in your portfolio.</b> Every open paper position with its live mark, holder check, open interest and a one-tap sync.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/theses.webp"><img src="docs/media/theses.webp" alt="Theses screen with the top thesis, topic filters and live thesis cards"></a><br>
      <sub><b>Theses.</b> A top thesis of the day, topic filters and live thesis cards. Search or write a belief directly from the top bar.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/belief-to-thesis.webp"><img src="docs/media/belief-to-thesis.webp" alt="Belief composer showing one sentence matched to a live ARTY thesis with a Trade Card"></a><br>
      <sub><b>Belief to live thesis.</b> One sentence is matched deterministically to live Centaur theses. The closest match opens as a full Trade Card.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/gatekeeper.webp"><img src="docs/media/gatekeeper.webp" alt="Gatekeeper sheet showing an Approved verdict, the rules and the open paper position action"></a><br>
      <sub><b>Gatekeeper.</b> Each trade is checked against your saved rules with real numbers and approved or blocked with reasons.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/portfolio.webp"><img src="docs/media/portfolio.webp" alt="Paper portfolio with open positions, holder checks and status tiles"></a><br>
      <sub><b>Paper portfolio.</b> Open positions with entry and live prices, holder checks, status counts and an explicit invalidation rule on every position.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/holdings-check.webp"><img src="docs/media/holdings-check.webp" alt="Holdings check showing the live Centaur reason behind CRWV"></a><br>
      <sub><b>Holdings check.</b> Type any ticker you hold to see whether the Centaur reason is alive, crowded, going quiet, ended or absent.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/track-record.webp"><img src="docs/media/track-record.webp" alt="Track record with the CRUX Rules Curve plotted against BTC and summary tiles"></a><br>
      <sub><b>Track record.</b> A forward paper equity curve against BTC, all-position averages, closed win rate and every mark from entry to now.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/decision-log.webp"><img src="docs/media/decision-log.webp" alt="Decision log with an expanded record showing evidence, rule breakdown and sources"></a><br>
      <sub><b>Decision log.</b> Every approval, refusal, override and triggered exit with its evidence, rule breakdown, sources and Centaur request IDs.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/trader-replay.webp"><img src="docs/media/trader-replay.webp" alt="Trader replay showing a paper equity curve against BTC, end value, edge, drawdown, win rate and calls list"></a><br>
      <sub><b>Trader replay.</b> The Home tab right after Market tape: pick a basket of tracked X accounts, set hold, stop-loss and size per call, and replay their real Centaur positions as a paper equity curve against BTC.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/share-card.webp"><img src="docs/media/share-card.webp" alt="Public thesis page with the live thesis card, backers and an X share action"></a><br>
      <sub><b>Shareable thesis card.</b> A public page and a live 1200×630 PNG for X, with the thesis, invalidation rule and a rules-check action.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/media/mobile-holdings.webp"><img src="docs/media/mobile-holdings.webp" width="390" alt="CRUX holdings check on a 390 pixel mobile viewport"></a><br>
      <sub><b>Mobile holdings check.</b> The same app at 390px, with Holdings one tap from Portfolio or the profile menu.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/media/mobile-gate.webp"><img src="docs/media/mobile-gate.webp" width="390" alt="CRUX gatekeeper sheet on a 390 pixel mobile viewport"></a><br>
      <sub><b>Mobile gatekeeper.</b> Rule verdicts, the open paper position action and saved rules in the same sheet on a phone.</sub>
    </td>
  </tr>
</table>

## What CRUX does

Social trading calls spread quickly, usually as a screenshot or a one-line post. What is usually missing is the context: who is already positioned, how crowded the trade is, what would prove the idea wrong, and whether it fits your own rules. CRUX adds that layer before you act, then keeps checking the reason after you have acted.

1. **Start from a belief.** Write one sentence in plain English. A deterministic matcher ranks the live Centaur theses by overlap with your sentence, your chosen markets and narratives, and any ticker you mention. When nothing fits, CRUX returns no match instead of inventing one.
2. **Read the whole thesis.** Each Trade Card shows the claim, the supporting case, what must be true, what proves it wrong (the invalidation rule), the live counter-thesis, backers, which backers hold an open position, lead-backer 30D statistics, entry drift and live open interest.
3. **Test it against your saved rules.** Discipline, Explorer, Contrarian or your own thresholds. Crowding, lead-backer winning record with real sample sizes, entry drift and a written invalidation rule decide Approved or Blocked. Every check shows the actual value, the threshold and the reason.
4. **Track it in a paper portfolio.** An approved idea becomes a paper position. CRUX records the invalidation rule, backers, holdings and policy at entry. *Sync live* re-reads Centaur, moves the position to Review or triggers an exit when the evidence changes, and keeps a record of every step. No order is placed.
5. **Replay a basket of traders.** Pick up to three tracked X accounts, set a hold period, stop-loss cap and size per call, and replay their last 90 days of real Centaur positions as a paper equity curve against BTC.
6. **Check any holding you already own.** *Why do I still hold this?* takes a ticker and reads the live Centaur thesis behind it: Reason alive, Alive · crowded, Going quiet, Reason ended or No live reason. It shows who is actually holding, live open interest and what would prove the reason wrong.
7. **Keep a record.** The decision log stores every approval, refusal, override and triggered exit with the evidence at decision time. Records can be shared as public pages or PNG images, ended theses remain reviewable, and the Rules Curve plots the paper portfolio against BTC.

## How the rules gate works

Rules are saved in your browser and re-evaluated on the server from fresh Centaur data before any paper position opens. The three presets are starting points; every threshold can be tuned.

| Preset | Min 30D win rate | Min scored 30D sample | Max entry drift | Crowded side | Written invalidation rule | Live thesis | Backer attrition limit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Discipline** (default) | 45% | 20 | +8% | Blocked | Required | Required | 40% |
| **Explorer** | 35% | 10 | +15% | Blocked | Required | Required | 40% |
| **Contrarian** | 30% | 10 | +25% | Allowed | Required | Required | 50% |
| **Custom** | 20–80% | 0–200 | 0–40% | Toggle | Toggle | Toggle | 10–80% |

Each setup runs through these checks:

1. **Directional standard thesis:** the idea must be a long or short argument, not a technical note.
2. **Crowding and position alignment:** blocks the crowded side of a Crowd Fade or leadership divergence when the filter is on.
3. **Lead backer scored sample floor:** the lead backer needs at least *N* scored 30D positions.
4. **Lead backer 30D win rate floor:** the lead backer's win rate must clear your floor; the denominator is always shown.
5. **Optional Sharpe floor:** off by default; can be required in custom policy input.
6. **Max entry price drift:** limits how far price has already moved in the trade's direction since the average open entry. If no price reference exists, the check says so.
7. **Written invalidation rule:** the thesis needs a non-empty condition that would prove it wrong.
8. **Thesis is live:** ended or stale theses cannot be tracked.

**When a trade is Approved**, you can open a paper position, re-read the Trade Card, or wait. **When it is Blocked**, the Gatekeeper offers the next step directly: find a trade that passes your rules in Watchlist, skip and log the refusal, or override with a written reason of at least 12 characters. The refusal or override is recorded with the rule breakdown and your reason.

## Paper portfolio, track record and the Rules Curve

- **Positions, not orders.** *Paper portfolio* is simulated tracking only. Each position starts as **Tracking** and can move to **Review** or **Exit triggered**, then **Closed**. Nothing is bought, sold or held.
- **What *Sync live* checks.** It re-reads Centaur over REST and flags the position when the thesis ends, becomes stale or is merged; when backer attrition passes your limit; when backers who held an open position at entry exit; when leadership reverses against the thesis; when you confirm the invalidation rule yourself; or when a signed Centaur webhook arrives. Webhook deliveries are verified with `CENTAUR_WEBHOOK_SECRET` on the raw request body.
- **Marks and benchmarks.** Crypto prices come from Hyperliquid; listed stocks, ETFs, indices and commodities use Yahoo Finance. Every chart and mark prints its source. When a provider or price reference is missing, CRUX shows an explicit unavailable state rather than a filled-in number.
- **The Rules Curve.** A forward paper equity curve starting at $1,000 on the day of your first rule-approved position. Open positions are marked to live Hyperliquid / Yahoo prices, closed positions exit at their close snapshot, and the curve is equal-weight across positions open that day. BTC over the same window is the benchmark. Overrides are excluded, duplicate theses collapse to the first entry, and legacy positions without a stored entry price use the real 1-hour close before entry, clearly labelled. It is a live paper track record, not a backtest or a promise.
- **Ended-thesis review.** The *Track record* tab also reviews the newest 50 ended Centaur theses: end reason, citations, backers, invalidation rule on file, and how the asset moved in the thesis's own direction after Centaur ended it, using daily closes. Theses without a public price series stay in the sample without a return, and the method is printed on the panel.

## Trader replay: what if you followed every call?

**Home → Trader replay** (the tab right after **Market tape**), **Portfolio → Trader replay**, the public page at **https://crux-centaur.vercel.app/replay** (no onboarding needed), or `GET /api/trader-replay?traders=KillaXBT,aleabitoreddit&hold=7&sl=10&size=25` replays what following a trader's every call would have done. It is a paper replay of real Centaur position history, not a promise. Inside the app it is a top-level Home tab right after Market tape, and is also available under Portfolio, in the desktop sidebar and in the profile menu. It is not promoted on the landing page; the public `/replay` page remains link-shareable.

- **Basket of traders.** Pick one to three tracked X accounts from the listed handles (`@KillaXBT`, `@aleabitoreddit`, `@CryptoMichNL`, `@DonAlt`, `@MoonOverlord`, `@awilkinson`). Calls from all selected accounts are combined and sorted by open time.
- **Execution rules.** Hold each call for **1D, 7D or 30D**; stop-loss cap **off, −5%, −10% or −15%**; size per call **10%, 25%, 50% or 100%** of **$1,000** starting cash. No leverage; a call is skipped when the per-call cash is already deployed.
- **How a call is planned.** Every Centaur `/v2/positions` row for the selected accounts in the last 90 days becomes one paper call. Entry is Centaur's recorded open price. A hold exit fills at the first daily close on or after the hold period. A stop-loss fills at the stop price when a daily close breaches it. Young calls are marked to the latest daily close. Daily closes only — no intraday, gap, fee or slippage modelling.
- **What the panel shows.** The equity curve against BTC buy-and-hold from the first call day; end value, total return, edge vs BTC, max drawdown, closed win rate and profit factor; and the calls list with **Hold exit**, **Stopped** or **Open mark** labels.
- **Honest limits.** Centaur position history covers a rolling 90-day window, so samples are small. Provisional open prices recorded by Centaur are labelled, and calls on assets without a usable public daily series are skipped and counted. The method is printed on the panel.

## Holdings check and shareable cards

**Why do I still hold this?** Open **Portfolio → Holdings check**, click **Holdings** in the desktop sidebar, or open it from the profile menu on mobile. You can also share the standalone page at `/holdings?symbol=CRWV`.

| State | What it means |
| --- | --- |
| **Reason alive** | Centaur still tracks the thesis as active or emerging, with backers and open interest. |
| **Alive · crowded** | The thesis is live, but the crowd is already stacked on your side. Late exits risk becoming exit liquidity. |
| **Going quiet** | The thesis is marked stale, with no recent backer voices. |
| **Reason ended** | Centaur ended the thesis as invalidated, played out or expired, with the date, its invalidation rule and citations when available. |
| **No live reason** | Centaur has no structured thesis on that ticker right now. CRUX says so instead of inventing one. |

**Thesis cards for X.** Every live thesis can be shared as a public page at `/thesis/<thesisId>?a=<assetId>` and a live 1200×630 PNG at `/api/thesis-card/<thesisId>?a=<assetId>`. Add `&b=<your take>` and the sentence appears on the card and page as **The take**. The share sheet offers **Post on X** with a prefilled caption kept inside X's 280-character limit, **Download PNG**, **Copy link** and **Copy caption**. Decision records work the same way at `/receipt/<entryId>` with a PNG at `/api/receipt/<entryId>`.

## Centaur is the core infrastructure

CRUX is not a market-data app with a Centaur call attached. Centaur is the intelligence layer the whole product runs on: it supplies the theses, positioning, backers, holdings and track record that every CRUX screen, rule check and paper position depends on. CRUX adds the permission workflow on top — belief matching, saved rules, position tracking, exit checks and an auditable record.

| What the product needs | Where Centaur supplies it | Without Centaur |
| --- | --- | --- |
| **Belief to live thesis** | Structured theses: claim, statement, must-be-true, invalidation rule, counter-thesis (`/v2/theses`, `/v2/theses/{id}`) | No thesis to match or display. The belief matcher returns nothing and the Trade Card has no content. |
| **Crowding and leadership** | Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas, Trending | No crowded side, no leadership divergence, no average entry or entry drift. The crowding and drift rules have nothing to evaluate. |
| **Who is actually in it** | Thesis backers + `/v2/positions/open` | No backer counts, no holding-versus-backed-only split, no holder check, no backer or holding attrition. |
| **Lead backer record** | `/v2/traders/stats` + `/v2/traders` | No 30D win rate or scored sample to test against your floors, and no tracked X account lookup. |
| **Trader call history** | `/v2/positions` — 90 days of openings per trader with timestamps, direction and recorded open prices | No Trader replay and no what-if-you-followed-every-call curve. |
| **What ended and why** | `/v2/theses?state=ended` + signed webhooks | No ended-thesis review, no citations, and no automatic updates when a thesis ends. |
| **Market prices** | Hyperliquid (crypto) and Yahoo Finance (listed assets) | Charts and paper marks show an explicit unavailable state. This is a supporting price layer, not a replacement for Centaur's intelligence. |

### Without Centaur, what would CRUX be?

Honest answer: almost nothing that matters.

- **What remains:** the static landing page, the on-device profile and saved rules, and the deterministic engines with their offline tests. Existing paper positions can still be viewed, and a position can be closed.
- **What stops:** belief-to-thesis matching, Trade Cards, crowding and leadership reads, lead-backer checks, gate verdicts, holdings check, paper portfolio sync, backer and holding attrition, Trader replay, the Rules Curve, track record, ended-thesis review, share cards, Guard REST and MCP. Every one of them reads Centaur at request time.
- **No fallback:** CRUX never switches to another thesis provider, a cached snapshot or invented values. If Centaur is unavailable, the app returns an explicit error state instead of papering over the gap.
- **Why this is deliberate:** a verdict based on stale positioning would be worse than no verdict. CRUX exists to judge a live reason and live positioning, so the live source has to sit at the centre of the product. That is why Centaur is the core infrastructure, not a side integration.

### Centaur reads CRUX uses

CRUX is not a thin layer over one endpoint. Every verdict, holding check, Trade Card and tracked position reads live Centaur data.

| Centaur read | How CRUX uses it |
| --- | --- |
| `GET /v2/signals/crowd-fade` | Crowded side, trader count, net positioning, open return, fade direction and average entry |
| `GET /v2/signals/smart-money` | Leader direction, long/short mix, gap against the crowd and eligible cohort sizes |
| `GET /v2/signals/early-opportunities` | Early positioning, movement and open return |
| `GET /v2/signals/specialist-ideas` | Evaluated specialist clusters and win rates |
| `GET /v2/signals/trending?windowDays=7` | Positioning acceleration by trader count and net |
| `GET /v2/theses?limit=50` | Live theses for the belief matcher, Home, Theses, Search and the Terminal |
| `GET /v2/theses?state=ended` | Ended theses with end reason and citations |
| `GET /v2/theses/{id}?backerLimit=50` | Detail, debate, citations, backers, holding positions and invalidation rule |
| `GET /v2/traders?search=` | Tracked X trader directory for account lookup and search |
| `GET /v2/traders/stats?traderIds=` | 30D win rate, scored sample, Sharpe and coverage per backer |
| `GET /v2/assets` | Ticker resolution, names and asset classes |
| `GET /v2/positions` | 90 days of trader position history: open time, direction, recorded open price — powers Trader replay |
| `GET /v2/positions/open` | Live open positions per asset: direction, entry, mark and holder count |
| `GET/POST /v2/webhooks` | Signed `thesis.ended` and positioning deliveries that update matching positions |

Centaur calls run through a server-only client (`src/lib/centaur.ts`); the API key never reaches the browser. When Centaur is unavailable, CRUX shows the error and stops there.

## Check it yourself

The public API routes are live on production and need no key:

```bash
# Holdings check: is the Centaur reason behind CRWV alive?
curl -s https://crux-centaur.vercel.app/api/holdings-check?symbol=CRWV

# Rules Curve: the forward paper equity curve vs BTC
curl -s https://crux-centaur.vercel.app/api/rules-curve

# Paper track record and ended-thesis review
curl -s https://crux-centaur.vercel.app/api/track-record
curl -s https://crux-centaur.vercel.app/api/backtest

# Rules gate: can this trade pass under a preset?
curl -s -X POST https://crux-centaur.vercel.app/api/guard \
  -H 'content-type: application/json' \
  -d '{"symbol":"CRWV","side":"long","preset":"discipline"}'

# Trader replay: what if you followed KillaXBT and Serenity for 7 days, 10% stop, 25% size?
curl -s "https://crux-centaur.vercel.app/api/trader-replay?traders=KillaXBT,aleabitoreddit&hold=7&sl=10&size=25"
```

Open **[Trader replay](https://crux-centaur.vercel.app/replay)** directly for the public replay page (no onboarding needed), or use **Portfolio → Trader replay** inside the app. Open **Portfolio → Track record** for the Rules Curve, **Portfolio → Holdings check** for a ticker lookup, and any Trade Card → **Share** for a live thesis card. Thesis IDs and prices change with the live tape, so use the app to open the current one.

## For agents: Guard REST + MCP

**CRUX Guard** gives other agents the same pre-trade check before they act.

- `POST /api/guard` accepts `{ "symbol": "CRWV", "side": "long", "preset": "discipline" }` (optional `thesisId`, `assetId`, or custom `policy`) and returns **APPROVED** or **BLOCKED** with every rule, failing blockers, the invalidation rule, crowd and leadership context, holder counts and any open paper position. If the requested side opposes the live thesis side, the check is blocked with `SIDE_MISMATCH`. `GET /api/guard` returns the schema and an example.
- `POST /api/mcp` is a stateless Streamable HTTP JSON-RPC 2.0 endpoint. Its tools are `crux_check_trade`, `crux_list_tickets` and `crux_ticket_status`. The names are the API contract; in plain terms they check a trade, list paper positions and read one paper position.

```bash
curl -s -X POST https://crux-centaur.vercel.app/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"crux_check_trade","arguments":{"symbol":"NVDA","side":"long","preset":"discipline"}}}'
```

Guard never places an order or moves funds. It reads live data and returns a decision with reasons; the paper portfolio is still simulated tracking only.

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
| `npm test` | 72 deterministic Vitest tests; no network required |
| `npm run build` | Production build |
| `npm start` | Serve the production build |

Without Vercel setup, local paper positions, records and webhook events are stored in `.data/crux-store.json` (gitignored). Profile, saved theses, watchlist and onboarding choices live in `localStorage` under `crux.app.v1`; saved rules live under `crux.rules.v1`. There is no account system. To replay onboarding, open the profile pill → **Retune interests & belief**, or clear site data for the deployment.

Optional environment variables:

| Variable | Purpose |
| --- | --- |
| `CENTAUR_API_KEY` | Centaur API v2 server key (required for live data) |
| `CENTAUR_WEBHOOK_SECRET` | Verifies signed Centaur webhook deliveries on the raw body |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store for the shared production state |
| `CRUX_STORE_DRIVER=file` / `CRUX_STORE_PATH` | Use a local JSON file for state instead of Blob |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Optional Telegram forwarding for alerts |

## Project structure

```text
src/app/page.tsx                 Static landing page; makes zero API calls
src/app/(shell)/                 App routes: /app, /theses, /search, /terminal, /trade, /portfolio
src/app/replay/                   Public Trader replay page (works without onboarding)
src/app/holdings/                Standalone public holdings check
src/app/thesis/[id]/             Public thesis card page
src/app/receipt/[id]/            Public decision record page
src/app/api/                     REST routes: guard, mcp, tickets, book, track-record, trader-replay,
                                 backtest, rules-curve, holdings-check, thesis-card, receipt, alerts,
                                 webhooks, market
src/components/                  Shell, Gatekeeper sheet, Trade Card, paper portfolio, holdings panel,
                                 trader replay, decision log, charts, onboarding
src/lib/                         Centaur client, deterministic engines (policy, belief, trade read,
                                 monitor, backtest, replay math, equity math, holdings), store, share cards
src/tests/                       72 Vitest tests
docs/media/                      Screenshots used in this README
```

Decision logic lives in pure, network-free modules so it can be unit-tested and previewed in the browser. The server re-runs the gate from fresh Centaur data before writing any position; the browser preview is never trusted for state changes.

## Limits and principles

- **Paper portfolio only.** CRUX places no orders, holds no funds and stores no exchange keys. Tracking and exit alerts are deterministic records, not trade execution.
- **No invented data.** When Centaur or a price feed fails, the interface says so. Missing price marks show `—` with an explanation.
- **Small samples are shown honestly.** Backer counts, scored 30D samples and denominators appear next to every win rate.
- **X import is limited to Centaur's tracked directory.** A handle that is not tracked returns a clear message. There is no X login, posting, direct messaging or scraped bio.
- **State is split by design.** Profile, rules and watchlist stay in your browser; paper positions, records and webhook events live on the server store. Clearing site data resets the local profile, and there is no account recovery.
- **Not investment advice.** Rules and scores describe public data and your own thresholds; they do not predict prices.

## Credits

Built for the [Centaur Builder Challenge](https://www.centaur.io/campaigns/builder-challenge) (December 2026). Built with [Centaur API v2](https://www.centaur.io), [Next.js 16](https://nextjs.org), [React 19](https://react.dev), [TypeScript](https://www.typescriptlang.org), [Tailwind CSS 4](https://tailwindcss.com), [Vercel](https://vercel.com) and [Vitest](https://vitest.dev). Market candles and quotes come from Hyperliquid and Yahoo Finance. X account data comes from Centaur's tracked trader directory.

**Live app:** [crux-centaur.vercel.app](https://crux-centaur.vercel.app) · **Source:** [github.com/kaelah971/crux-centaur](https://github.com/kaelah971/crux-centaur)
