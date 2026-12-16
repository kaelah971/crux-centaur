# X Post, Reply, DM Copy & Checklist

## Main post (attach the 2:18 video)

Attach **`docs/crux-walkthrough.mp4`** to this single post. No thread: ~1,580 characters / 260 words, matched to the length and flow of other Builder Challenge posts (one hook, one "I built" line, an arrow list of what it does, one punchline, links). Every piece of jargon ("wrong-if") is explained in plain words with a real example.

```text
Trade feeds are loud. By the time a call is trending, the crowd is already full — and late copiers become exit liquidity.

For the @centaur_io Builder Challenge, I built CRUX: a permission layer that checks a trade before you copy it.

What it does:
→ Starts with a belief, not a ticker. Type "AI capex keeps running hot into 2027" and CRUX maps it to live Centaur theses, each with the claim and a written wrong-if — the exact condition that would break it.
→ Shows real live charts: Hyperliquid candles for crypto, Yahoo Finance for stocks, ETFs and commodities, with Centaur's crowd positioning, open return and top thesis underneath.
→ Runs your own rules before you act. Discipline, Explorer or Contrarian: trap side, lead backer's 30D win rate, chase, and a written wrong-if. Every pass or fail shows its real number.
→ Turns approved ideas into paper tickets with a kill-switch locked to the wrong-if. Example: the Bitcoin rebound thesis breaks if BTC breaks below the washout low. Sync live re-reads Centaur; Stress-test simulates backers leaving and shows if the switch fires.
→ Leaves a receipt for every decision in the Proof Ledger: evidence snapshot, rule breakdown, Centaur request IDs — plus a Graveyard of real theses Centaur already ended, and a live, signed webhook.

CRUX doesn't tell you what to buy. It shows the idea, who's really in the trade, and the exact condition that proves it wrong — before you copy the call.

Paper tickets only · Built on Centaur API v2

Try it live: crux-centaur.vercel.app
Open-source repo: github.com/kaelah971/crux-centaur
2-minute walkthrough attached.
```

### Ultra-short fallback (274 chars, only if long posts aren't available)

```text
Traders copy the call. Few ask what would kill it.

I built CRUX for the @centaur_io Builder Challenge: a permission layer for social trades.

Real charts. Live Centaur data. Your rules. A paper kill-switch on every thesis.

2-min demo below. Try it: crux-centaur.vercel.app
```

---

## Short DM to @centaur_io (submission)

```text
Hey Centaur team — here's my Builder Challenge submission for CRUX.

Demo post on X: <PASTE LINK TO YOUR X POST>
Live app: https://crux-centaur.vercel.app
GitHub: https://github.com/kaelah971/crux-centaur

CRUX checks a social trade before you copy it: type a belief and it maps to live Centaur theses, checks the trade against your own rules, and turns approved ideas into paper tickets with a kill-switch tied to the thesis' wrong-if. Every decision gets a receipt in the Proof Ledger. Paper tickets only.

Built on Centaur API v2. Thanks!
```

## Longer DM (only if the team asks for more detail)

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
- [ ] Reply with the GitHub link `https://github.com/kaelah971/crux-centaur` (also already in the post).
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
