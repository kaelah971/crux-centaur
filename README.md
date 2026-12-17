# CRUX — Don't just copy the call. Know what kills it.

**The permission layer for social trades.** CRUX turns a one-sentence belief into a live, structured Centaur thesis, shows who actually holds the position, runs it through your saved guardrails, and arms a paper kill-switch on the thesis' own wrong-if.

Built live on **Centaur API v2** for the [Centaur Builder Challenge](https://www.centaur.io/campaigns/builder-challenge).

- **Live app:** https://crux-centaur.vercel.app
- **Repo:** https://github.com/kaelah971/crux-centaur
- **Stack:** Next.js 16.5 (App Router) · TypeScript strict · Tailwind CSS v4 · Vitest · Vercel Functions + private Vercel Blob
- **Shareable thesis cards (X):** public share page `https://crux-centaur.vercel.app/thesis/1344?a=1` (add `&b=<your take>` to carry a belief) · live 1200×630 card PNG `https://crux-centaur.vercel.app/api/thesis-card/1344?a=1` — details in [Share a thesis card on X](#share-a-thesis-card-on-x)
- **Try the new v3 tools:** Rules Curve on `https://crux-centaur.vercel.app/portfolio?tab=track` · holdings check inside the app at `https://crux-centaur.vercel.app/portfolio?tab=holdings` (desktop sidebar **Holdings**, or Portfolio → **Holdings check**; standalone shareable page at `/holdings?symbol=BTC`) — [details](#crux-rules-curve--why-do-i-still-hold-this)
- **Tests:** 63 passing (`npm test`) — deterministic engines, policy gate, kill-switch, saved-rule suggestion pre-filter, belief-to-thesis matcher, Centaur webhook signature vectors, v2 book/track-record/autopsy/trade-read engines, share cards and v3 equity-curve math

![CRUX landing page](docs/screenshots/00-landing.png)

---

## v2 — the full kill-switch loop (what's new)

**CRUX now runs the whole loop end to end:** a live Trade Card, a live paper-book monitor backed by Centaur's real open-position book, a paper track record + Graveyard autopsy, shareable receipts, alerts and a Guard API/MCP for agents. Every verdict still dies without Centaur.

| Move | Where | What it does | Centaur + live data it relies on |
| --- | --- | --- | --- |
| **Trade Card + Copy this call** | `/trade?asset=…&thesis=…`, belief sheet, Home | One card per live thesis: the trade, **Am I late?** (live price vs the crowd's average open entry + chase tone), **Who's in it?** (backers, holdings, live long/short open interest + distinct holders, lead backer 30D win rate & scored sample), **What kills it?** (the written wrong-if), your gate verdict and every rule check. *Copy this call — open the gate* launches the Gatekeeper sheet on the Gate tab (`InspectorSheet`) to arm / refuse / override. The belief composer now returns this Trade Card for its top match instead of a bare result list. | `/theses`, `/theses/{id}` (backers, holdings), signals (`crowd-fade`, `smart-money`, early-opps, specialist-ideas, trending), `/traders/stats`, `/positions/open` |
| **Today in your book — live kill-switch monitor** | Home → **Today** (last tab, after *Market tape* and *Daily recap*) and Portfolio → Paper book | Marks every open paper ticket to live Hyperliquid / Yahoo Finance prices (paper return since lock), checks each ticket's lock-time holding backers against **Centaur's real open-position book** ("26/28 holders still in"), shows open interest (long · short) and ticket status, warnings or triggered reasons. *Sync live* re-reads Centaur; manual wrong-if confirmation still fires the kill-switch. Kept deliberately lean: one status line, holder chip, three CTAs per ticket — the detailed tape (alerts, webhook deliveries, wrong-if, reasoning) lives in the Alerts sheet, the Trade Card and the full ticket. | `/positions/open`, `/theses/{id}`, `/signals/smart-money`, signed `thesis.ended` webhooks, `/webhooks`, Hyperliquid + Yahoo prices |
| **Paper track record** | Portfolio → **Track record** | Every ticket marked from its lock price → latest price (open) or exit snapshot (closed): open paper return, all-ticket average, BTC benchmark since the first arm, edge vs BTC (simple pp difference), closed win rate, per-ticket rows. Closing a ticket now snapshots the live exit price + return. Honest limits are printed on the panel. | Ticket store + Hyperliquid / Yahoo prices + Hyperliquid 1h BTC closes |
| **Graveyard autopsy** | Portfolio → **Track record** | Observational backtest on the newest 50 ended Centaur theses (`/theses?state=ended`): end reason, citations, backers, wrong-if-on-file, and the asset's directional move in the thesis's own direction from the first daily close after the end → latest close (and → next daily close) using Hyperliquid daily candles / Yahoo Finance daily charts. Grouped by end reason, per-row table, method and unavailable-series notes. No look-ahead, no invented rows. At recording time the 50 ended theses had 25 post-end closes, an average post-end move of roughly flat (~0% in the thesis direction), 56-60% kept moving against the thesis, 100% carried a written wrong-if -> the honest read printed is *"Ended does not mean short."* | `/theses?state=ended`, `/assets`, Hyperliquid daily candles + Yahoo daily charts |
| **Shareable receipts** | Proof Ledger → expanded receipt (*Receipt page · Download PNG · Copy link*) | Public receipt page `/receipt/[id]` (evidence at decision time, wrong-if, full rule breakdown with reasons, entry/ticket/Centaur request IDs, sources) with OG/Twitter large image, and a 1200×630 PNG at `/api/receipt/[id]` built with `next/og` `ImageResponse`. | Stored Proof Ledger entry (built from live Centaur evidence + request IDs) |
| **Alerts + Telegram** | Bell in the sidebar / mobile header → Alerts sheet; Home monitor tape | Every arm, warning, kill-switch fire, close, signed `thesis.ended` webhook and webhook thesis-end creates a real alert on the shared store with unread counts. When `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` are set, each alert is also DM'd via the Telegram Bot API (fire-and-forget; never blocks). | Store alerts + webhook receiver |
| **Shareable thesis cards (X)** | Trade Card → **Share card**; belief composer → **Share this take as a card**; public `/thesis/[id]?a=<assetId>` | Opens a share sheet with a live 1200×630 card preview: **Post on X** (prefilled ≤250-char caption + share link; X unfurls the card via OG/Twitter `summary_large_image`), **Download PNG** (`Content-Disposition: attachment`), **Copy link**, **Copy caption**, **Open share page**. An optional belief (`b=`) becomes a purple “The take” line on the card. Public share page shows the card, top backers (holding vs backed only) and a *Check it against my rules* CTA into `/trade`. | Live thesis title, wrong-if, status, regime, backers/holdings, lead backer 30D stats (`/theses/{id}`, `/traders/stats`), avg crowd entry / chase (signals), `/positions/open` (open interest) |
| **CRUX Rules Curve (equity curve)** | Portfolio → **Track record** (top) · `GET /api/rules-curve` | A real forward paper equity curve, not a backtest: starts at **$1,000** on your first gate-approved paper ticket. Open tickets marked to live Hyperliquid / Yahoo prices, closed tickets exit at their stored close snapshot, equal-weight daily across what is open that day. **BTC** on the same start day is the benchmark. Cards: CRUX end value + return, BTC end value + return, edge vs BTC (pp), max drawdown vs BTC; tickets in the curve (tap → Trade Card); method + sample counts. Overrides excluded, duplicate theses collapsed, legacy arm prices backfilled from the real 1h close before arm (labelled). | Paper ticket store (lock price, close snapshot, gate verdict), daily closes (`getDailyCloseSeries`), live quotes (`getLiveQuoteForAsset`), BTC daily + live |
| **“Why do I still hold this?” holdings check** | **Portfolio → Holdings check** (`/portfolio?tab=holdings`, desktop sidebar **Holdings**) · standalone shareable `/holdings?symbol=BTC` · `GET /api/holdings-check?symbol=` | One-ticker check on the live reason behind an asset you hold: **Reason alive** / **Alive · crowded** (you're on the trap side) / **Going quiet** (stale) / **Reason ended** (invalidated, played out, expired — with date, wrong-if and citations) / **No live reason** (says so, invents nothing). Shows live price, real backers (holding vs backed-only), lead backer 30D stats, open interest, am-I-late vs crowd average entry, wrong-if, and CTAs into the Trade Card kill-switch or live theses. The in-app panel keeps search + results inside the CRUX shell; its *Shareable page* button opens the standalone public `/holdings` page. Linked from the desktop sidebar, the profile menu, Home → Today and Portfolio → Track record. | Asset theses (`/assets/{id}/theses`), thesis detail (`/theses/{id}`), signals, trader stats, `/positions/open`, live quotes, ended theses fallback |
| **CRUX Guard — REST + MCP for agents** | `POST /api/guard`, `POST /api/mcp` (JSON-RPC 2.0, stateless Streamable HTTP), `GET /api/guard` docs | The pre-trade permission check an agent calls before copying a trade: `crux_check_trade({symbol, side?, preset?})` → APPROVED / BLOCKED, every rule with actual vs threshold, failing blockers, wrong-if, price / avg crowd entry / drift, live holder counts, any open ticket. A requested side that opposes the live thesis side is blocked (`SIDE_MISMATCH`). MCP tools: `crux_check_trade`, `crux_list_tickets`, `crux_ticket_status`. | Full gate bundle: `/assets`, `/assets/{id}/theses`, `/theses/{id}`, signals, `/traders/stats`, `/positions/open` |

### Quick examples

```bash
# Guard check: may I copy a BTC long under Discipline?
curl -s -X POST https://crux-centaur.vercel.app/api/guard \
  -H 'content-type: application/json' \
  -d '{"symbol":"BTC","side":"long","preset":"discipline"}'
# → BLOCKED · 5/7 · blockers: EXIT_LIQUIDITY_TRAP_CHECK, LEAD_BACKER_WIN_RATE_FLOOR

# Same live data, Contrarian preset → APPROVED (7/7) with wrong-if, avg crowd entry, holder counts
curl -s -X POST https://crux-centaur.vercel.app/api/guard \
  -H 'content-type: application/json' \
  -d '{"symbol":"BTC","side":"long","preset":"contrarian"}'

# MCP (Claude Desktop / Cursor / any agent): POST https://crux-centaur.vercel.app/api/mcp
curl -s -X POST https://crux-centaur.vercel.app/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"crux_check_trade","arguments":{"symbol":"NVDA","side":"long","preset":"discipline"}}}'
```

**New env vars (optional):** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` enable Telegram DM forwarding of alerts. Guard and MCP need no extra keys.

**New routes:** pages `/trade` and `/receipt/[id]`; APIs `GET /api/book`, `GET /api/track-record`, `GET /api/backtest`, `GET/POST /api/guard`, `GET/POST /api/mcp`, `GET/POST /api/alerts`, `GET /api/receipt/[id]` (PNG).

**What did NOT change:** paper tickets only; no orders, no custody; no fake data; charts stay clearly labelled Hyperliquid / Yahoo; beliefs, theses, positioning, holder checks and kill-switch triggers all come from live Centaur API v2. The autopsy prints its method, sample size and missing-series count; the paper track record prints its lock/exit snapshots and benchmark method.

### Share a thesis card on X

1. **Open a Trade Card** (`/trade?asset=…&thesis=…`) → **Share card** (also in the desktop header). From the belief composer's Trade Card, hit **Share this take as a card** — your sentence is carried as the purple **The take** line on the card and share page.
2. The share sheet previews the real 1200×630 PNG from `GET /api/thesis-card/<thesisId>?a=<assetId>[&b=<belief>]` with **Post on X**, **Download PNG**, **Copy link**, **Copy caption** and **Open share page**.
3. **Post on X** opens `https://x.com/intent/post?text=…&url=…` with a caption built by `src/lib/share-card.ts` (side + symbol + claim + wrong-if + “via CRUX · live @centaur_io data”, capped at 250 chars so caption + the 23-char link stay inside X's 280). Attach the downloaded PNG for the largest preview, or just post — the share link unfurls the same card through OG/Twitter meta.
4. The public page `/thesis/<thesisId>?a=<assetId>[&b=<belief>]` renders the live card (asset + side + status, optional *The take*, claim, wrong-if, *Am I late?*, *Who's in it?*, *Open interest*), top backers with Holding / Backed only tags, and a **Check it against my rules** CTA into `/trade`. If the thesis is no longer on the live tape the page says so honestly instead of inventing data.
5. Pure helpers (`sanitizeBelief`, `thesisSharePath`, `thesisCardApiUrl`, `buildShareCaption`, `buildXIntentUrl`) are unit-tested in `src/tests/share-card.test.ts`.

### CRUX Rules Curve & "Why do I still hold this?"

**CRUX Rules Curve** (`Portfolio → Track record`, `GET /api/rules-curve`) — a real, forward paper equity curve, not a backtest:

- Starts at **$1,000** on the day you arm your first gate-approved paper ticket. Only `gateVerdictAtCreation === "APPROVED"` tickets are included — overrides are excluded; duplicate theses are collapsed to the first arm; legacy arm prices are backfilled from the real 1h close before arm (labelled).
- Each day the curve is equal-weight across the tickets open that day (rebalanced daily, no fees or slippage). Open tickets mark to live Hyperliquid / Yahoo prices; closed tickets exit at their stored close snapshot (or the 1h close before close for legacy tickets).
- **BTC** is plotted from the same start day as the benchmark. The panel shows the curve SVG, CRUX vs BTC end values, edge (simple pp difference), max drawdown for both, the tickets in the curve (tap → Trade Card), and the method + sample counts.
- Pure math lives in `src/lib/equity-math.ts` (`simulateRulesCurve`, 8 unit tests); server assembly lives in `src/lib/rules-curve.ts`. No fabricated history: the curve starts small (your actual tickets), and grows as you arm, sync and close tickets — the equity-curve counterpart to the static 30D snapshots.

**"Why do I still hold this?"** (`Portfolio → Holdings check` at `/portfolio?tab=holdings`, `GET /api/holdings-check?symbol=BTC`) — a one-ticker check on the live Centaur reason behind an asset you hold:

- **Where to find it inside the app:** open **Portfolio → Holdings check** (`/portfolio?tab=holdings`), or click **Holdings** in the desktop sidebar (first-class nav item). On mobile, tap **Portfolio → Holdings check**, or open the profile menu (avatar pill) → **Holdings check**. Home → Today ("Your loop") and Portfolio → Track record also link straight to it.
- The same check is rendered inside the CRUX shell (`HoldingsPanel`, with search + live results in place) and as a standalone shareable page at `/holdings?symbol=BTC` for sending to someone outside the app; the panel's *Shareable page* button and the public page's *Open in CRUX* button connect the two.

- Resolves the ticker the same way Guard does, then reads the asset's live directional thesis (or the most recent ended one):
  - **Reason alive** — Centaur still tracks the thesis (`active` / `emerging`): backers, who is actually holding vs backed-only, lead backer 30D stats, open interest, am-I-late vs average crowd entry, and the wrong-if.
  - **Alive · crowded** — thesis is live but the crowd is already stacked on your side (Exit-Liquidity Trap trap side = thesis side): late exit risk is the point.
  - **Going quiet** — thesis is `stale` (no recent backer voices).
  - **Reason ended** — Centaur ended it (`invalidated` / `played_out` / `expired`) with date, the wrong-if it had, citations when present, and "what's your new reason?" copy.
  - **No live reason** — no live thesis on that ticker: CRUX says so instead of inventing one and tells you to write your own reason + wrong-if.
- Unknown tickers return a plain 404 message. Live prices are Hyperliquid / Yahoo; reasons, backers and positioning are Centaur API v2; paper only. Search from the in-app panel stays on `/portfolio?tab=holdings&symbol=<ticker>`; the standalone page lives at `/holdings?symbol=<ticker>`.

### What the trader does after the verdict

- **Blocked** — the Gate sheet now puts the next step directly under the verdict:
  1. **Find a trade that passes {preset}** (primary CTA) → Portfolio → Watchlist, where live Centaur theses are re-ranked against your saved rules.
  2. **Skip & log refusal** → writes a `TRAP_BLOCKED` receipt (evidence + rule breakdown + request ID) to the Proof Ledger.
  3. **Override anyway** → expands a written-reason box (≥ 12 chars); arming logs every failed rule + your reason as a `CONTRARIAN_OVERRIDE` receipt and flags the paper ticket.
  4. If only **Max entry price drift** failed, the trade is simply early/chasing — wait for a pullback and re-check; the verdict recomputes from live Centaur data. Or deliberately switch preset (Explorer / Contrarian) and the same data re-verdicts instantly.
- **Approved** — **Arm paper kill-switch** (snapshots backers, holdings, wrong-if and policy; logs a receipt; ticket shows up in Today and Paper book), *Re-read the trade card*, or *Not now*.
- **After arming** — Today tab watches it: **Sync live** re-reads Centaur, signed webhooks auto-fire on `thesis.ended`, a warning or fired kill-switch shows the exact reason. When the reason is dead (or you want to archive), open the full ticket → **Close** → exit snapshot is stored → it moves into the **Paper track record** (open/closed return, BTC benchmark, win rate).

### What the Paper book is for

Paper tickets are CRUX's **kill-switch watch on a copied trade — without placing an order**. Arming doesn't buy anything; it snapshots the live thesis, the backers, who actually held, the wrong-if and your policy at that moment, then keeps checking Centaur for you:

1. **It watches the reason after you copy.** *Sync live* re-reads Centaur: thesis ended/stale, backer attrition, holding-backed backers exiting, leaders reversing. Any breach moves the ticket to WARNING or fires the kill-switch, writes a receipt and raises an alert. Signed `thesis.ended` webhooks fire matching tickets automatically.
2. **It shows who is still in it.** Each open ticket checks the lock-time holding backers against Centaur's real `/positions/open` book ("4/4 holders still in") and shows live long/short open interest.
3. **It lets you rehearse the exits.** *Stress-test* simulates holding-backed backers leaving (nothing is saved); *Wrong-if hit* is the manual kill-switch when the condition actually happened.
4. **It proves the rules.** Open tickets are marked to live prices (paper return since lock) and closed tickets keep their exit snapshot — feeding the Paper track record and continuously appending receipts to the Proof Ledger. Paper only: no orders, no custody, no exchange keys.
5. **One open ticket per thesis** — arming the same thesis again returns *"Already armed"* pointing at the existing ticket (sync, close or override that one instead of stacking 0.00% duplicates).

Where: Home → **Today** is the lean live view; Portfolio → **Paper book** is the full ticket workspace (wrong-if, backer integrity, stress-test, wrong-if hit, close); Portfolio → **Track record** aggregates the results.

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
| **Home** (`/app`) | **Market tape** (default, former Overview): a real S&P 500 area chart with 1D/1W/1M/1Y ranges, breadth headline, real 24h top movers with sparklines, themes 24h bars, latest thesis cards and a compact checklist. **Daily recap**. **Today** (last tab): lean paper-book monitor + today's featured Trade Card (hydrated with live open interest) + latest live theses |
| **Theses** | `/theses` | *Discover* (What do you believe? composer, idea of the day, topic tabs, live thesis cards) and *My theses* (All / Saved / Created / Following / Paper / Archived) |
| **Search** | `/search` | One search across live assets, structured theses, themes and tracked X traders; searching a trader opens their real profile preview |
| **Terminal** | `/terminal` | Live OHLC candlestick chart (1D/1W/1M/1Y) with volume, real 24h change, Centaur average-entry overlay, compact positioning metrics, Centaur read, top thesis and the Gatekeeper |
| **Portfolio** | `/portfolio` | *Paper book* (armed kill-switch tickets), *Holdings check* (in-app "Why do I still hold this?" ticker check; search stays on `?tab=holdings&symbol=…`), *Track record* (Rules Curve, track record, autopsy), *Watchlist* (saved assets/theses + live "Matched to your rules"), *Rules* (presets, fine-tune, reset, universe, X account) and *Proof ledger* (receipts, Graveyard, webhooks) |

On desktop the left sidebar is collapsible and lists **Home, Theses, Search, Terminal, Portfolio** plus a first-class **Holdings** stop (`/portfolio?tab=holdings`). On mobile the floating bottom bar keeps five tabs with **Search** as the raised centre action, and Holdings is one tap away under **Portfolio → Holdings check** or in the profile menu (avatar pill) → **Holdings check**. The standalone `/holdings` page remains link-shareable and its *Open in CRUX* button lands straight on the in-app Holdings tab.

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

## Demo video — full app walkthrough (2:18)

[![Watch the CRUX walkthrough](docs/crux-walkthrough-poster.jpg)](docs/crux-walkthrough.mp4)

- **File:** [`docs/crux-walkthrough.mp4`](docs/crux-walkthrough.mp4) — 1920×1080, 30 fps, H.264 / AAC, **2 min 18 sec**, 19.1 MB (under X's 140-second standard-account upload limit)
- **Preview strip:** [`docs/crux-walkthrough-sheet.jpg`](docs/crux-walkthrough-sheet.jpg)
- **What it is:** one continuous screen recording of the live production app, voiced end to end in a calm, teachable narration. Real Centaur data and live Yahoo Finance / Hyperliquid charts (recorded Dec 16, 2026). The cursor and violet click rings are real — driven in Chromium during the live take. Twelve silent loading pauses were jump-cut and the finished cut was sped up 4.5% in post so the voiceover stays unhurried while the total lands near two minutes (X-safe). Uncut raw takes are kept locally (not committed).
- **Order:** Landing → Home live tape (S&P 500 chart, top movers, 24h themes, Centaur trap count) → Theses (type a belief → live thesis matches with wrong-if) → Terminal (BTC 1W candles, Centaur read, thesis card) → Gatekeeper (Discipline **Blocked** → Contrarian **Approved** → Discipline **Blocked**) → Portfolio Paper book (two armed tickets + Stress-test simulation) → Watchlist → Proof Ledger (receipt expanded with rule breakdown and Centaur request IDs) → Thesis Graveyard + Webhook channel (**Active**) → closing card.
- **Voiceover beats:** 19 sentences generated with MiniMax Speech 2.8 HD (`Calm_Woman`, 1.04×, calm/neutral) and timed to the live recording timeline.

---

## 3-minute judge walkthrough (live deployment)

Open **https://crux-centaur.vercel.app**. The landing page is static marketing only (no sidebar, no tab bar, no live API calls); **Open app** leads to `/app`.

### 1. Onboard in 30 seconds (or skip)

First visit opens **How do you want to start?** (localStorage is empty). Pick either path:

- **Tune it to me** → select *Stocks* + *Crypto* → *AI & compute* + *Crypto & liquidity* → type **"AI capex keeps running hot into 2027"** → **Show the trade** → the Starter read maps it to live Centaur theses (e.g. ARTY / NVDA / memory theses), shows the overlap and wrong-if. **Continue** → **Connect your X** → type `KillaXBT` → **Import** (real tracked profile, 244.1K followers, 54.9% 30D win rate over 71 scored positions, 6 live theses) → **Continue** → **Enter CRUX**.
- **I know my way** → lands on Home immediately with a neutral feed. You can retune later from the profile pill → *Retune interests & belief*.

On mobile, the profile pill is top-right; on desktop it is the row at the bottom of the sidebar. To replay onboarding on the same browser, use the profile pill → *Retune interests & belief*.

### 2. Home reads the live tape

1. **Home** (`/app`): greeting, compact universe chips (*For you*, *All*, Stocks, Crypto, ETFs & indices, Commodities) and **Overview / Daily recap**.
2. The hero card is a **real live market chart**: S&P 500 1D/1W/1M/1Y (Yahoo Finance) with breadth (*43 up ? 15 down*, average move) and the Centaur tape count (*47 traps of 64 flagged setups*).
3. **Top movers** shows six real 24h movers with live prices, % change and sparklines (Hyperliquid for crypto, Yahoo Finance for listed assets). **Themes ? 24h** shows equal-weight live moves across Centaur's live-thesis themes.
4. **Get started** appears only while incomplete and shrinks to action pills; **Latest theses** uses compact cards.

### 3. Theses: belief → thesis, and My theses

5. Open **Theses** (`/theses`). In **Discover**, type a sentence in *What do you believe?* and press Enter — the global belief sheet maps it to live theses with shared terms and wrong-if. Example: *"memory demand outruns supply for years"* → DRAM / MU / memory-related theses.
6. The **Idea of the day** card is the highest-importance live thesis; it shows must-be-true and wrong-if side by side. Use the topic pills to filter, and **Start with this idea** to follow a thesis and jump to its Terminal.
7. Switch to **My theses**: All / Saved / Created / Following / Paper / Archived. Your written premise appears under Created with its closest live match; every tab has a real empty state and all actions persist in `localStorage` (`crux.app.v1`).

### 4. Search across the universe

8. Open **Search** (`/search`). Type a ticker/theme like `memory` for live assets and theses. Type `Killa` (or `Serenity`) under *X traders* to find tracked X accounts; clicking **Preview** opens the real Centaur profile card with 30D performance and live theses — the same Import flow as onboarding.

### 5. Terminal and the Gatekeeper sheet

9. Open **Terminal** (`/terminal`). The ticker strip shows live Centaur open returns; the **Universe** panel filters All / Traps / Stealth / Momentum / Neutral and searches tickers or thesis titles.
10. Select any asset. **BTC** loads real **Hyperliquid 15m/1h/1d candles**; listed stocks/ETFs/commodities load **Yahoo Finance** candles. Switch **1D / 1W / 1M / 1Y**; the chart shows real highs, lows, volume and a dashed **Centaur average-entry** overlay when it sits in range.
11. The header shows live price, 24h change, high/low and source. A compact metrics row gives Crowd, Leaders, Centaur open return and average entry; **Centaur read** lists only the live views and **Top thesis** shows the claim and wrong-if. **Open gate** / **Read thesis** open the Gatekeeper.

### 6. Portfolio: paper book, matched rules, saved rules, receipts

15. **Portfolio → Paper book** (`/portfolio?tab=paper`): production currently has **2 armed paper tickets** — COHR (12/12 backers, 4/4 holding) and CRWV (14/14 backers, 2/2 holding). Each shows its wrong-if, backer integrity bars and actions: **Sync live** (re-reads Centaur and moves `ARMED → WARNING → KILL_SWITCH_TRIGGERED`), **Stress-test** (clearly labelled deterministic what-if exodus), **Wrong-if hit** (two-tap confirm), **Close**, and *More details* (must-be-true, crux, lead backer, prices, request IDs). **Paper tickets only — CRUX never places orders.**
16. **Portfolio → Holdings check** (`/portfolio?tab=holdings`, also the desktop sidebar **Holdings** item): type any ticker you hold (or tap a chip) to see the live Centaur reason behind it — Reason alive / Alive · crowded / Going quiet / Reason ended / No live reason — with live price, backers holding vs backed-only, lead backer 30D stats, open interest, am-I-late vs crowd average entry, the wrong-if and CTAs into the Trade Card kill-switch. Searching stays inside the shell at `?tab=holdings&symbol=<ticker>`; *Shareable page* opens the standalone `/holdings?symbol=<ticker>` page.
17. **Portfolio → Watchlist** (`/portfolio?tab=watchlist`): the **Matched to your rules** section calls `/api/suggest` with your saved policy. Under Discipline it evaluates 9 live candidates and shows **4 passing** — CRWV, CIBR, NCLD, COHR — each with lead backer, 30D win rate and scored sample, and an **Open gate** button that deep-links straight into that thesis on the Terminal Gate tab. Saved assets and saved/following theses appear below.
18. Change a preset in **Rules**, then return to Watchlist: *Matched to your rules* refetches with the new policy and the list/count updates (e.g. Explorer loosens the sample and win-rate floors). Rules are saved automatically on the device, and the server re-runs them from fresh evidence before any ticket is armed.
19. **Portfolio → Rules** (`/portfolio?tab=rules`): Discipline / Explorer / Contrarian presets, collapsible fine-tune sliders and toggles, *Reset to Discipline*, your tuned universe, connected X account, and an explanation of how rules drive gates, matched ideas and kill-switches.
20. **Portfolio → Proof ledger** (`/portfolio?tab=ledger`): summary tiles, filterable expandable receipts (evidence snapshot, rule breakdown, sources, Centaur request IDs), the **Thesis Graveyard** (real recently ended theses with citations) and the **Webhook channel** (live endpoint registered with Centaur, verified signed deliveries including a real `positioning.crowd_fade.updated` event).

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
| `GET /v2/assets?assetIds=…` + `GET /v2/assets?search=…` | Ticker symbols, names, resolved asset classes; ticker resolution for Guard | Everywhere tickers or market filters appear; CRUX Guard symbol lookup |
| `GET /v2/positions/open?assetIds=…&limit=…` | Live open positions per asset: direction, trader, entry, current mark, open return | Trade Card open interest, "Who's actually in it", Live Kill-Switch Monitor holdings check ("still in" vs exited lock backers) |
| `POST/GET /v2/webhooks` + inbound `thesis.ended` / `positioning.*` | Endpoint registration, signed deliveries, automatic kill-switch firing | Webhook channel panel, immediate ticket sync |

All Centaur reads go through the server-only client in `src/lib/centaur.ts` (key never reaches the browser; TTL cache + Next Data Cache). If Centaur is unavailable, CRUX shows an explicit error and **never falls back to mock data**.

**Market prices for the charts** are a separate, clearly labelled layer: Hyperliquid public candles for crypto and Yahoo Finance chart/spark endpoints for listed stocks, ETFs, indices and commodities (cached server-side, source printed on every chart). Centaur is still the product: positioning, theses, backers, trader stats, gates and kill-switch triggers all come from Centaur. If a price provider fails, the chart shows an explicit unavailable state.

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
- **Real market charts, clearly sourced.** Candles, sparklines and 24h changes come from live public market feeds (Hyperliquid for crypto, Yahoo Finance for listed assets) and are labelled in the UI. Centaur supplies all positioning, theses, backers and trader stats, including the average-entry overlay. If a price feed fails or a private ticker is unlisted, the chart says so ? it is never fabricated. Themes ? 24h is an equal-weight move across the live-thesis basket.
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
| `src/components/app/HomeClient.tsx`, `Charts.tsx` | Live market hero chart, top movers, themes 24h bars, compact checklist and recap; SVG area/candlestick/sparkline charts |
| `src/components/app/ThesesClient.tsx`, `ThesisCard.tsx` | Discover / My theses, premise & paper ticket cards, thesis cards |
| `src/components/app/TerminalClient.tsx` | Live candlestick terminal, universe filters, Centaur read, compact thesis panel, Gatekeeper launch & deep links |
| `src/components/app/SearchClient.tsx` | Search across assets, theses, X traders |
| `src/components/app/PortfolioClient.tsx`, `HoldingsPanel.tsx`, `HoldingsSearch.tsx`, `XConnect.tsx`, `NewThesisSheet.tsx` | Portfolio tabs (incl. in-app Holdings check), in-shell holdings panel + ticker search, real X lookup/import panel, global belief sheet |
| `src/components/InspectorSheet.tsx`, `WatchbookClient.tsx`, `LedgerClient.tsx`, `GuardrailControls.tsx` | Gatekeeper sheet, paper book, proof ledger/graveyard/webhooks, guardrail controls (re-homed into the white/violet theme) |
| `src/lib/market.ts`, `market-types.ts`, `belief-engine.ts`, `thesis-view.ts`, `feed.ts` | Live price/candle providers (Hyperliquid + Yahoo Finance) with caching, deterministic belief matcher, client-safe helpers, pulse/recap models |
| `src/lib/app-store.ts`, `rules-store.ts`, `checklist.ts`, `ui-store.ts`, `toast-store.ts` | Local-first profile/saved memory, saved rules, checklist, overlays, toasts |
| `src/lib/centaur.ts`, `hydrate.ts`, `crux-engine.ts`, `policy-engine.ts`, `store.ts`, `ledger.ts`, `webhook-signature.ts`, `webhook-status.ts` | Server Centaur client/hydration and deterministic domain engines |
| **v2/v3 libs:** `book-engine.ts`, `trade-read.ts`, `monitor.ts`, `backtest.ts`, `guard.ts`, `alerts.ts`, `share-card.ts`, `equity-math.ts`, `rules-curve.ts`, `holdings.ts` | Pure book/track/autopsy/trade-read math, live book + track-record builder, Graveyard autopsy, Guard check, alerts + Telegram delivery |
| **v2/v3 UI & routes:** `TradeCard.tsx`, `TradePageClient.tsx`, `BookMonitor.tsx`, `TrackRecordPanel.tsx`, `BacktestPanel.tsx`, `RulesCurvePanel.tsx`, `HoldingsPanel.tsx`, `HoldingsSearch.tsx`, `AlertsSheet.tsx`; `/trade`, `/receipt/[id]`; `/api/{book,track-record,backtest,guard,mcp,alerts,receipt/[id],thesis-card/[id],rules-curve,holdings-check}` and `/thesis/[id]`, `/holdings` | Trade Card + Copy-this-call flow, Today-in-your-book monitor, paper track record, Graveyard autopsy, Rules Curve panel, in-app Holdings check inside Portfolio + standalone `/holdings` page, alerts centre, public receipt page + PNG, Guard REST + MCP |
| `src/app/api/*` | Radar, inspect, suggest, tickets, ledger, card, belief, X lookup/search, webhooks, **market overview & chart** (`/api/market/overview`, `/api/market/chart`) |
| `src/tests/*` | 63 Vitest tests (engines, belief matcher, webhook vectors, v2 book / track-record / autopsy / trade-read, share cards, v3 equity curve math) |
| `docs/DEMO_SCRIPT.md`, `docs/X_POST.md` | Recording script and submission copy |

---

## Demo & submission

- **Demo video (2:18 screen walkthrough):** [`docs/crux-walkthrough.mp4`](docs/crux-walkthrough.mp4) · poster `docs/crux-walkthrough-poster.jpg` · preview strip `docs/crux-walkthrough-sheet.jpg`
- **Demo script:** [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- **X post copy:** [`docs/X_POST.md`](docs/X_POST.md)
- **Live app:** https://crux-centaur.vercel.app

Built for the Centaur Builder Challenge — **Dec 16, 2026**.
