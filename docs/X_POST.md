# X Post, Reply, DM Copy & Checklist

## How to post

1. Attach **`docs/crux-walkthrough.mp4`** (2:18) to the **main post** below and publish it.
2. Post replies **1–10** under it, one at a time, in order.
3. Add one reply with the GitHub link (tweet 10 already has it, or use the short reply copy in the checklist).
4. Send the DM to `@centaur_io` with the link to the main post.

---

## Main post (attach the 2:18 video)

```text
Traders copy the call. Few ask what would kill it.

I built CRUX for the @centaur_io Builder Challenge: a permission layer for social trades.

Real charts. Live Centaur data. Your rules. A paper kill-switch on every thesis.

2-min demo below. Try it: crux-centaur.vercel.app
```

Character count: **274 / 280**. `@centaur_io` is tagged, the video is attached, and the live link is in the post.

---

## Detailed thread (post as replies, in order)

### 1/10 — The problem

```text
X and Telegram are full of trade calls. By the time a call is loud, the crowd is already crowded, and you may be the exit liquidity.

CRUX asks a better question before you act: is this idea still true, who is really in the trade, and what would prove it wrong?
```

### 2/10 — What CRUX is

```text
CRUX is a permission layer between the call and your money.

You don't start with a ticker. You start with a belief.

Type: "AI capex keeps running hot into 2027."

CRUX maps that sentence to live Centaur theses, each with a claim, a wrong-if, and the terms that overlap.
```

### 3/10 — Tracked X traders

```text
You can also import a Centaur-tracked X trader and follow the theses they back.

No X login, and only handles Centaur actually tracks. You can save ideas, follow them, or start a trade from one.
```

### 4/10 — Home: the live tape

```text
Home is your live tape:

- Real S&P 500 chart from Yahoo Finance (1D to 1Y)
- Breadth: how many assets are up or down
- Top movers and 24h themes
- Centaur's live count of crowded traps

No fake data. If a source is missing, it says so.
```

### 5/10 — Terminal: the trading desk

```text
Terminal is the trading desk.

- Real candles: Hyperliquid for crypto, Yahoo Finance for stocks, ETFs and commodities
- Volume, live price, 1D to 1Y ranges
- Centaur's live read: crowd positioning, leaders, open return, average crowd entry
- Top thesis and its wrong-if
```

### 6/10 — Rules decide permission

```text
Now the part that matters: permission.

Your rules check every idea:
- Is the crowd crowded on the other side?
- Lead backer's 30-day win rate and sample
- How far price has run (chase)
- Is there a live thesis with a written wrong-if?

Every pass or fail shows its real number.
```

### 7/10 — Same data, different rules

```text
Same live data. Different rules. Different answer.

Under Discipline, Bitcoin is Blocked: crowd is crowded long, and the lead backer fails the win-rate floor.

Switch to Contrarian → Approved. It still needs a live thesis and a written wrong-if.

Back to Discipline → Blocked.
```

### 8/10 — Paper tickets + kill-switch

```text
Approved ideas can be armed as paper tickets. Paper only: CRUX never places orders and takes no custody.

Arming one locks the wrong-if and snapshots real backers and holdings.

Sync live re-reads Centaur. Stress-test simulates backers leaving and shows if the kill-switch fires.
```

### 9/10 — Proof Ledger, Graveyard, webhook

```text
Every decision leaves a receipt in the Proof Ledger:

- The evidence snapshot at that moment
- The full rule breakdown
- Centaur request IDs and sources

Plus a Thesis Graveyard of real theses Centaur ended (with citations) and a live, signed webhook channel.
```

### 10/10 — Close + links

```text
CRUX doesn't tell you what to buy.

It tells you whether you're allowed to copy the call at all, and what would prove you wrong.

Built on Centaur API v2. Real live data. Paper tickets only.

Try it: crux-centaur.vercel.app
Code: github.com/kaelah971/crux-centaur
```

Every post above is under 280 characters. All numbers described (Blocked/Approved verdicts, ticket counts, trap counts) come from the live app and change with the live tape.

---## DM to @centaur_io (submission)

```text
Hey Centaur team — here's my Builder Challenge submission for CRUX.

Demo post on X: <PASTE LINK TO YOUR X POST>
Live app: https://crux-centaur.vercel.app
GitHub: https://github.com/kaelah971/crux-centaur

CRUX is a permission layer for social trades built on Centaur API v2. You start from one sentence ("AI capex keeps running hot into 2027") and CRUX maps it to live structured theses using a deterministic belief engine. You can connect a tracked X account via Centaur's trader directory to follow the live theses it backs. Every idea passes a Gatekeeper sheet with saved guardrails (Discipline / Explorer / Contrarian or custom): trap side, lead-backer 30D win rate and scored sample, entry drift, wrong-if, liveness. Approved ideas become paper tickets with a kill-switch on the thesis' wrong-if; "Sync live" re-reads Centaur and fires on thesis ended, backer exodus past your limit, holding-backed backers exiting, a leadership reversal or a signed webhook event. Every decision lands in a Proof Ledger with evidence snapshots, rule breakdowns, citations, a Thesis Graveyard and an ACTIVE verified webhook channel.

Thanks!
```

## Pre-submission checklist

- [ ] Centaur account registered on the campaign page with the same email + X handle.
- [ ] Video recorded and posted natively on X from your account, tagging **@centaur_io**.
- [ ] Post mentions the live app link `https://crux-centaur.vercel.app`.
- [ ] Reply with the GitHub link `https://github.com/kaelah971/crux-centaur`.
- [ ] DM sent to **@centaur_io** with the demo post link + live link/GitHub.
- [ ] Open the live app in an incognito window once: landing → **Open app** → onboarding → Home.
- [ ] Done before **Dec 16, 2026, 23:59 UTC** (00:59 Dec 17 UTC+1).

## If you want to reset the demo data before recording

The live Proof Ledger currently contains real actions taken during setup (refused traps, approved paper tickets killed-switched/armed). Those are good social proof — leave them. The on-device profile/onboarding is per-browser; use incognito or **profile pill → Retune interests & belief** to replay onboarding without touching server state.

If you really want a clean server store:

```powershell
cd crux
$env:CRUX_STORE_DRIVER='blob'
node --env-file=.env.local --conditions=react-server --import tsx scripts/init-state.mts --reset
```

That clears the verified webhook delivery log too; send a fresh test delivery with:

```bash
node --env-file=.env.local scripts/register-webhook.mjs --test https://crux-centaur.vercel.app/api/webhooks/centaur
```
