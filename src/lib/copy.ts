// Display polish for historical records and alerts written before the copy cleanup.
// Keeps stored evidence intact while presenting one consistent vocabulary everywhere.

type Replacement = string | ((match: string) => string);

const DIRECT: Array<[RegExp, Replacement]> = [
  [
    /Thesis carries an explicit wrong-if invalidation rule to arm the kill-switch\.?/gi,
    "Thesis carries an explicit invalidation rule for the tracker to watch.",
  ],
  [
    /Wrong-if requirement is disabled — the ticket will monitor backers and positioning only\.?/gi,
    "Invalidation rule requirement is disabled — the paper position will monitor backers and positioning only.",
  ],
  [
    /BLOCKED: No structured wrong-if on this thesis — CRUX cannot arm a kill-switch without an invalidation condition\.?/gi,
    "BLOCKED: No invalidation rule on this thesis — CRUX needs a written condition to track an exit.",
  ],
  [
    /No entry on the crowded side of a trap/gi,
    "No entry on the crowded side of a trade",
  ],
  [
    /Trap filter is disabled — you are proceeding on the crowded side of a trap\.?/gi,
    "Crowding filter is disabled — you are proceeding on the crowded side of this trade.",
  ],
  [
    /Trap flag present, but this (\w+) thesis is on the fade\/leader side of the crowd, not the crowded side\.?/gi,
    "Crowding flag present, but this $1 thesis is on the lighter side of the crowd, not the crowded side.",
  ],
  [
    /No crowded-side trap or leadership divergence against this (\w+) setup\.?/gi,
    "No crowding flag or leadership divergence against this $1 setup.",
  ],
  [
    /is an Exit-Liquidity Trap for the (\w+) side/gi,
    "is a crowded trade for the $1 side",
  ],
  [/Exit-liquidity & crowd alignment/gi, "Crowding and position alignment"],
  [/Trap filter disabled/gi, "Crowding filter disabled"],
  [/Explicit wrong-if kill-switch rule/gi, "Written invalidation rule"],
  [/Kill-switch locked to the wrong-if/gi, "Tracking the thesis against its invalidation rule"],
  [/Armed kill-switch on/gi, "Opened paper position on"],
  [/armed kill-switch/gi, "opened paper position"],
  [/Kill-switch fired on/gi, "Exit triggered on"],
  [/fired kill-switch on/gi, "triggered an exit on"],
  [/Kill-switch FIRED/gi, "Exit triggered"],
  [/Kill-switch fired/gi, "Exit triggered"],
  [/Paper ticket armed/gi, "Paper position opened"],
  [/Paper ticket closed/gi, "Paper position closed"],
  [/Ticket approved/gi, "Thesis approved"],
  [/Ticket closed/gi, "Position closed"],
  [/Trap blocked/gi, "Trade blocked"],
  [/BACKER EXODUS/gi, "Backer attrition"],
  [/HOLDING BACKERS EXITED/gi, "Holding backers exited"],
  [/SMART MONEY REVERSAL/gi, "Leadership reversal"],
  [/WRONG-IF CONFIRMED BY USER/gi, "INVALIDATION CONFIRMED BY USER"],
  [/auto-fires thesis\.ended tickets/gi, "updates matching paper positions on thesis.ended"],
  [/kill-switch receiver/gi, "exit tracker receiver"],
  [/Exit-Liquidity Trap/gi, "Crowded trade"],
  [/% chase/gi, "% move"],
  [/\bsince lock\b/gi, (m) => matchCase(m, "since entry")],
  [/\bat lock\b/gi, (m) => matchCase(m, "at entry")],
  [/\bheld at lock\b/gi, (m) => matchCase(m, "held at entry")],
  [/\bagainst your (\w+) ticket\b/gi, "against your $1 position"],
];

function matchCase(match: string, lower: string): string {
  return match[0] === match[0].toUpperCase() ? lower[0].toUpperCase() + lower.slice(1) : lower;
}

/** Rewrite legacy copy fragments in stored summaries, rule labels and alerts. */
export function plainCopy(input: string): string {
  let out = input;
  for (const [re, repl] of DIRECT) {
    if (typeof repl === "function") {
      out = out.replace(re, (match: string) => repl(match));
    } else {
      out = out.replace(re, (_match: string, ...groups: string[]) =>
        repl.replace(/\$(\d+)/g, (_token: string, n: string) => groups[Number(n) - 1] ?? ""),
      );
    }
  }
  out = out
    .replace(/\bkill[- ]switch\b/gi, (m) => matchCase(m, "exit tracker"))
    .replace(/\bpaper tickets\b/gi, (m) => matchCase(m, "paper positions"))
    .replace(/\bpaper ticket\b/gi, (m) => matchCase(m, "paper position"))
    .replace(/\btickets\b/gi, (m) => matchCase(m, "positions"))
    .replace(/\bticket\b/gi, (m) => matchCase(m, "position"))
    .replace(/\btrap sides?\b/gi, (m) => (m[0] === "T" ? "Crowded side" : "crowded side"))
    .replace(/\btraps\b/gi, (m) => matchCase(m, "crowded trades"))
    .replace(/\btrap\b/gi, (m) => matchCase(m, "crowded trade"))
    .replace(/\bwrong-if\b/gi, (m) => matchCase(m, "invalidation rule"))
    .replace(/\bfired\b/gi, (m) => matchCase(m, "triggered"))
    .replace(/\bchase\b/gi, (m) => matchCase(m, "drift"))
    .replace(/\barmed\b/gi, (m) => matchCase(m, "tracked"))
    .replace(/\barming\b/gi, (m) => matchCase(m, "tracking"))
    .replace(/\barm\b/gi, (m) => matchCase(m, "track"))
    .replace(/\bsnapshotted\b/gi, (m) => matchCase(m, "recorded"));
  return out;
}
