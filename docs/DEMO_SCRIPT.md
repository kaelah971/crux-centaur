# CRUX — 2-Minute Demo Recording Script

**Goal:** a single continuous screen recording (1280×720 or 1920×1080, browser only) that proves the whole loop on **live data at https://crux-centaur.vercel.app**: Centaur data drives the product, the gate blocks a crowded trap, an approved thesis gets a kill-switch, and the Proof Ledger carries receipts.

**Before you hit record**

- Open https://crux-centaur.vercel.app/ in Chrome, maximized, at 100–125% zoom so the right-hand inspector is readable.
- Make sure no other tabs or notifications can pop up. Dark theme is already the app's design.
- Do a 20-second dry run: click through the steps once so the browser has warmed the server caches (the first inspect call after idle can take a second).
- Record with Loom, OBS, Xbox Game Bar (`Win+G`) or Loom's Chrome extension. Webcam optional; voice-over strongly preferred. Keep it under 2:30.
- If a live count or asset changed by recording time: any asset with the **Trap** badge works for steps 2–4, and any **Neutral** asset whose gate says **APPROVED** works for step 5 (COHR, CRWV, NCLD at the time of writing).

---

## Shot list & voice-over

### 0:00 – 0:15 · Open on the live URL

**Do:** Type/show `https://crux-centaur.vercel.app` in the address bar and load it (the landing page with the headline *"Don't just copy the call. Know what kills it."* and the live counts). Click **Open Radar & Gate**. Let the Radar and the BTC Inspector appear.

**Say:**
> "This is CRUX — a permission layer for social trades, built on Centaur API v2. This landing page is already live data: 69 flagged assets, 46 traps, 50 live theses. Centaur gives you crowd and leader positioning, structured theses and verified track records. CRUX asks two questions before you copy a call: are you about to be exit liquidity, and what would kill this thesis after you enter?"

### 0:15 – 0:38 · The trap: BTC is BLOCKED

**Do:** Point at the top-left summary (`46 trap · 7 stealth · 5 momentum · 9 neutral`) and the default BTC selection. Then scroll the right-hand inspector rail down to the **Gate verdict** card.

**Say:**
> "The Radar pulls five live Centaur signal views and classifies every flagged asset. BTC is crowding long — 91 traders, net plus 68 — so CRUX tags it an Exit-Liquidity Trap. The Gatekeeper shows the actual thesis, what must be true, what proves it wrong, the bull-versus-bear debate, and the opponent thesis. Under my Discipline guardrails, BTC's top thesis is BLOCKED — 5 of 7 rules pass; it fails the crowd-side trap rule, and the lead backer's 30-day win rate is 34% across 82 scored positions, under my 45% floor."

### 0:38 – 1:08 · NVDA and the policy flip

**Do:** Scroll the inspector back to the top. Click the **NVDA** card on the left. Wait for the NVIDIA thesis (#7237) to load. Point at the **Smart Money vs Crowd** / **Crowd Fade** numbers, the backer line (`38 backers · 18 hold`), and the debate box. Then click the **Contrarian** preset in the guardrails, pause on **GATE · APPROVED**, then click **Discipline** to flip it back to BLOCKED.

**Say:**
> "NVIDIA is the same story: 57 traders crowded long, and CRUX says the crowd is on the wrong side. The top thesis has 38 backers — but only 18 actually hold a position, so CRUX snapshots real holdings instead of pretending every voice is a position. There's a live debate against the bear thesis. Under Discipline it's blocked by the trap rule — one blocker out of seven. Switch to the Contrarian preset and the exact same live data flips to APPROVED, because I've turned off the trap filter. Still required: a live thesis and a written wrong-if. Back to Discipline — blocked again."

### 1:08 – 1:30 · Find a clean setup and arm the kill-switch

**Do:** Click the **Neutral** filter chip on the left. Click **NCLD** (or COHR / CRWV). Wait for the inspector. Scroll just enough to show **GATE · APPROVED · 7/7 rules passed**. Click **Arm Kill-Switch Ticket**. Wait for the green *Kill-switch armed* confirmation, then click **Open Kill-Switch Watchbook**.

**Say:**
> "So what does pass? Neutral Discovery assets, where Centaur's signal views show no crowding or leadership divergence. NCLD's neocloud thesis passes all seven rules: live, a written wrong-if, and lead backer Serenity at 50.6% over 172 scored 30-day positions. I arm the kill-switch. CRUX snapshots the backers, the holding-backed backers, the wrong-if, and my 40% attrition limit into a paper ticket — no orders are placed."

### 1:30 – 1:52 · Watchbook: Sync live & Stress-test

**Do:** On `/watchbook`, point at the armed tickets (COHR, CRWV, and the NCLD ticket you just created). On the **CRWV** card click **Sync live** — pause on the green confirmation (`Synced live: ARMED · 14/14 backers · 2/2 holding`). Then click **Stress-test** on the same card and pause on the amber *Simulated stress test* panel showing **KILL_SWITCH_TRIGGERED**.

**Say:**
> "Sync live re-reads Centaur's thesis, backers and leadership direction: CRWV is still armed — 14 of 14 backers, 2 of 2 holdings. Triggers are thesis ended, backer exodus past my limit, holding-backed backers exiting, a Smart Money reversal — or me confirming the wrong-if happened. The stress-test simulates two holding backers exiting. It fires the kill-switch and labels it clearly as a simulation — live data is untouched."

### 1:52 – 2:12 · Proof Ledger, Thesis Graveyard, webhook

**Do:** Navigate to **Proof Ledger**. Click a ledger row (e.g. the CRWV **TICKET APPROVED** entry) to expand the evidence snapshot and rule breakdown. Scroll down past the decisions to the **Thesis Graveyard**, then to the **Centaur webhook channel** panel.

**Say:**
> "Every decision lands in the Proof Ledger with the numbers at decision time, every rule's actual value and threshold, source links and the Centaur request ID. Down here is the Thesis Graveyard: real theses Centaur ended recently — seven invalidated, one played out, one expired, with citations. That's the event my kill-switch exists to catch. And the webhook channel is live: our signed endpoint is registered and this verified test delivery came straight from Centaur. A real thesis-ended event fires matching tickets automatically."

### 2:12 – 2:20 · Share card & call to action

**Do:** Back on the Radar, click **Verdict card ↗** in the inspector header to flash the generated PNG card. End on the Radar.

**Say:**
> "Every verdict has a shareable card. Centaur gives you the signal intelligence; CRUX is the permission layer on top. Live at crux-centaur dot vercel dot app — code and a ten-minute judge guide are linked below."

---

## After recording

1. Upload the video to X as a native video post (no YouTube link needed) on **your account**.
2. Use the post copy in [`docs/X_POST.md`](X_POST.md) — it tags **@centaur_io**.
3. Reply to your own post with the GitHub link + one or two screenshots (optional but helps).
4. DM **@centaur_io** with the demo post link and the live link/repo (template in `X_POST.md`).
5. Submit before **Dec 16, 2026, 23:59 UTC** (that is **00:59 on Dec 17** in UTC+1). Aim to post by 18:00 UTC on Dec 16 to leave buffer.
