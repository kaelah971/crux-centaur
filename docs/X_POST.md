# X Post, Reply, DM Copy & Checklist

## Main post (attach the 2-minute video)

```text
Built CRUX for the @centaur_io Builder Challenge:

Say what you believe. CRUX maps it to a live thesis, gates it against crowd positioning, backer holdings + your rules, and arms a paper kill-switch on its wrong-if.

Live: crux-centaur.vercel.app
```

Character count: **246 / 280**. `@centaur_io` is tagged; the live link is included.

### First reply (post immediately under your own post)

```text
Code + 3-minute judge walkthrough (35 tests, live Centaur API v2):

github.com/kaelah971/crux-centaur

Onboarding turns one sentence into a live thesis, connects a tracked X account, and gates every idea with saved rules. Paper tickets only — no orders, no custody.
```

### Optional second reply

```text
What I built on top of the live API:
• /v2/theses + backers + /v2/traders/stats → gate rules with real denominators
• backed ≠ holding: snapshot who actually holds a position
• fixed-income-style concept matcher turns plain English into live theses
• active signed webhook endpoint (thesis.ended + positioning updates)
```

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
