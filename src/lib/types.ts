// Shared domain types for CRUX.
// Shapes below match the live Centaur API v2 responses (https://api.centaur.io/v2)
// as observed on 2026-12-15. They are intentionally lean: optional fields stay optional.

export type Side = "long" | "short";

/* ------------------------------------------------------------------ */
/* Centaur API v2 — directory & signals                                */
/* ------------------------------------------------------------------ */

export interface AssetInfo {
  id: number;
  name: string;
  symbol: string;
  slug: string | null;
  assetClass?: string;
  resolvedAssetClass?: string;
}

export interface CrowdFadeRow {
  assetId: number;
  direction: string; // crowded side
  traderCount: number;
  positionCount: number;
  pricedEntries?: number;
  averageEntry?: number | null;
  currentPrice?: number | null;
  currentQuoteAt?: string | null;
  priceStatus?: string;
  openReturnPercent: number | null;
  net: number;
  fadeDirection: string; // opposite of the crowded side
}

export interface SmartMoneyCohort {
  direction: string;
  longs: number;
  shorts: number;
  net: number;
  eligibleCount: number;
  netPercent: number;
  averageEntry?: number | null;
  currentPrice?: number | null;
  currentQuoteAt?: string | null;
  priceStatus?: string;
  openReturnPercent: number | null;
}

export interface SmartMoneyRow {
  assetId: number;
  gap: number;
  smart: SmartMoneyCohort;
  crowd: SmartMoneyCohort;
}

export interface EarlyOpportunityRow {
  assetId: number;
  direction: string;
  traderCount: number;
  positionCount: number;
  pricedEntries?: number;
  averageEntry?: number | null;
  currentPrice?: number | null;
  currentQuoteAt?: string | null;
  priceStatus?: string;
  openReturnPercent: number | null;
  historicalPrice?: number | null;
  historicalQuoteAt?: string | null;
  movementPercent: number | null;
}

export interface SpecialistIdeaRow {
  assetId: number;
  direction: string;
  traderCount: number;
  positionCount: number;
  pricedEntries?: number;
  averageEntry?: number | null;
  currentPrice?: number | null;
  currentQuoteAt?: string | null;
  priceStatus?: string;
  openReturnPercent: number | null;
  specialists: { traderId: number; evaluatedCount: number; winRatePercent: number }[];
}

export interface TrendingRow {
  assetId: number;
  direction: string;
  traderCount: number;
  positionCount: number;
  pricedEntries?: number;
  averageEntry?: number | null;
  currentPrice?: number | null;
  currentQuoteAt?: string | null;
  priceStatus?: string;
  openReturnPercent: number | null;
  countBefore: number;
  netNow: number;
  netBefore: number;
  delta: number;
}

export interface AssetSignals {
  crowdFade?: CrowdFadeRow;
  smartMoney?: SmartMoneyRow;
  earlyOpportunity?: EarlyOpportunityRow;
  specialistIdea?: SpecialistIdeaRow;
  trending?: TrendingRow;
}

export interface AssetPositioningRow {
  assetId: number;
  openLongPositionsCount: number;
  openShortPositionsCount: number;
  totalOpenPositionsCount: number;
  distinctHoldersCount: number;
  longPercentage: number | null;
  shortPercentage: number | null;
  dataComputedAt: string;
}

/* ------------------------------------------------------------------ */
/* Centaur API v2 — theses                                             */
/* ------------------------------------------------------------------ */

export interface Citation {
  title: string;
  url: string;
  publishedOn?: string | null;
}

export interface ThesisCheck {
  citations?: Citation[];
}

export interface ThesisEnd {
  at?: string | null;
  reason?: string | null; // invalidated | target_hit | expired | played_out | ...
  reasonId?: number | null;
  silenceDays?: number | null;
  check?: ThesisCheck | null;
}

export interface ThesisDebate {
  id: number;
  crux: string;
  counterpartIds: number[];
}

export interface ThesisSummary {
  id: number;
  assetId?: number;
  kind: string; // standard | technical
  side: string; // long | short | both
  title: string;
  statement: string;
  category?: string | null;
  horizon?: string | null;
  mustBeTrue?: string | null;
  wrongIf?: string | null;
  status: string; // active | emerging | stale | ended reasons
  importance: number;
  backerCount: number;
  firstVoicedAt?: string | null;
  lastSupportAt?: string | null;
  end?: ThesisEnd | null;
  debate?: ThesisDebate | null;
  supportCounts?: { voices: number; tradeEvents: number; tradeViews: number };
  latestSupport?: { kind: string; id: number; traderId: number; at: string }[];
}

export interface ThesisReasonSource {
  messageId?: string | null;
  title?: string | null;
  statement?: string | null;
  mustBeTrue?: string | null;
  wrongIf?: string | null;
  target?: string | null;
  truncated?: boolean;
}

export interface ThesisReason {
  id: number;
  side?: string;
  category?: string | null;
  horizon?: string | null;
  wrongIfLevel?: number | null;
  wrongIfClose?: string | null;
  targetLevel?: number | null;
  expiresAt?: string | null;
  messageWrittenAt?: string | null;
  hasQualifyingRow?: boolean;
  attachedThesisId?: number | null;
  end?: unknown;
  source?: ThesisReasonSource | null;
}

export interface ThesisHolding {
  positionId: number;
  direction: string;
  openedAt: string;
}

export interface ThesisBacker {
  traderId: number;
  traderName: string;
  muted?: boolean;
  counts: boolean;
  reachWeight?: number;
  boost?: number;
  decay?: number;
  weight: number;
  firstVoicedAt?: string | null;
  lastVoicedAt?: string | null;
  lastSupportAt?: string | null;
  holding: ThesisHolding | null;
  reasonsTotal?: number;
  reasons?: ThesisReason[];
}

export interface ThesisLink {
  kind: string;
  id: number;
  traderId: number;
  supportAt?: string;
  direction?: string;
  eventType?: string | null;
  messageId?: string | null;
}

export interface ThesisContextNote {
  text: string;
  checkedAt?: string;
  citations?: Citation[];
}

export interface ThesisDetailData {
  requestedId: number;
  thesisId: number;
  mergedFromId: number | null;
  generation?: unknown;
  contextNote?: ThesisContextNote | null;
  thesis: ThesisSummary | null;
  backers: { items: ThesisBacker[]; total: number; returned: number } | null;
  links?: { items: ThesisLink[]; total: number; nextCursor?: string | null } | null;
}

/* ------------------------------------------------------------------ */
/* Centaur API v2 — trader stats                                       */
/* ------------------------------------------------------------------ */

export interface TraderPerformanceWindow {
  window: "1D" | "7D" | "30D" | string;
  averageReturnPercentage: number | null;
  medianReturnPercentage: number | null;
  winRatePercentage: number | null;
  sharpeRatio: number | null;
  positionsCount: number;
  coverage?: {
    sampledPositionsCount: number;
    scoredPositionsCount: number;
    ratio: number;
  };
}

export interface TraderStatsRow {
  traderId: number;
  source?: {
    platform?: string;
    handle?: string | null;
    displayName?: string | null;
    profileUrl?: string | null;
    avatarUrl?: string | null;
    audienceCount?: number | null;
  } | null;
  tags?: { category: string; name: string }[];
  summary: {
    timeBasedPerformances: {
      "1D": TraderPerformanceWindow;
      "7D": TraderPerformanceWindow;
      "30D": TraderPerformanceWindow;
    };
    assetFocus?: { assetId: number; positionsCount: number; sharePercentage: number }[];
    directionBias?: {
      label: string;
      longCount: number;
      shortCount: number;
      longPercentage: number | null;
      shortPercentage: number | null;
    };
  };
}

/* ------------------------------------------------------------------ */
/* CRUX — regimes, evidence, policy gate                               */
/* ------------------------------------------------------------------ */

export type MarketRegime =
  | "EXIT_LIQUIDITY_TRAP"
  | "STEALTH_ALPHA"
  | "CROWDED_MOMENTUM"
  | "NEUTRAL_DISCOVERY";

export interface RegimeFlags {
  crowdFade: boolean;
  smartMoneyDivergence: boolean;
  earlyOpportunity: boolean;
  specialistIdea: boolean;
  trending: boolean;
}

export interface RegimeClassification {
  assetId: number;
  symbol: string;
  name: string;
  regime: MarketRegime;
  label: string;
  headline: string;
  subline: string;
  /** Side that is crowded / on the wrong side of leadership. Null when no trap. */
  trapSide: Side | null;
  /** Leaders' direction in the Smart Money vs Crowd view, when the asset is in it. */
  smartDirection: string | null;
  /** Crowd direction in the Smart Money vs Crowd view, else the crowded side of a Crowd Fade. */
  crowdDirection: string | null;
  flags: RegimeFlags;
  /** Deterministic ordering score inside a regime bucket. */
  strength: number;
}

export interface EntryReference {
  averageEntry: number;
  currentPrice: number;
  source: string;
  asOf: string | null;
}

export interface LeadPerformance {
  window: "30D";
  winRatePercentage: number | null;
  positionsCount: number;
  sampledPositionsCount: number | null;
  sharpeRatio: number | null;
  medianReturnPercentage: number | null;
}

export interface GateEvidence {
  asset: AssetInfo;
  regime: RegimeClassification;
  thesis: ThesisSummary;
  leadBacker: {
    traderId: number;
    traderName: string;
    weight: number;
    holding: ThesisHolding | null;
  } | null;
  leadPerformance: LeadPerformance | null;
  entryReference: EntryReference | null;
}

export interface GuardrailPolicy {
  minSampleSize: number;
  minWinRatePct: number;
  minSharpeRatio: number | null;
  maxEntryDriftPct: number;
  blockExitLiquidityTraps: boolean;
  requireWrongIfTrigger: boolean;
  requireLiveThesis: boolean;
  maxBackerAttritionPct: number;
}

export type RuleId =
  | "EXIT_LIQUIDITY_TRAP_CHECK"
  | "DIRECTIONAL_THESIS_CHECK"
  | "LEAD_BACKER_SAMPLE_FLOOR"
  | "LEAD_BACKER_WIN_RATE_FLOOR"
  | "LEAD_BACKER_SHARPE_FLOOR"
  | "ENTRY_DRIFT_GUARDRAIL"
  | "THESIS_WRONG_IF_REQUIRED"
  | "THESIS_LIVE_CHECK";

export interface RuleEvaluation {
  ruleId: RuleId;
  label: string;
  passed: boolean;
  severity: "BLOCKER" | "INFO";
  actualDisplay: string;
  thresholdDisplay: string;
  reason: string;
}

export interface GateEvidenceSnapshot {
  winRatePct: number | null;
  sampleSize: number | null;
  sharpeRatio: number | null;
  smartMoneyDirection: string | null;
  crowdDirection: string | null;
  trapSide: string | null;
  entryDriftPct: number | null;
  wrongIfCount: number;
  backerCount: number | null;
  holdingCount: number | null;
  wrongIf: string | null;
}

export interface PolicyGateResult {
  verdict: "APPROVED" | "BLOCKED";
  passedCount: number;
  totalRules: number;
  blockers: RuleEvaluation[];
  evaluations: RuleEvaluation[];
  evidenceSnapshot: GateEvidenceSnapshot;
}

/* ------------------------------------------------------------------ */
/* CRUX — tickets, ledger, store                                       */
/* ------------------------------------------------------------------ */

export type KillSwitchStatus = "ARMED" | "WARNING" | "KILL_SWITCH_TRIGGERED" | "CLOSED";

export interface WatchbookTicket {
  id: string;
  createdAt: string;
  updatedAt: string;
  lastCheckedAt: string | null;
  status: KillSwitchStatus;
  mode: "LIVE_CENTAUR_DATA";
  assetId: number;
  assetSymbol: string;
  assetName: string;
  direction: "LONG" | "SHORT";
  regimeAtLock: MarketRegime;
  thesisId: number;
  thesisTitle: string;
  thesisStatement: string;
  mustBeTrue: string | null;
  wrongIf: string;
  category: string | null;
  horizon: string | null;
  debateCrux: string | null;
  leadBackerName: string;
  leadBackerTraderId: number | null;
  leadBackerProfileUrl: string | null;
  leadWinRatePct: number | null;
  leadSampleSize: number | null;
  entryDriftPctAtLock: number | null;
  // snapshot at lock
  initialBackerCount: number;
  initialHoldingCount: number;
  initialHoldingBackerIds: number[];
  initialImportance: number;
  initialSmartDirection: string | null;
  lockedAtPrice: number | null;
  averageEntryPrice: number | null;
  // live state
  currentBackerCount: number;
  currentHoldingCount: number;
  currentHoldingBackerIds: number[];
  liveBackerCount: number | null;
  liveThesisStatus: string | null;
  liveEndReason: string | null;
  liveSmartDirection: string | null;
  backerAttritionPct: number;
  holdingAttritionPct: number;
  triggeredReasons: string[];
  warnings: string[];
  // policy + audit
  maxBackerAttritionPct: number;
  policySnapshot: GuardrailPolicy;
  overrideReason: string | null;
  gateVerdictAtCreation: "APPROVED" | "BLOCKED_OVERRIDDEN";
  centaurRequestId: string | null;
  sourceUrls: string[];
  closedAt: string | null;
  closeNote: string | null;
  /** Price snapshot when the user closed the ticket (v2 track record). */
  closedPrice?: number | null;
  /** Directional return from lock price to close price, percent (v2). */
  exitReturnPct?: number | null;
  /** Where the arm-time reference price came from (v2). */
  lockPriceSource?: "signal_snapshot" | "live_quote_at_arm" | "historical_arm_close" | null;
}

export type KillSwitchInput = {
  thesisId: number;
  status: string;
  importance: number;
  backerCount: number;
  end: ThesisEnd | null;
  mergedIntoThesisId?: number | null;
};

export interface KillSwitchLiveInput {
  thesis: KillSwitchInput | null;
  backers: Pick<ThesisBacker, "traderId" | "holding" | "counts">[] | null;
  smartDirection: string | null;
  manualWrongIf?: boolean;
}

export interface KillSwitchEvaluation {
  ticketId: string;
  previousStatus: KillSwitchStatus;
  nextStatus: KillSwitchStatus;
  shouldFireAlert: boolean;
  triggeredReasons: string[];
  warnings: string[];
  initialBackerCount: number;
  currentBackerCount: number;
  backerAttritionPct: number;
  initialHoldingCount: number;
  currentHoldingCount: number;
  holdingAttritionPct: number;
  thesisStatus: string | null;
  thesisEndReason: string | null;
  checkedAt: string;
}

export type LedgerActionType =
  | "TRAP_BLOCKED"
  | "TICKET_APPROVED"
  | "CONTRARIAN_OVERRIDE"
  | "KILL_SWITCH_FIRED"
  | "TICKET_CLOSED";

export type LedgerVerdict = "APPROVED" | "BLOCKED" | "TRIGGERED" | "CLOSED";

export interface ProofLedgerEntry {
  id: string;
  timestamp: string;
  actionType: LedgerActionType;
  assetId: number;
  assetSymbol: string;
  direction: "LONG" | "SHORT";
  regime: MarketRegime;
  verdict: LedgerVerdict;
  summary: string;
  thesisId: number | null;
  ticketId: string | null;
  evidenceSnapshot: GateEvidenceSnapshot;
  ruleResults: RuleEvaluation[];
  triggeredReasons: string[];
  overrideReason: string | null;
  sourceUrls: string[];
  centaurRequestId: string | null;
}

export interface WebhookEventLog {
  id: string;
  type: string;
  occurredAt: string | null;
  sequence: number | null;
  receivedAt: string;
  summary: string;
  test: boolean;
}

export interface StoreState {
  version: 1;
  tickets: WatchbookTicket[];
  ledger: ProofLedgerEntry[];
  webhookEvents: WebhookEventLog[];
  alerts?: CruxAlert[];
}

export interface LedgerStats {
  trapsBlocked: number;
  ticketsArmed: number;
  overrides: number;
  killSwitchesFired: number;
  ticketsClosed: number;
  activeTickets: number;
  triggeredTickets: number;
}

/* ------------------------------------------------------------------ */
/* CRUX — hydrated API payloads                                        */
/* ------------------------------------------------------------------ */

export interface RadarItem {
  asset: AssetInfo;
  regime: RegimeClassification;
  signals: AssetSignals;
  thesisCount: number;
  topThesis: {
    id: number;
    side: string;
    title: string;
    status: string;
    importance: number;
    backerCount: number;
    hasDebate: boolean;
  } | null;
}

export interface RadarData {
  generatedAt: string;
  items: RadarItem[];
  theses: ThesisSummary[];
  assetMap: Record<string, AssetInfo>;
  degraded: { source: string; message: string }[];
  windows: { trendingWindowDays: number };
  universe: { signalsLoaded: number; thesesLoaded: number };
}

export interface BackerRow {
  traderId: number;
  traderName: string;
  weight: number;
  counts: boolean;
  holding: ThesisHolding | null;
  lastVoicedAt: string | null;
  reasonsTotal: number;
  handle: string | null;
  profileUrl: string | null;
  winRate30d: number | null;
  scored30d: number | null;
  sampled30d: number | null;
  sharpe30d: number | null;
}

export interface InspectBundle {
  generatedAt: string;
  asset: AssetInfo;
  regime: RegimeClassification;
  signals: AssetSignals;
  theses: ThesisSummary[];
  selectedThesis: {
    summary: ThesisSummary;
    detail: ThesisDetailData | null;
    debateCounterpart: {
      id: number;
      title: string;
      side: string;
      status: string;
      importance: number;
      backerCount: number;
    } | null;
  } | null;
  backers: BackerRow[];
  holdingCount: number;
  evidence: GateEvidence | null;
  requestIds: Record<string, string | null>;
}

export interface GraveyardItem {
  thesis: ThesisSummary;
  asset: AssetInfo;
}

export interface SuggestionCandidate {
  assetId: number;
  thesisId: number;
}

export interface RuleSuggestion {
  assetId: number;
  symbol: string;
  name: string;
  thesisId: number;
  side: string;
  title: string;
  regime: MarketRegime;
  leadBackerName: string | null;
  leadWinRatePct: number | null;
  leadSampleSize: number | null;
}

export interface SuggestResponse {
  suggestions: RuleSuggestion[];
  evaluated: number;
  generatedAt: string;
}

export interface LedgerPageData {
  entries: ProofLedgerEntry[];
  tickets: WatchbookTicket[];
  stats: LedgerStats;
  graveyard: GraveyardItem[];
  graveyardError: string | null;
  webhook: WebhookStatus;
}

export interface WebhookEndpointInfo {
  id: string;
  url: string;
  description: string | null;
  status: string;
  eventTypes: string[];
  payloadSchemaVersion: number | null;
  createdAt: string | null;
}

export interface WebhookStatus {
  available: boolean;
  code: string | null;
  message: string;
  receiverConfigured: boolean;
  endpoints: WebhookEndpointInfo[];
  events: WebhookEventLog[];
}

/* ------------------------------------------------------------------ */
/* CRUX — belief mapping, X lookup, personalised views                 */
/* ------------------------------------------------------------------ */

export type BeliefStrength = "strong" | "related" | "loose";

export interface BeliefMatchItem {
  thesisId: number;
  assetId: number;
  symbol: string;
  name: string;
  side: string;
  title: string;
  statement: string;
  mustBeTrue: string | null;
  wrongIf: string | null;
  category: string | null;
  horizon: string | null;
  backerCount: number;
  importance: number;
  status: string;
  topicId: string;
  regime: MarketRegime | null;
  signalLine: string | null;
  score: number;
  strength: BeliefStrength;
  matchedTerms: string[];
}

export interface BeliefResponse {
  premise: string;
  matchedCount: number;
  evaluated: number;
  matches: BeliefMatchItem[];
  generatedAt: string;
}

export interface XProfileSummary {
  traderId: number;
  name: string;
  handle: string;
  profileUrl: string | null;
  avatarUrl: string | null;
  followers: number | null;
  platform: string;
}

export interface XPerformance30d {
  winRatePct: number | null;
  scoredCount: number | null;
  sampledCount: number | null;
  medianReturnPct: number | null;
  sharpeRatio: number | null;
}

export interface XLookupCall {
  positionId: number;
  assetId: number;
  symbol: string;
  name: string;
  direction: "long" | "short";
  openAt: string;
  openPrice: number | null;
  openPriceStatus: string | null;
  returnPct: number | null;
  returnWindow: "1D" | "7D" | "30D" | null;
}

export interface XLookupResponse {
  profile: XProfileSummary;
  performance: XPerformance30d | null;
  directionBias: string | null;
  /** Real Centaur position history for this trader (not global theses). */
  calls: XLookupCall[];
  callCount: number;
  generatedAt: string;
}

export interface PaperTicketLite {
  id: string;
  thesisId: number;
  assetId: number;
  assetSymbol: string;
  direction: "LONG" | "SHORT";
  status: KillSwitchStatus;
  createdAt: string;
  thesisTitle: string;
  wrongIf: string;
}

/* ------------------------------------------------------------------ */
/* CRUX v2 — live book, trade cards, proof, alerts, guard             */
/* ------------------------------------------------------------------ */

export interface OpenPositionRow {
  id: number;
  direction: "long" | "short";
  openAt: string;
  openPrice: number | null;
  openPriceStatus?: "final" | "provisional" | null;
  openPriceQuotedAt?: string | null;
  openPriceInstrumentId?: number | null;
  quoteSymbol?: string | null;
  currentPrice: number | null;
  currentReturnPercentage: number | null;
  traderId: number;
  assetId: number;
}

export interface AssetPositionSummary {
  assetId: number;
  openLongCount: number;
  openShortCount: number;
  totalOpen: number;
  distinctHolders: number;
  avgOpenReturnPct: number | null;
  medianOpenReturnPct: number | null;
  rowsSampled: number;
  truncated: boolean;
}

export type AlertKind =
  | "TICKET_ARMED"
  | "KILL_SWITCH_FIRED"
  | "WARNING"
  | "TICKET_CLOSED"
  | "THESIS_ENDED"
  | "WEBHOOK";

export interface CruxAlert {
  id: string;
  createdAt: string;
  kind: AlertKind;
  ticketId: string | null;
  assetSymbol: string | null;
  title: string;
  body: string;
  read: boolean;
}

export interface AlertsResponse {
  alerts: CruxAlert[];
  unread: number;
  telegramConfigured: boolean;
}

export interface BookTicketView {
  ticket: WatchbookTicket;
  livePrice: number | null;
  priceSource: string | null;
  entryPriceAtLock: number | null;
  entrySource: string | null;
  returnSinceLockPct: number | null;
  positionsAsset: AssetPositionSummary | null;
  initialHoldingStillIn: number | null;
  initialHoldingStillInPct: number | null;
  stillInBackerIds: number[];
  exitedBackerIds: number[];
}

export interface BookMonitorSummary {
  active: number;
  armed: number;
  warning: number;
  triggered: number;
  closed: number;
  avgReturnPct: number | null;
  pricedTickets: number;
  anyTriggered: boolean;
}

export interface BookMonitorData {
  generatedAt: string;
  tickets: BookTicketView[];
  summary: BookMonitorSummary;
  alerts: CruxAlert[];
  webhookEvents: WebhookEventLog[];
  degraded: string[];
}

export interface TrackRecordRow {
  ticketId: string;
  assetId: number;
  thesisId: number;
  assetSymbol: string;
  direction: "LONG" | "SHORT";
  thesisTitle: string;
  status: KillSwitchStatus;
  armedAt: string;
  closedAt: string | null;
  entryPrice: number | null;
  entrySource: string | null;
  currentPrice: number | null;
  returnPct: number | null;
  exitPrice: number | null;
  exitReturnPct: number | null;
  priceSource: string | null;
  isOpen: boolean;
}

export interface TrackRecordSummary {
  total: number;
  open: number;
  closed: number;
  triggered: number;
  avgOpenReturnPct: number | null;
  avgReturnAllPct: number | null;
  closedWinRatePct: number | null;
  closedCount: number;
  winners: number;
  losers: number;
  pricedTickets: number;
  firstArmedAt: string | null;
  btcReturnSinceFirstArmPct: number | null;
  avgTicketReturnPct: number | null;
}

export interface TrackRecordData {
  generatedAt: string;
  rows: TrackRecordRow[];
  summary: TrackRecordSummary;
  degraded: string[];
}

export interface BacktestRow {
  thesisId: number;
  assetSymbol: string;
  assetName: string;
  side: string;
  title: string;
  category: string | null;
  endReason: string;
  endedAt: string | null;
  backerCount: number;
  hasWrongIf: boolean;
  directional: boolean;
  citations: number;
  returnSinceEndPct: number | null;
  return1dAfterEndPct: number | null;
}

export interface BacktestReasonSummary {
  reason: string;
  count: number;
  nSinceEnd: number;
  avgSinceEndPct: number | null;
  medianSinceEndPct: number | null;
  n1d: number;
  avg1dPct: number | null;
  keptLosingPct: number | null;
}

export interface BacktestSummary {
  sample: number;
  directionalSample: number;
  withWrongIfPct: number | null;
  byReason: BacktestReasonSummary[];
  nSinceEnd: number;
  avgSinceEndPct: number | null;
  medianSinceEndPct: number | null;
  n1d: number;
  avg1dPct: number | null;
  keptLosingPct: number | null;
}

export interface BacktestData {
  generatedAt: string;
  windowEndedLimit: number;
  rows: BacktestRow[];
  summary: BacktestSummary;
  errors: string[];
}

export interface TradeLevel {
  label: string;
  value: string;
  tone?: "ink" | "good" | "bad" | "warn" | "mute";
  hint?: string;
}

/* ------------------------------------------------------------------ */
/* CRUX v3 — Rules Curve + "Why do I still hold this?"                 */
/* ------------------------------------------------------------------ */

export interface RulesCurvePosition {
  ticketId: string;
  thesisId: number;
  assetId: number;
  symbol: string;
  direction: "LONG" | "SHORT";
  status: "OPEN" | "CLOSED";
  armedAt: string;
  closedAt: string | null;
  entryPrice: number;
  entrySource: string | null;
  exitPrice: number | null;
  currentPrice: number | null;
  returnPct: number | null;
  priceSource: string | null;
}

export interface RulesCurveSummary {
  startValue: number;
  cruxEnd: number | null;
  cruxReturnPct: number | null;
  btcEnd: number | null;
  btcReturnPct: number | null;
  edgePct: number | null;
  cruxMaxDDPct: number | null;
  btcMaxDDPct: number | null;
  windowStart: string | null;
  windowEnd: string | null;
  days: number;
  ticketsIncluded: number;
  openIncluded: number;
  closedIncluded: number;
  duplicatesCollapsed: number;
  overridesExcluded: number;
}

export interface RulesCurveData {
  generatedAt: string;
  hasCurve: boolean;
  dates: string[];
  crux: number[];
  btc: (number | null)[];
  summary: RulesCurveSummary;
  positions: RulesCurvePosition[];
  degraded: string[];
}

export type HoldingState = "ALIVE" | "CROWDED" | "STALE" | "ENDED" | "NO_REASON";

export interface HoldingThesisView {
  id: number;
  side: string;
  title: string;
  statement: string;
  status: string;
  category: string | null;
  horizon: string | null;
  wrongIf: string | null;
  backerCount: number;
  holdingCount: number | null;
  leadName: string | null;
  leadWinRatePct: number | null;
  leadSample: number | null;
  endedReason: string | null;
  endedAt: string | null;
  citations: number;
  citation: { title: string; url: string } | null;
}

export interface HoldingBackerView {
  traderId: number;
  traderName: string;
  handle: string | null;
  holding: boolean;
  winRate30d: number | null;
  scored30d: number | null;
}

export interface HoldingReadView {
  driftHeadline: string;
  driftHint: string;
  driftPct: number | null;
  avgEntry: number | null;
  driftTone: "good" | "warn" | "ink" | "mute";
  signalLine: string | null;
  openReturnPct: number | null;
}

export interface HoldingCheckData {
  generatedAt: string;
  symbol: string;
  asset: { id: number; symbol: string; name: string; assetClass: string | null };
  state: HoldingState;
  tone: "good" | "warn" | "bad" | "mute";
  headline: string;
  body: string;
  livePrice: number | null;
  priceSource: string | null;
  changePct: number | null;
  thesis: HoldingThesisView | null;
  read: HoldingReadView | null;
  positions: AssetPositionSummary | null;
  backers: HoldingBackerView[];
  degraded: string[];
}

export interface GuardRecommendation {
  side: "LONG" | "SHORT";
  symbol: string;
  name: string;
  assetId: number;
  thesisId: number;
  title: string;
  why: string;
  invalidationRule: string | null;
  verdict: "APPROVED" | "BLOCKED";
  action: "TAKE" | "SKIP";
  preset: string;
  passedCount: number;
  totalRules: number;
  blockers: string[];
}

export interface GuardBeliefAlternative {
  thesisId: number;
  assetId: number;
  symbol: string;
  name: string;
  side: string;
  title: string;
  score: number;
  strength: BeliefStrength;
  matchedTerms: string[];
  invalidationRule: string | null;
}

export interface GuardBeliefMatch {
  score: number;
  strength: BeliefStrength;
  matchedTerms: string[];
  evaluated: number;
  matchedCount: number;
  alternatives: GuardBeliefAlternative[];
}

export interface GuardResult {
  generatedAt: string;
  mode: "check" | "belief";
  belief: string | null;
  verdict: "APPROVED" | "BLOCKED";
  allowed: boolean;
  recommendation: GuardRecommendation | null;
  beliefMatch: GuardBeliefMatch | null;
  asset: { id: number; symbol: string; name: string };
  thesis: {
    id: number;
    side: string;
    title: string;
    statement: string;
    status: string;
    wrongIf: string | null;
    backerCount: number;
    category: string | null;
    horizon: string | null;
  } | null;
  policy: GuardrailPolicy;
  preset: string;
  passedCount: number;
  totalRules: number;
  blockers: { ruleId: string; label: string; actual: string; threshold: string; reason: string }[];
  rules: { ruleId: string; label: string; passed: boolean; actual: string; threshold: string }[];
  evidence: GateEvidenceSnapshot;
  market: {
    regime: MarketRegime | null;
    plan: "long" | "short" | null;
    livePrice: number | null;
    avgCrowdEntry: number | null;
    entryDriftPct: number | null;
    openReturnPct: number | null;
  };
  positions: AssetPositionSummary | null;
  openTicket: { id: string; status: KillSwitchStatus } | null;
  requestIds: Record<string, string | null>;
  note: string;
}

/* ------------------------------------------------------------------ */
/* Trader replay — follow every Centaur call as a paper equity curve  */
/* ------------------------------------------------------------------ */

export interface TraderReplayCall {
  positionId: number;
  traderId: number;
  traderHandle: string;
  traderName: string;
  assetId: number;
  symbol: string;
  assetName: string;
  direction: "long" | "short";
  openAt: string;
  exitAt: string | null;
  entryPrice: number;
  exitPrice: number;
  returnPct: number;
  pnlDollar: number;
  status: "hold" | "stop" | "open";
  openPriceStatus: string | null;
}

export interface TraderReplayPoint {
  date: string;
  equity: number;
  btc: number | null;
}

export interface TraderReplayData {
  params: {
    holdDays: number;
    stopLossPct: number;
    sizePct: number;
    startCapital: number;
    sizeDollar: number;
  };
  traders: { traderId: number; handle: string; name: string }[];
  summary: {
    endEquity: number;
    totalReturnPct: number;
    btcReturnPct: number | null;
    edgePct: number | null;
    maxDrawdownPct: number;
    closedTrades: number;
    wins: number;
    losses: number;
    winRatePct: number | null;
    profitFactor: number | null;
    grossWin: number;
    grossLoss: number;
    avgClosedReturnPct: number | null;
    callsTotal: number;
    callsTaken: number;
    callsSkipped: number;
    openCalls: number;
    stoppedCalls: number;
    windowStart: string | null;
    windowEnd: string;
  } | null;
  points: TraderReplayPoint[];
  calls: TraderReplayCall[];
  notes: string[];
  generatedAt: string;
}

export interface TrackedTraderEntry {
  traderId: number;
  handle: string;
  name: string;
  audienceCount: number | null;
  profileUrl: string | null;
  rank: number | null;
  calls: number | null;
}

export interface TrackedTraderCatalog {
  total: number;
  matched: number;
  featured: TrackedTraderEntry[];
  traders: TrackedTraderEntry[];
  source: string;
  generatedAt: string;
}
