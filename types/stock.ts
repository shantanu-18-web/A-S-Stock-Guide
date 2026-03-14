export interface SuggestionReason {
  icon: string;
  text: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
}

export interface Suggestion {
  signal: 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL';
  confidence: number;
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'VERY HIGH';
  summary: string;
  strategy: string;
  horizon: string;
  support: number | null;
  resistance: number | null;
  stopLoss: number | null;
  targetPrice: number | null;
  reasons: SuggestionReason[];
}

export interface StockData {
  symbol: string;
  name: string;
  price: number;
  currency: string;
  exchange: string;
  change: number;
  changePercent: number;
  trend: 'up' | 'down' | 'neutral';
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  previousClose: number;
  history: { date: string; close: number }[];
  suggestion: Suggestion;
}
