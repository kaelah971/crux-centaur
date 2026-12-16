// Deterministic "belief -> live thesis" matcher.
// Pure TypeScript: no network, React or Next.js imports. Onboarding and the
// composer send one sentence; this engine ranks real Centaur theses against it
// using token overlap, financial synonym concepts, asset mentions and context.

import type { BeliefStrength } from "./types";
import { topicForThesis, type MarketId, type TopicId } from "./thesis-view";

export interface BeliefThesisDoc {
  id: number;
  assetId: number;
  symbol: string;
  assetName: string;
  assetClass: string;
  side: string;
  title: string;
  statement: string;
  category: string | null;
  horizon: string | null;
  mustBeTrue: string | null;
  wrongIf: string | null;
  backerCount: number;
  importance: number;
  status: string;
}

export interface BeliefContext {
  markets?: string[];
  narratives?: string[];
}

export interface BeliefMatch {
  doc: BeliefThesisDoc;
  topicId: TopicId;
  score: number;
  strength: BeliefStrength;
  matchedTerms: string[];
  conceptHits: number;
}

export interface BeliefMatchResult {
  matches: BeliefMatch[];
  matchedCount: number;
  evaluated: number;
}

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "over", "under", "will", "would",
  "could", "should", "can", "may", "might", "are", "is", "was", "were", "be", "been", "being",
  "have", "has", "had", "its", "their", "they", "them", "there", "here", "than", "then", "when",
  "what", "which", "who", "how", "why", "not", "but", "all", "any", "more", "most", "some", "such",
  "only", "also", "very", "just", "about", "because", "while", "still", "even", "much", "many",
  "make", "makes", "made", "keep", "keeps", "going", "get", "gets", "one", "two", "our", "your",
  "you", "we", "us", "my", "me", "i", "think", "believes", "believe", "thinks", "feels", "seems",
  "probably", "likely", "really", "actually", "right", "now", "next", "year", "years", "market",
  "markets", "stock", "stocks", "trade", "trades", "buy", "sell", "going", "gonna", "ahead",
]);

// Financial synonym concepts: if a query term and a thesis term belong to the same
// group, they match even when the wording differs (e.g. "rate cuts" vs "fiscal").
const CONCEPT_GROUPS: { id: string; label: string; terms: string[] }[] = [
  {
    id: "ai_compute",
    label: "AI & compute",
    terms: [
      "ai", "artificial", "intelligence", "compute", "computing", "gpu", "gpus", "accelerator",
      "accelerators", "chip", "chips", "semiconductor", "semiconductors", "semis", "capex",
      "hyperscaler", "hyperscalers", "datacenter", "data", "center", "centre", "hbm", "memory",
      "inference", "training", "nvidia", "micron", "hynix", "nebius", "coreweave", "coherent",
      "optical", "interconnect", "power", "buildout", "cluster", "clusters", "server", "servers",
    ],
  },
  {
    id: "crypto",
    label: "Crypto & liquidity",
    terms: [
      "crypto", "bitcoin", "btc", "ether", "ethereum", "eth", "onchain", "chain", "token", "tokens",
      "coin", "halving", "leverage", "liquidations", "liquidation", "washout", "hyperliquid",
      "hype", "pump", "defi", "stablecoin", "miner", "miners", "solana", "sol",
    ],
  },
  {
    id: "rates_macro",
    label: "Rates & macro",
    terms: [
      "rate", "rates", "fed", "federal", "interest", "yield", "yields", "treasury", "treasuries",
      "inflation", "cut", "cuts", "hike", "hikes", "recession", "macro", "fiscal", "deficit",
      "debt", "debasement", "fiat", "gold", "dollar", "war", "easing", "monetary",
      "stimulus", "tariff", "tariffs", "economy", "economic", "soft", "landing",
    ],
  },
  {
    id: "valuation",
    label: "Valuation",
    terms: [
      "cheap", "expensive", "valuation", "multiple", "multiples", "earnings", "revenue", "profit",
      "profits", "margin", "margins", "growth", "rerate", "undervalued", "overvalued", "priced",
      "pricing", "expectations", "guidance", "estimate", "estimates", "fundamental", "fundamentals",
      "cash", "flow", "fcf", "ebitda", "sales", "demand", "supply", "shortage", "outruns",
    ],
  },
  {
    id: "flow",
    label: "Flow & sentiment",
    terms: [
      "crowd", "crowded", "crowding", "positioning", "flow", "flows", "sentiment", "fade",
      "squeeze", "short", "shorting", "shortage", "long", "longs", "shorts", "bubble", "euphoria",
      "capitulation", "fear", "greed", "contrarian", "momentum", "trend", "trending", "buyers",
      "sellers", "accumulation", "distribution", "smart", "money", "leaders", "leadership",
    ],
  },
  {
    id: "power_energy",
    label: "Power & energy",
    terms: [
      "power", "energy", "electricity", "grid", "nuclear", "solar", "battery", "batteries", "oil",
      "gas", "copper", "uranium", "bloom", "utility", "utilities", "onsite", "on-site", "turbine",
      "generation", "fuel",
    ],
  },
  {
    id: "cyclical",
    label: "Cyclical recovery",
    terms: [
      "recovery", "rebound", "rebounds", "drawdown", "drawdowns", "bottom", "cycle", "cyclical",
      "reopen", "reopening", "supply", "chain", "shortage", "restock", "inventory", "industrials",
    ],
  },
];

const CONCEPT_LOOKUP = new Map<string, { id: string; label: string }>();
for (const group of CONCEPT_GROUPS) {
  for (const term of group.terms) {
    CONCEPT_LOOKUP.set(stem(term), { id: group.id, label: group.label });
  }
}

const BULLISH = new Set([
  "long", "buy", "bullish", "rebound", "rebounds", "cheap", "undervalued", "upside", "rally",
  "strong", "outperform", "moon", "breakout",
]);
const BEARISH = new Set([
  "short", "sell", "bearish", "crash", "downside", "overvalued", "expensive", "fade", "bubble",
  "recession", "collapse", "drop", "plunge", "dump", "overpriced",
]);

// Conservative stemmer: singularises plurals only. Aggressive suffix chopping
// creates collisions ("coming"/"comes" → "com", "compounding" → "compound"),
// which is worse than missing an inflection in a short belief sentence.
export function stem(token: string): string {
  const t = token.toLowerCase().trim();
  if (t.length > 4 && t.endsWith("ies")) return `${t.slice(0, -3)}y`;
  if (t.length > 3 && t.endsWith("s") && !/(ss|us|is)$/.test(t)) return t.slice(0, -1);
  return t;
}

function tokenize(text: string): string[] {
  // Join hyphenated "re-" words ("re-rate" → "rerate") so they never masquerade
  // as the standalone word "rate" (e.g. interest rates).
  const cleaned = text.toLowerCase().replace(/\bre-/g, "re");
  return (cleaned.match(/[a-z0-9]+/g) ?? []).filter(Boolean);
}

function significantTokens(text: string): string[] {
  const out: string[] = [];
  for (const raw of tokenize(text)) {
    if (raw.length < 2) continue;
    if (STOPWORDS.has(raw)) continue;
    if (raw.length === 2 && raw !== "ai" && raw !== "ev" && raw !== "fx" && raw !== "uk" && raw !== "us") continue;
    out.push(stem(raw));
  }
  return out;
}

function fieldScore(queryTerms: Set<string>, field: string, weight: number): { score: number; hits: string[] } {
  const tokens = new Set(significantTokens(field));
  const hits: string[] = [];
  let count = 0;
  for (const term of queryTerms) {
    if (tokens.has(term)) {
      count += 1;
      hits.push(term);
    }
  }
  return { score: count * weight, hits };
}

// Tokens too ambiguous to establish a concept on the thesis side: "growth rate"
// in a valuation thesis is not a rates thesis, and "capex cut" is not a Fed cut.
const AMBIGUOUS_DOC_TERMS = new Set([
  "rate", "cut", "growth", "short", "long", "supply", "spending", "power", "flow", "price", "market",
]);

function strengthFor(score: number): BeliefStrength {
  if (score >= 6.5) return "strong";
  if (score >= 3) return "related";
  return "loose";
}

/**
 * Rank live theses against a one-sentence belief. Deterministic: identical inputs
 * always produce identical ordering (ties break by Centaur importance, then id).
 */
export function matchThesesToBelief(input: {
  belief: string;
  context?: BeliefContext;
  theses: BeliefThesisDoc[];
}): BeliefMatchResult {
  const premise = input.belief.trim();
  const docs = input.theses;
  if (!premise || docs.length === 0) {
    return { matches: [], matchedCount: 0, evaluated: docs.length };
  }
  const queryTokens = tokenize(premise);
  const queryTerms = new Set(significantTokens(premise));
  const queryConcepts = new Set<string>();
  for (const term of queryTerms) {
    const concept = CONCEPT_LOOKUP.get(term);
    if (concept) queryConcepts.add(concept.id);
  }
  // Words that map to a financial concept are scored through concept overlap only;
  // raw lexical scoring is reserved for names, numbers and other specific words.
  const genericTerms = new Set<string>(
    [...queryTerms].filter((term) => !CONCEPT_LOOKUP.has(term) && !STOPWORDS.has(term)),
  );
  const lowers = new Set(queryTokens);
  const wantsLong = [...lowers].some((t) => BULLISH.has(t));
  const wantsShort = [...lowers].some((t) => BEARISH.has(t));
  const contextMarkets = new Set((input.context?.markets ?? []).map((m) => m.toLowerCase()));
  const contextNarratives = new Set((input.context?.narratives ?? []).map((m) => m.toLowerCase()));

  const scored: BeliefMatch[] = [];
  for (const doc of docs) {
    const assetClass = doc.assetClass.toLowerCase();
    const topicId = topicForThesis(
      { category: doc.category, title: doc.title, statement: doc.statement },
      { symbol: doc.symbol, name: doc.assetName, resolvedAssetClass: assetClass },
    );
    const title = fieldScore(genericTerms, doc.title, 3.2);
    const statement = fieldScore(genericTerms, doc.statement, 2.1);
    const rules = fieldScore(genericTerms, `${doc.mustBeTrue ?? ""} ${doc.wrongIf ?? ""}`, 0.65);
    const meta = fieldScore(genericTerms, `${doc.category ?? ""} ${doc.horizon ?? ""}`, 0.9);
    const assetField = fieldScore(genericTerms, `${doc.symbol} ${doc.assetName}`, 2.6);

    let score = title.score + statement.score + rules.score + meta.score + assetField.score;

    // Shared financial concepts in the claim and statement drive the match.
    // Invalidation rules are excluded here because wording like "capex cut" in a
    // wrong-if is not a rates concept.
    const docText = `${doc.title} ${doc.statement}`;
    const titleStems = new Set(significantTokens(doc.title));
    const docStems = new Set(significantTokens(docText));
    const docConcepts = new Set<string>();
    const titleConcepts = new Set<string>();
    for (const token of docStems) {
      if (AMBIGUOUS_DOC_TERMS.has(token)) continue;
      const concept = CONCEPT_LOOKUP.get(token);
      if (concept) docConcepts.add(concept.id);
    }
    for (const token of titleStems) {
      if (AMBIGUOUS_DOC_TERMS.has(token)) continue;
      const concept = CONCEPT_LOOKUP.get(token);
      if (concept && queryConcepts.has(concept.id)) titleConcepts.add(concept.id);
    }
    let conceptHits = 0;
    for (const qc of queryConcepts) {
      if (docConcepts.has(qc)) conceptHits += 1;
    }
    score += conceptHits * 3.1;
    if (titleConcepts.size > 0) score += 0.7;

    // Shared terms shown in the UI: actual overlapping stems in the document.
    const docAllStems = new Set(
      significantTokens(
        `${doc.title} ${doc.statement} ${doc.mustBeTrue ?? ""} ${doc.wrongIf ?? ""} ${
          doc.category ?? ""
        } ${doc.assetName}`,
      ),
    );
    const matchedTerms = new Set<string>([
      ...title.hits,
      ...statement.hits,
      ...rules.hits,
      ...meta.hits,
      ...assetField.hits,
    ]);
    for (const term of queryTerms) {
      if (docAllStems.has(term)) matchedTerms.add(term);
    }

    // Explicit ticker mention is a strong signal.
    if (lowers.has(doc.symbol.toLowerCase())) {
      score += 12;
      matchedTerms.add(doc.symbol.toLowerCase());
    }
    const nameTokens = significantTokens(doc.assetName);
    if (nameTokens.some((t) => queryTerms.has(t))) score += 4.5;

    // Direction intent nudges same-side theses.
    const docSide = doc.side.toLowerCase();
    if (wantsLong && !wantsShort && docSide === "long") score += 0.8;
    if (wantsShort && !wantsLong && docSide === "short") score += 1.2;

    // Context from onboarding (selected interests/themes) acts as a small prior.
    if (contextNarratives.has(topicId)) score += 2.2;
    if (contextMarkets.has(assetClass) || contextMarkets.has(marketKeyFor(assetClass, doc))) score += 1.0;

    const contextOnly = score > 0 && matchedTerms.size === 0 && conceptHits === 0;
    // If the only reason for a match is a selected chip, keep it as a loose tie;
    // pure gibberish with no context still scores zero and returns no matches.
    if (score <= 0.05 || (contextOnly && contextNarratives.size === 0 && contextMarkets.size === 0)) {
      continue;
    }

    const strength: BeliefStrength = matchedTerms.size === 0 && conceptHits === 0 ? "loose" : strengthFor(score);
    scored.push({
      doc,
      topicId,
      score: Math.round(score * 100) / 100,
      strength,
      matchedTerms: [...matchedTerms].slice(0, 8),
      conceptHits,
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.doc.importance !== a.doc.importance) return b.doc.importance - a.doc.importance;
    return a.doc.id - b.doc.id;
  });

  // Prefer meaningful matches (related/strong or a shared financial concept). Weak
  // single-word overlaps from an invalidation clause are dropped when stronger
  // matches exist; context-only ties remain as a fallback and are labelled "loose".
  const meaningful = scored.filter(
    (m) => m.strength !== "loose" || m.conceptHits > 0 || (m.matchedTerms.length > 0 && m.score >= 2.4),
  );
  const pool = meaningful.length > 0 ? meaningful : scored;
  const matchedCount = pool.length;
  return {
    matches: pool.slice(0, 3),
    matchedCount,
    evaluated: docs.length,
  };
}

function marketKeyFor(assetClass: string, doc: BeliefThesisDoc): MarketId {
  if (assetClass === "crypto") return "crypto";
  if (assetClass === "commodities") return "commodities";
  if (assetClass === "indices") return "indices";
  const name = doc.assetName.toLowerCase();
  if (/\b(etf|index|trust|s&p 500|futures)\b/.test(name)) return "indices";
  return assetClass === "stocks" || assetClass === "equities" ? "stocks" : "other";
}
