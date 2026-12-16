# CRUX — 2-Minute Demo Recording Script

**Goal:** one continuous screen recording (1280×720 or 1920×1080, browser only, **record on a computer/laptop**) that proves the whole loop on **live data at https://crux-centaur.vercel.app**: the app opens from the landing page, Centaur data drives the radar, the gate blocks a crowded trap, an approved thesis gets a kill-switch, and the Proof Ledger carries receipts.

**Before you hit record**

- Open https://crux-centaur.vercel.app/ in Chrome, maximized. Zoom to ~110–125% so the app is easy to read.
- The landing page and the app share the same light violet iOS style. Clicking **Open the app** (or **Open app** in the header) takes you straight to the **Home dashboard** (`/app`). **Home** and **Radar & Gate** are separate items in the left sidebar (on mobile they are tabs in the floating bar at the bottom).
- On the Radar, remember the **Your rules: Discipline** pill and the **Matched to your rules** strip at the top — these are suggestions evaluated against the rules you saved on the device. Changing a preset in any Gate tab updates them everywhere and persists after refresh.
- Close other tabs/notifications. Record with Loom, OBS or Xbox Game Bar (`Win+G`). Voice-over strongly preferred. Keep it under ~2:15.
- If live numbers changed since this script was written: any asset with the **Trap** pill works for steps 2–4, and any **Neutral** asset whose Gate tab says **Approved** works for step 5 (COHR, CRWV, NCLD at the time of writing).

---

## Shot list & voice-over

### 0:00 – 0:12 · Landing → enter the app

**Do:** Show `https://crux-centaur.vercel.app` loaded on the landing page. Click the main button **Open the app**. You land on the **Home dashboard** (`/app`, light UI, sidebar on the left: Home · Radar & Gate · Watchbook · Proof Ledger).

**Say:**
> "This is CRUX — a permission layer for social trades, built on Centaur API v2. All the live calls live inside the app, so let's go in."

### 0:12 – 0:30 · Home dashboard (quick look)

**Do:** On **Home**, point at the violet hero card ("Top signal right now"), the 4 regime tiles (Traps · Stealth Alpha · Momentum · Neutral), the **Top signals** carousel and the Watchbook preview. Then click **Radar & Gate** in the left sidebar.

**Say:**
> "Inside, it feels like a trading app. Home shows the top signal right now — the crowded side, the regime tiles, top signals and my Watchbook preview. Now the Radar."

### 0:30 – 1:02 · Radar → rules → open NVDA → Overview & Thesis tabs

**Do:** On **Radar**, point first at the **Your rules: Discipline** pill and the **Matched to your rules** cards at the top ("4 passing now" — CRWV, CIBR, NCLD, COHR, each with a green **Passes** pill). Then scroll to the **NVDA** card and click it. The Gatekeeper sheet opens. Pause on the **Overview** tab: header `NVDA`, pill **GATE · BLOCKED**, the rose "Blocked under discipline" card, and the **Crowd Fade** card (`58 traders · net +51`). Then click the **Thesis** tab: show *Must be true*, *Thesis breaks if*, **The debate** vs the short counter-thesis, and scroll to **Backers** (names, 30D win rates, *Holds / No position* pills).

**Say:**
> "My rules are saved on the device — Discipline: 45% win rate, 20 scored positions, 8% max chase, traps blocked. So the Radar already shows what passes them: CRWV, CIBR, NCLD, COHR. Now look at what doesn't. NVIDIA is a trap — 58 traders crowded long, net plus 51, so the crowd is stacked on one side. Open it and the sheet says GATE BLOCKED. The Thesis tab shows the actual argument: what must be true, the wrong-if that breaks it, the live debate against the bear thesis, and the backers — 37 backers, but not all of them actually hold a position, so CRUX snapshots real holdings."

### 0:58 – 1:22 · Gate tab → flip preset → close

**Do:** Click the **Gate** tab. Pause on the rose **Blocked** verdict card (*6 of 7 rules passed*) and the **Rule checks** list (failed rule shows its reason inline; passed rules collapse under *Details*). Click **Contrarian** in the preset control — pause on **Approved** — then click **Discipline** to flip it back to **Blocked**. Click the back circle (top-left of the sheet) to close.

**Say:**
> "On the Gate tab, every rule is checked against live numbers — sample size, 30-day win rate with denominators, entry drift, the trap side, a written wrong-if. Under my Discipline preset NVIDIA is blocked because the crowd is on the wrong side. Switch to Contrarian, which turns off the trap filter, and the same data flips to Approved — still requiring a live thesis and a wrong-if. Back to Discipline, blocked again."

### 1:22 – 1:42 · Find an approved setup and arm the kill-switch

**Do:** Close the sheet (back circle). Click the **COHR** card under **Matched to your rules** at the top of the Radar (or the **CRWV / NCLD** card — they are the live theses that pass your saved rules). In the sheet, click the **Gate** tab — it says **Approved**, with "Your rules — Saved on this device". Click **Arm Kill-Switch Ticket**. Pause on the green "Kill-switch armed" confirmation, then click **Open Watchbook**.

**Say:**
> "So what passes my saved rules? The Radar already matched them for me. COHR's optical-interconnect thesis clears all seven rules — a live thesis, a written wrong-if, and lead backer Serenity at 50.6% across 172 scored 30-day positions. I arm the kill-switch. CRUX saves a paper ticket with the backers, holdings and wrong-if snapshotted — no orders are placed."

### 1:42 – 2:02 · Watchbook → Sync live → Stress-test

**Do:** On **Watchbook**, pause on the cards (COHR, CRWV, NCLD). On the **CRWV** card click **Sync live** — pause on the green confirmation (`Synced live: ARMED · 14/14 backers · 2/2 holding`). Click **Stress-test** and pause on the amber card that says the kill-switch fires (simulation, live data unchanged).

**Say:**
> "Sync live re-reads Centaur's thesis, backers and leadership direction: CRWV is still armed — 14 of 14 backers, 2 of 2 holding. Triggers are thesis ended, backer exodus past my limit, holding-backed backers exiting, a leadership reversal, or me confirming the wrong-if happened. The stress test simulates holding backers exiting — it fires the kill-switch and labels it clearly as a simulation."

### 2:02 – 2:20 · Proof Ledger → Graveyard → webhook

**Do:** Click **Proof Ledger** in the sidebar. Click one receipt row (e.g. **Ticket approved · CRWV**) to expand it — show the evidence grid and rule breakdown. Scroll down to the **Thesis Graveyard** cards with citations, then to the **Webhook channel** (Active, registered endpoint, verified deliveries).

**Say:**
> "Every decision lands in the Proof Ledger with the numbers at decision time, every rule, source links and Centaur's request ID. The Thesis Graveyard shows real theses Centaur ended recently — invalidated, played out, expired, with citations. That's the event my kill-switch exists to catch. And the webhook channel is live: an active signed endpoint, with Centaur's test delivery and a real positioning update already verified."

### 2:20 – 2:25 · Close

**Do:** Click the violet radar button / go back to the Radar or Home so the app is on screen.

**Say:**
> "Centaur gives you the signal intelligence. CRUX is the permission layer on top — live at crux-centaur dot vercel dot app."

---

## After recording

1. Upload the video to X as a native video post on **your account**.
2. Use the post copy in [`docs/X_POST.md`](X_POST.md) — it tags **@centaur_io**.
3. Reply to your own post with the GitHub link + one or two screenshots (optional but helps).
4. DM **@centaur_io** with the demo post link and the live link/repo (template in `X_POST.md`).
5. Submit before **Dec 16, 2026, 23:59 UTC** (that is **00:59 on Dec 17** in UTC+1). Aim to post by 18:00 UTC on Dec 16 to leave buffer.
