# X Post, Reply, DM Copy & Checklist

## Main post — single long-form post (attach the 2:18 video)

Attach **`docs/crux-walkthrough.mp4`** to this post. No thread needed: everything is in one post (2,856 characters, 496 words — needs X long posts; limit is 25,000 characters).

```text
Most people copy a trade call without asking one question: what would prove this wrong?

I built CRUX for the @centaur_io Builder Challenge. It's a permission layer for social trades: real live charts, live Centaur data, your own rules, and a paper kill-switch on every thesis.

Here's the whole app, in plain English.

1. The problem
X and Telegram are full of trade calls. By the time a ticker is loud, the crowd is already crowded, and you may be the exit liquidity. CRUX checks the trade before you copy it.

2. Start with a belief, not a ticker
You type a sentence: "AI capex keeps running hot into 2027." CRUX maps it to live Centaur theses, each with a claim, a wrong-if, and the terms that overlap. You can save an idea, follow it, or start a trade from it. You can also import a Centaur-tracked X trader (no X login, only tracked handles) and follow the theses they back.

3. Home is your live tape
• Real S&P 500 chart from Yahoo Finance (1D to 1Y)
• Breadth: how many assets are up or down
• Top movers and 24h themes
• Centaur's live count of crowded traps
No fake data. If a source is missing, it says so.

4. Terminal is the trading desk
• Real candles: Hyperliquid for crypto; Yahoo Finance for stocks, ETFs, indices and commodities
• Volume, live price, 1D to 1Y ranges
• Centaur's live read: crowd positioning, leaders, open return, average crowd entry
• The top thesis and its wrong-if

5. Permission comes from your rules
Your saved rules check every idea before you can act:
• Is the crowd crowded on the other side?
• Lead backer's 30-day win rate and scored sample
• How far the price already ran (chase)
• Is there a live thesis with a written wrong-if?
Every pass or fail shows its real number.

6. Same live data, different rules
Under Discipline, Bitcoin is Blocked: the crowd is crowded long, and the lead backer fails the win-rate floor.
Switch to Contrarian → Approved. It still requires a live thesis and a written wrong-if.
Back to Discipline → Blocked again.

7. Paper tickets with a kill-switch
Approved ideas can be armed as paper tickets. Paper only: CRUX never places orders and takes no custody.
Arming one locks the wrong-if and snapshots real backers and holdings.
Sync live re-reads Centaur. Stress-test simulates backers leaving and shows whether the kill-switch fires.

8. Every decision leaves a receipt
The Proof Ledger stores the evidence snapshot, the full rule breakdown, and Centaur request IDs. There's also a Thesis Graveyard of real theses Centaur ended (with citations) and a live, signed webhook channel.

CRUX doesn't tell you what to buy. It tells you whether you're allowed to copy the call at all, and what would prove you wrong.

Built on Centaur API v2. Real live data. Paper tickets only.

Try it: crux-centaur.vercel.app
Code: github.com/kaelah971/crux-centaur

2-minute walkthrough video below.
```

### If long posts aren't available on the account (274-char fallback)

```text
Traders copy the call. Few ask what would kill it.

I built CRUX for the @centaur_io Builder Challenge: a permission layer for social trades.

Real charts. Live Centaur data. Your rules. A paper kill-switch on every thesis.

2-min demo below. Try it: crux-centaur.vercel.app
```

---

## DM to @centaur_io (submission)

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
- [ ] Reply with the GitHub link `https://github.com/kaelah971/crux-centaur` (also already in the long post).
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
