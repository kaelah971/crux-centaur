// Shared types for live market-price charts (Yahoo Finance for listed assets,
// Hyperliquid for crypto). Centaur remains the source for all positioning,
// theses, backers and trader stats; these prices only draw real market charts.

export type ChartTf = "1D" | "1W" | "1M" | "1Y";

export interface MarketQuote {
  assetId: number;
  symbol: string;
  price: number;
  changePct: number;
  spark: number[];
  source: "hyperliquid" | "yahoo";
}

export interface ThemeMove {
  id: string;
  label: string;
  changePct: number | null;
  count: number;
  bars: number[];
}

export interface MoverQuote {
  assetId: number;
  symbol: string;
  name: string;
  price: number;
  changePct: number;
}

export interface MarketOverview {
  quotes: Record<string, MarketQuote>;
  gainers: MoverQuote[];
  losers: MoverQuote[];
  themes: ThemeMove[];
  breadth: {
    advancers: number;
    decliners: number;
    total: number;
    avgChangePct: number | null;
    label: "bullish" | "bearish" | "mixed";
    headline: string;
  };
  generatedAt: string;
}

export interface ChartCandle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface ChartResponse {
  assetId: number;
  symbol: string;
  name: string;
  tf: ChartTf;
  source: string;
  price: number | null;
  changePct: number | null;
  high: number | null;
  low: number | null;
  candles: ChartCandle[];
  generatedAt: string;
}
