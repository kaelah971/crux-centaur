# CRUX walkthrough script

A short screen demo of the live app at https://crux-centaur.vercel.app.

1. **Landing → Get a recommended trade.** Start on "One belief in. One checked trade out." Click **Get a recommended trade** and finish or skip onboarding.
2. **Home → Market tape.** Show the live market tape, then open **Trader replay** (the tab right after Market tape): search the 352 tracked X accounts, pick a basket, set hold, stop-loss and size, and run the paper replay against BTC.
3. **Belief → recommended trade.** Click **State a belief** and write: "AI capex keeps running hot into 2027." The top match opens as a **Recommended trade** with the claim, who is in it and what proves it wrong. Click **See the full rule check**.
4. **Gatekeeper.** Show the rule checks and verdict on the trade card. Switch the preset and open a paper position. Paper only — no orders, no custody.
5. **For agents.** Show the same question through the API: `POST /api/guard` with `{"belief":"AI capex keeps running hot into 2027","preset":"discipline"}` returns a recommended trade, verdict, blockers and invalidation rule. Mention MCP `crux_recommend_trade` and `crux_check_trade`.
6. **The record.** In Portfolio, sync a paper position live, show the Rules Curve against BTC, then expand a record in the Decision log with its evidence, rule breakdown and sources.
