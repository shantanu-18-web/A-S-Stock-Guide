export interface MarketEntry {
  platform: string;
  price: number;
  currency: string;
  url: string;
  trend: 'up' | 'down' | 'neutral';
}

export interface CollectionData {
  collection: string;
  symbol: string;
  lastUpdated: string;
  markets: MarketEntry[];
}
