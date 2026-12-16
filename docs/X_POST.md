# X Post, Reply & DM Copy

## Main post (attach the 2-minute video)

```text
Built CRUX for the @centaur_io Builder Challenge:

A permission layer for social trades — blocks crowded-side exit-liquidity traps, vets backers + wrong-if, and arms a kill-switch that fires when the thesis breaks.

Live: crux-centaur.vercel.app
```

Character count: ~245 / 280. `@centaur_io` is tagged; the live link is included.

### First reply (post immediately under your own post)

```text
Code + 10-minute judge guide (28 tests, live data, signed Centaur webhooks):
github.com/kaelah971/crux-centaur

Built with Next.js 16 + Centaur API v2: Crowd Fade, Smart Money vs Crowd, Early Opportunities, Specialist Ideas, Trending, Theses + backers, trader stats and webhooks.
```

### Optional second reply

```text
What I learned building against the real API:
• signals live at /v2/signals/*, not /position-intelligence
• mustBeTrue / wrongIf are single strings; debates carry one crux
• only 18 of 38 NVDA thesis backers actually hold a position — snapshot holdings, not just voices
```

## DM to @centaur_io (submission)

```text
Hey Centaur team — here's my Builder Challenge submission for CRUX.

Demo post on X: <PASTE LINK TO YOUR X POST>
Live app: https://crux-centaur.vercel.app
GitHub: https://github.com/kaelah971/crux-centaur

CRUX is an exit-liquidity radar + thesis kill-switch on Centaur API v2: it gates social trades against live crowd/leader positioning, backer holdings and track records, then monitors armed theses for invalidation (thesis ended, backer exodus, holding-backed backers exiting, Smart Money reversal) and logs every decision in a Proof Ledger. The live deployment's signed webhook endpoint (thesis.ended + positioning updates) is ACTIVE and verified.

Thanks!
```

## Pre-submission checklist

- [ ] Centaur account registered on the campaign page with the same email + X handle (partner upgrade — webhooks.manage is already active on the live key).
- [ ] Video recorded and posted natively on X from your account, tagging **@centaur_io**.
- [ ] Post copy mentions the live app link `https://crux-centaur.vercel.app`.
- [ ] Reply with GitHub link `https://github.com/kaelah971/crux-centaur`.
- [ ] DM sent to **@centaur_io** with the demo post link + live link/GitHub (per the campaign page's four steps).
- [ ] Verify the live app loads one last time in an incognito window (no login needed).
- [ ] Done before **Dec 16, 2026, 23:59 UTC** (00:59 Dec 17 UTC+1).

## If you want to reset the demo data before recording

The live Proof Ledger currently contains real actions taken during setup (2 refused traps, 2 approved kill-switch tickets). That is good social proof — leave it. If you want a clean slate:

```powershell
cd crux
$env:CRUX_STORE_DRIVER='blob'
node --env-file=.env.local --conditions=react-server --import tsx scripts/init-state.mts --reset
```

If you reset the store, the verified webhook delivery log is cleared too; send a fresh test delivery with:

```bash
node --env-file=.env.local scripts/register-webhook.mjs --test https://crux-centaur.vercel.app/api/webhooks/centaur
```
