'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { CollectionData } from '@/types';
import type { StockData } from '@/types/stock';
import prices from '../data/prices.json';

const collections: CollectionData[] = prices as CollectionData[];

type Mode = 'nft' | 'stock';

interface SearchResult {
  symbol: string;
  name: string;
  type: string;
  exchange: string;
}

export default function Home(): React.JSX.Element {
  const [mode, setMode] = useState<Mode>('stock');
  const [query, setQuery] = useState<string>('');
  const [stockData, setStockData] = useState<StockData | null>(null);
  const [stockLoading, setStockLoading] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);

  // Search suggestions
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // NFT search
  const displayData: CollectionData | undefined =
    mode === 'nft' && query.trim() !== ''
      ? collections.find(
        (p) =>
          p.collection.toLowerCase().includes(query.toLowerCase()) ||
          p.symbol.toLowerCase().includes(query.toLowerCase()),
      )
      : mode === 'nft'
        ? collections[0]
        : undefined;

  // Fetch stock/mutual fund data
  const fetchStock = useCallback(async (symbol?: string) => {
    const ticker = symbol || query.trim();
    if (!ticker) return;
    setStockLoading(true);
    setStockError(null);
    setStockData(null);
    setShowSuggestions(false);
    try {
      const res = await fetch(`/api/stock?symbol=${encodeURIComponent(ticker)}`);
      const json = await res.json();
      if (!res.ok) {
        setStockError(json.error || 'Failed to fetch data');
      } else {
        setStockData(json as StockData);
      }
    } catch {
      setStockError('Network error — could not reach server');
    } finally {
      setStockLoading(false);
    }
  }, [query]);

  // Debounced search suggestions
  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (mode !== 'stock') return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (val.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(val.trim())}`);
        const json = await res.json();
        if (res.ok && json.results) {
          setSuggestions(json.results);
          setShowSuggestions(true);
        }
      } catch {
        // silent fail for search
      } finally {
        setSearchLoading(false);
      }
    }, 350);
  };

  const selectSuggestion = (result: SearchResult) => {
    setQuery(result.name);
    setShowSuggestions(false);
    fetchStock(result.symbol);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && mode === 'stock') {
      setShowSuggestions(false);
      fetchStock();
    }
  };

  const typeLabel = (type: string): string => {
    switch (type) {
      case 'EQUITY': return 'Stock';
      case 'MUTUALFUND': return 'Mutual Fund';
      case 'ETF': return 'ETF';
      case 'INDEX': return 'Index';
      case 'CRYPTOCURRENCY': return 'Crypto';
      case 'FUTURE': return 'Future';
      case 'OPTION': return 'Option';
      default: return type;
    }
  };

  const typeBadgeClass = (type: string): string => {
    switch (type) {
      case 'MUTUALFUND': return 'type-mf';
      case 'ETF': return 'type-etf';
      case 'CRYPTOCURRENCY': return 'type-crypto';
      default: return 'type-default';
    }
  };

  return (
    <main className="container">
      <div className="glow-orb" />

      <header>
        <h1>Market Index</h1>
        <p className="subtitle">
          Real-time tracking for Stocks, Mutual Funds &amp; Web3
        </p>
      </header>

      {/* Mode Tabs */}
      <div className="tabs">
        <button
          id="tab-stock"
          className={`tab ${mode === 'stock' ? 'tab-active' : ''}`}
          onClick={() => { setMode('stock'); setQuery(''); setStockData(null); setStockError(null); setSuggestions([]); }}
        >
          Stocks & Funds
        </button>
        <button
          id="tab-nft"
          className={`tab ${mode === 'nft' ? 'tab-active' : ''}`}
          onClick={() => { setMode('nft'); setQuery(''); setStockData(null); setStockError(null); setSuggestions([]); }}
        >
          NFT Collections
        </button>
      </div>

      {/* Search Bar */}
      <div className="search-container" ref={wrapperRef}>
        <div className="search-input-wrapper">
          <input
            id="collection-search"
            type="text"
            className="search-input"
            placeholder={
              mode === 'stock'
                ? 'Search any stock, mutual fund, or ETF by name or ticker…'
                : 'Search collections (e.g. BAYC, CryptoPunks, Pudgy Penguins)'
            }
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
            autoComplete="off"
          />
          {searchLoading && <div className="search-spinner" />}

          {/* Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && mode === 'stock' && (
            <div className="suggestions-dropdown">
              {suggestions.map((s) => (
                <button
                  key={s.symbol}
                  className="suggestion-item"
                  onClick={() => selectSuggestion(s)}
                >
                  <div className="suggestion-left">
                    <span className="suggestion-symbol">{s.symbol}</span>
                    <span className="suggestion-name">{s.name}</span>
                  </div>
                  <span className={`suggestion-type ${typeBadgeClass(s.type)}`}>
                    {typeLabel(s.type)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {mode === 'stock' && (
          <button
            id="search-btn"
            className="search-btn"
            onClick={() => fetchStock()}
            disabled={stockLoading}
          >
            {stockLoading ? 'Loading…' : 'Fetch'}
          </button>
        )}
      </div>

      {/* ═══════════════════ STOCK VIEW ═══════════════════ */}
      {mode === 'stock' && (
        <>
          {stockLoading && (
            <div className="loading-indicator">
              <div className="spinner" />
              <span>Fetching market data…</span>
            </div>
          )}

          {stockError && (
            <div className="table-wrapper empty-state error-state">
              {stockError}
            </div>
          )}

          {stockData && !stockLoading && (
            <div className="stock-card">
              <div className="stock-header">
                <div>
                  <h2 className="stock-symbol">{stockData.symbol}</h2>
                  <p className="stock-name">{stockData.name}</p>
                </div>
                <div className={`stock-price-block trend-${stockData.trend}`}>
                  <span className="stock-price">
                    {stockData.currency === 'USD' ? '$' : stockData.currency === 'INR' ? '₹' : ''}{stockData.price.toFixed(2)}
                    {stockData.currency !== 'USD' && stockData.currency !== 'INR' && (
                      <span className="currency"> {stockData.currency}</span>
                    )}
                  </span>
                  <span className="stock-change">
                    {stockData.change >= 0 ? '+' : ''}{stockData.change.toFixed(2)} ({stockData.changePercent >= 0 ? '+' : ''}{stockData.changePercent.toFixed(2)}%)
                  </span>
                </div>
              </div>

              <div className="stock-details">
                <div className="stat">
                  <span className="stat-label">Exchange</span>
                  <span className="stat-value">{stockData.exchange}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Previous Close</span>
                  <span className="stat-value">{stockData.previousClose.toFixed(2)}</span>
                </div>
                {stockData.dayHigh != null && (
                  <div className="stat">
                    <span className="stat-label">Day High</span>
                    <span className="stat-value trend-up">{stockData.dayHigh.toFixed(2)}</span>
                  </div>
                )}
                {stockData.dayLow != null && (
                  <div className="stat">
                    <span className="stat-label">Day Low</span>
                    <span className="stat-value trend-down">{stockData.dayLow.toFixed(2)}</span>
                  </div>
                )}
                {stockData.volume != null && (
                  <div className="stat">
                    <span className="stat-label">Volume</span>
                    <span className="stat-value">{stockData.volume.toLocaleString()}</span>
                  </div>
                )}
              </div>

              {/* History */}
              {stockData.history.length > 0 && (
                <div className="history-section">
                  <h3 className="history-title">5-Day History</h3>
                  <table className="market-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Close</th>
                        <th>Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stockData.history.map((h, i) => {
                        const prev = i > 0 ? stockData.history[i - 1].close : stockData.previousClose;
                        const diff = h.close - prev;
                        const diffPct = prev !== 0 ? (diff / prev) * 100 : 0;
                        const cls = diff < 0 ? 'trend-down' : diff > 0 ? 'trend-up' : 'trend-neutral';
                        return (
                          <tr key={h.date}>
                            <td>{h.date}</td>
                            <td className={`price-cell ${cls}`}>
                              {h.close.toFixed(2)}
                            </td>
                            <td className={cls}>
                              {diff >= 0 ? '+' : ''}{diff.toFixed(2)} ({diffPct >= 0 ? '+' : ''}{diffPct.toFixed(2)}%)
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ═══ DETAILED SUGGESTION ═══ */}
              {stockData.suggestion && (
                <div className="suggestion-section">
                  {/* Header: Title + Signal Badge */}
                  <div className="suggestion-header">
                    <h3 className="suggestion-title">Detailed AI Analysis</h3>
                    <span className={`suggestion-signal signal-${stockData.suggestion.signal.includes('BUY') ? 'buy' : stockData.suggestion.signal.includes('SELL') ? 'sell' : 'hold'}`}>
                      {stockData.suggestion.signal.includes('BUY') && '▲ '}
                      {stockData.suggestion.signal.includes('SELL') && '▼ '}
                      {stockData.suggestion.signal === 'HOLD' && '● '}
                      {stockData.suggestion.signal}
                    </span>
                  </div>

                  {/* Summary */}
                  <p className="suggestion-summary">{stockData.suggestion.summary}</p>

                  {/* Confidence + Risk Row */}
                  <div className="metrics-row">
                    <div className="metric-block">
                      <span className="metric-label">Confidence</span>
                      <div className="confidence-bar-bg">
                        <div
                          className={`confidence-bar-fill signal-bg-${stockData.suggestion.signal.includes('BUY') ? 'buy' : stockData.suggestion.signal.includes('SELL') ? 'sell' : 'hold'}`}
                          style={{ width: `${stockData.suggestion.confidence}%` }}
                        />
                      </div>
                      <span className="metric-value">{stockData.suggestion.confidence}%</span>
                    </div>
                    <div className="metric-block">
                      <span className="metric-label">Risk Level</span>
                      <span className={`risk-badge risk-${stockData.suggestion.riskLevel.toLowerCase().replace(' ', '-')}`}>
                        {stockData.suggestion.riskLevel}
                      </span>
                    </div>
                  </div>

                  {/* Price Targets Grid */}
                  <div className="targets-grid">
                    {stockData.suggestion.support != null && (
                      <div className="target-card">
                        <span className="target-label">Support</span>
                        <span className="target-value trend-down">{stockData.suggestion.support.toFixed(2)}</span>
                      </div>
                    )}
                    {stockData.suggestion.resistance != null && (
                      <div className="target-card">
                        <span className="target-label">Resistance</span>
                        <span className="target-value trend-up">{stockData.suggestion.resistance.toFixed(2)}</span>
                      </div>
                    )}
                    {stockData.suggestion.stopLoss != null && (
                      <div className="target-card">
                        <span className="target-label">Stop Loss</span>
                        <span className="target-value" style={{ color: '#ff4444' }}>{stockData.suggestion.stopLoss.toFixed(2)}</span>
                      </div>
                    )}
                    {stockData.suggestion.targetPrice != null && (
                      <div className="target-card">
                        <span className="target-label">Target Price</span>
                        <span className="target-value" style={{ color: 'var(--accent-drop)' }}>{stockData.suggestion.targetPrice.toFixed(2)}</span>
                      </div>
                    )}
                  </div>

                  {/* Strategy + Horizon */}
                  <div className="strategy-cards">
                    <div className="strategy-card">
                      <span className="strategy-label">💡 Recommended Strategy</span>
                      <p className="strategy-text">{stockData.suggestion.strategy}</p>
                    </div>
                    <div className="strategy-card">
                      <span className="strategy-label">⏱ Investment Horizon</span>
                      <p className="strategy-text">{stockData.suggestion.horizon}</p>
                    </div>
                  </div>

                  {/* Analysis Reasons */}
                  <div className="reasons-block">
                    <h4 className="reasons-title">Factor Analysis</h4>
                    <ul className="suggestion-reasons">
                      {stockData.suggestion.reasons.map((r, i) => (
                        <li key={i} className={`reason-item reason-${r.sentiment}`}>
                          <span className="reason-icon">{r.icon}</span>
                          <span className="reason-text">{r.text}</span>
                          <span className={`reason-badge sentiment-${r.sentiment}`}>
                            {r.sentiment}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <p className="suggestion-disclaimer">
                    ⚠ This is algorithmic analysis based on short-term price data only. Not financial advice. Always do your own research before investing.
                  </p>
                </div>
              )}
            </div>
          )}

          {!stockData && !stockLoading && !stockError && (
            <div className="table-wrapper empty-state">
              Start typing to search for any <strong>stock</strong>, <strong>mutual fund</strong>, or <strong>ETF</strong> — then select from the dropdown or press Enter.
            </div>
          )}
        </>
      )}

      {/* ═══════════════════ NFT VIEW ═══════════════════ */}
      {mode === 'nft' && displayData && (
        <div className="table-wrapper">
          <table className="market-table">
            <thead>
              <tr>
                <th colSpan={4} className="collection-header">
                  {displayData.collection} ({displayData.symbol})
                </th>
              </tr>
              <tr>
                <th>Platform</th>
                <th>Floor Price</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {[...displayData.markets]
                .sort((a, b) => a.price - b.price)
                .map((market) => {
                  const bestDealPrice = Math.min(
                    ...displayData.markets.map((m) => m.price),
                  );
                  const isBest = market.price === bestDealPrice;

                  let trendClass = 'trend-neutral';
                  let trendIcon = '—';
                  if (market.trend === 'down') {
                    trendClass = 'trend-down';
                    trendIcon = '▼';
                  } else if (market.trend === 'up') {
                    trendClass = 'trend-up';
                    trendIcon = '▲';
                  }

                  return (
                    <tr key={market.platform}>
                      <td className="platform-name">
                        {market.platform}
                        {isBest && (
                          <span className="badge-best">Best Deal</span>
                        )}
                      </td>
                      <td className={`price-cell ${trendClass}`}>
                        {market.price.toFixed(2)}{' '}
                        <span className="currency">{market.currency}</span>
                      </td>
                      <td>
                        <span className={`trend-indicator ${trendClass}`}>
                          {trendIcon}
                        </span>
                      </td>
                      <td>
                        <a
                          href={market.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link-btn"
                        >
                          Trade →
                        </a>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'nft' && !displayData && query.trim() !== '' && (
        <div className="table-wrapper empty-state">
          No collections found matching &ldquo;{query}&rdquo;.
        </div>
      )}
    </main>
  );
}
