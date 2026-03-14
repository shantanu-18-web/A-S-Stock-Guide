import { NextRequest, NextResponse } from 'next/server';

/* ═══════════ TYPES ═══════════ */

interface Suggestion {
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
  reasons: { icon: string; text: string; sentiment: 'bullish' | 'bearish' | 'neutral' }[];
}

/* ═══════════ ANALYSIS ENGINE ═══════════ */

function computeSuggestion(
  currentPrice: number,
  previousClose: number,
  history: { date: string; close: number }[],
  dayHigh: number | null,
  dayLow: number | null,
  volume: number | null,
): Suggestion {
  const reasons: { icon: string; text: string; sentiment: 'bullish' | 'bearish' | 'neutral' }[] = [];
  let score = 0;

  const dailyChange = previousClose !== 0 ? ((currentPrice - previousClose) / previousClose) * 100 : 0;

  // ── 1. Daily momentum ──
  if (dailyChange > 3) {
    score += 20;
    reasons.push({ icon: '🚀', text: `Strong rally today (+${dailyChange.toFixed(2)}%) — bullish momentum`, sentiment: 'bullish' });
  } else if (dailyChange > 1) {
    score += 10;
    reasons.push({ icon: '📈', text: `Positive movement today (+${dailyChange.toFixed(2)}%) — mild buying interest`, sentiment: 'bullish' });
  } else if (dailyChange > 0) {
    score += 3;
    reasons.push({ icon: '↗️', text: `Marginal gain today (+${dailyChange.toFixed(2)}%)`, sentiment: 'neutral' });
  } else if (dailyChange > -1) {
    score -= 3;
    reasons.push({ icon: '↘️', text: `Slight dip today (${dailyChange.toFixed(2)}%)`, sentiment: 'neutral' });
  } else if (dailyChange > -3) {
    score -= 10;
    reasons.push({ icon: '📉', text: `Declining today (${dailyChange.toFixed(2)}%) — selling pressure`, sentiment: 'bearish' });
  } else {
    score -= 20;
    reasons.push({ icon: '⚠️', text: `Sharp sell-off today (${dailyChange.toFixed(2)}%) — high risk zone`, sentiment: 'bearish' });
  }

  // ── 2. Multi-day trend (5-day) ──
  if (history.length >= 5) {
    const last5 = history.slice(-5);
    let upDays = 0, downDays = 0;
    for (let i = 1; i < last5.length; i++) {
      if (last5[i].close > last5[i - 1].close) upDays++;
      else if (last5[i].close < last5[i - 1].close) downDays++;
    }
    const weekChange = ((last5[last5.length - 1].close - last5[0].close) / last5[0].close) * 100;

    if (upDays >= 4) {
      score += 20;
      reasons.push({ icon: '🔥', text: `${upDays}/4 days rising this week (+${weekChange.toFixed(1)}%) — strong bullish streak`, sentiment: 'bullish' });
    } else if (upDays >= 3) {
      score += 10;
      reasons.push({ icon: '📊', text: `${upDays}/4 days up this week — moderately bullish`, sentiment: 'bullish' });
    } else if (downDays >= 4) {
      score -= 20;
      reasons.push({ icon: '🔻', text: `${downDays}/4 days falling this week (${weekChange.toFixed(1)}%) — strong bearish streak`, sentiment: 'bearish' });
    } else if (downDays >= 3) {
      score -= 10;
      reasons.push({ icon: '📉', text: `${downDays}/4 days down this week — moderately bearish`, sentiment: 'bearish' });
    } else {
      reasons.push({ icon: '🔄', text: `Mixed price action this week — sideways consolidation`, sentiment: 'neutral' });
    }
  }

  // ── 3. Moving average (SMA) ──
  if (history.length >= 5) {
    const closes = history.map(h => h.close);
    const sma = closes.reduce((a, b) => a + b, 0) / closes.length;
    const deviation = ((currentPrice - sma) / sma) * 100;

    if (deviation > 5) {
      score += 5;
      reasons.push({ icon: '⬆️', text: `Trading ${deviation.toFixed(1)}% above the ${closes.length}-day SMA — bullish but potentially overextended`, sentiment: 'bullish' });
    } else if (deviation > 0) {
      score += 15;
      reasons.push({ icon: '✅', text: `Holding ${deviation.toFixed(1)}% above the ${closes.length}-day SMA — healthy uptrend`, sentiment: 'bullish' });
    } else if (deviation > -5) {
      score -= 10;
      reasons.push({ icon: '⚡', text: `${Math.abs(deviation).toFixed(1)}% below the ${closes.length}-day SMA — watch for breakdown`, sentiment: 'bearish' });
    } else {
      score -= 15;
      reasons.push({ icon: '🔴', text: `Significantly below SMA (${Math.abs(deviation).toFixed(1)}%) — deep bearish territory`, sentiment: 'bearish' });
    }
  }

  // ── 4. Volatility ──
  let volatilityPct = 0;
  if (dayHigh != null && dayLow != null && currentPrice > 0) {
    volatilityPct = ((dayHigh - dayLow) / currentPrice) * 100;
    if (volatilityPct > 6) {
      score -= 10;
      reasons.push({ icon: '🌊', text: `Extreme intraday volatility (${volatilityPct.toFixed(1)}% range) — very risky for short-term`, sentiment: 'bearish' });
    } else if (volatilityPct > 3) {
      score -= 5;
      reasons.push({ icon: '📊', text: `Moderate volatility (${volatilityPct.toFixed(1)}% range) — proceed with caution`, sentiment: 'neutral' });
    } else {
      score += 5;
      reasons.push({ icon: '🛡️', text: `Low volatility (${volatilityPct.toFixed(1)}% range) — stable and predictable`, sentiment: 'bullish' });
    }
  }

  // ── 5. Position in day range ──
  if (dayHigh != null && dayLow != null && dayHigh !== dayLow) {
    const pos = ((currentPrice - dayLow) / (dayHigh - dayLow)) * 100;
    if (pos > 80) {
      score += 10;
      reasons.push({ icon: '💪', text: `Trading near day's high (${pos.toFixed(0)}th percentile) — buyers in control`, sentiment: 'bullish' });
    } else if (pos < 20) {
      score -= 10;
      reasons.push({ icon: '😰', text: `Trading near day's low (${pos.toFixed(0)}th percentile) — sellers dominating`, sentiment: 'bearish' });
    } else {
      reasons.push({ icon: '⚖️', text: `Mid-range trading (${pos.toFixed(0)}th percentile) — balanced supply and demand`, sentiment: 'neutral' });
    }
  }

  // ── 6. Volume insight ──
  if (volume != null) {
    if (volume > 50_000_000) {
      score += 5;
      reasons.push({ icon: '📢', text: `Very high volume (${(volume / 1_000_000).toFixed(1)}M) — strong market interest`, sentiment: 'bullish' });
    } else if (volume < 500_000) {
      score -= 5;
      reasons.push({ icon: '🔇', text: `Low volume (${(volume / 1000).toFixed(0)}K) — thin liquidity, higher spread risk`, sentiment: 'bearish' });
    }
  }

  // ── SIGNAL ──
  let signal: Suggestion['signal'];
  if (score >= 40) signal = 'STRONG BUY';
  else if (score >= 15) signal = 'BUY';
  else if (score <= -40) signal = 'STRONG SELL';
  else if (score <= -15) signal = 'SELL';
  else signal = 'HOLD';

  const confidence = Math.min(100, Math.abs(score) * 1.8);

  // ── RISK LEVEL ──
  let riskLevel: Suggestion['riskLevel'] = 'MODERATE';
  if (volatilityPct > 5 || Math.abs(dailyChange) > 5) riskLevel = 'VERY HIGH';
  else if (volatilityPct > 3 || Math.abs(dailyChange) > 3) riskLevel = 'HIGH';
  else if (volatilityPct < 1.5 && Math.abs(dailyChange) < 1) riskLevel = 'LOW';

  // ── PRICE TARGETS ──
  let support: number | null = null;
  let resistance: number | null = null;
  if (history.length >= 5) {
    const closes = history.slice(-10).map(h => h.close);
    support = parseFloat(Math.min(...closes).toFixed(2));
    resistance = parseFloat(Math.max(...closes).toFixed(2));
  }

  let stopLoss: number | null = null;
  let targetPrice: number | null = null;
  if (signal.includes('BUY')) {
    stopLoss = parseFloat((currentPrice * 0.95).toFixed(2));
    targetPrice = parseFloat((currentPrice * 1.08).toFixed(2));
  } else if (signal.includes('SELL')) {
    stopLoss = parseFloat((currentPrice * 1.03).toFixed(2));
    targetPrice = parseFloat((currentPrice * 0.92).toFixed(2));
  }

  // ── STRATEGY ──
  let strategy: string;
  let horizon: string;
  if (signal === 'STRONG BUY') {
    strategy = 'Consider a position entry. Strong fundamentals and technicals align. Use a trailing stop-loss to protect gains.';
    horizon = 'Short to Medium Term (1–4 weeks)';
  } else if (signal === 'BUY') {
    strategy = 'Gradually accumulate in small positions. Wait for minor dips to add more. Keep stop-loss tight.';
    horizon = 'Short Term (1–2 weeks)';
  } else if (signal === 'STRONG SELL') {
    strategy = 'Consider exiting positions or hedging. The bearish signals are overwhelming. Avoid bottom-fishing until trend reversal.';
    horizon = 'Immediate (exit now or within days)';
  } else if (signal === 'SELL') {
    strategy = 'Reduce exposure and book partial profits if in gains. Avoid fresh entries until the trend stabilizes.';
    horizon = 'Short Term (days to 1 week)';
  } else {
    strategy = 'Wait and watch. No clear direction — avoid making large trades. Monitor for a breakout above resistance or breakdown below support.';
    horizon = 'Wait for clarity (1–3 days)';
  }

  // ── SUMMARY ──
  const summaryMap: Record<Suggestion['signal'], string> = {
    'STRONG BUY': `${currentPrice > 0 ? 'Price action and momentum strongly favor buyers' : 'Analysis favors buying'}. Multiple indicators are bullish with ${confidence.toFixed(0)}% conviction.`,
    'BUY': `Moderately bullish setup. More indicators lean positive than negative. Good opportunity for a measured entry.`,
    'HOLD': `No clear directional bias. The asset is in a consolidation phase. Wait for a decisive move before committing capital.`,
    'SELL': `Bearish pressure is building. Consider reducing exposure. Risk-reward is unfavorable for new long positions.`,
    'STRONG SELL': `Strong bearish signals across multiple indicators. Protect capital — this is not the time to be a buyer.`,
  };

  return {
    signal,
    confidence: parseFloat(confidence.toFixed(0)),
    riskLevel,
    summary: summaryMap[signal],
    strategy,
    horizon,
    support,
    resistance,
    stopLoss,
    targetPrice,
    reasons,
  };
}

/* ═══════════ ROUTE HANDLER ═══════════ */

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');

  if (!symbol) {
    return NextResponse.json({ error: 'Missing "symbol" query parameter' }, { status: 400 });
  }

  const ticker = symbol.trim();

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1mo`;

    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Ticker "${ticker}" not found or upstream error` }, { status: 404 });
    }

    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    const indicators = json?.chart?.result?.[0]?.indicators?.quote?.[0];
    const timestamps = json?.chart?.result?.[0]?.timestamp;

    if (!meta) {
      return NextResponse.json({ error: `No data returned for "${ticker}"` }, { status: 404 });
    }

    const currentPrice: number = meta.regularMarketPrice ?? 0;
    const previousClose: number = meta.chartPreviousClose ?? meta.previousClose ?? 0;
    const change = currentPrice - previousClose;
    const changePercent = previousClose !== 0 ? (change / previousClose) * 100 : 0;
    const dayHigh = meta.regularMarketDayHigh ?? null;
    const dayLow = meta.regularMarketDayLow ?? null;
    const volume = meta.regularMarketVolume ?? null;

    const history: { date: string; close: number }[] = [];
    if (timestamps && indicators?.close) {
      for (let i = 0; i < timestamps.length; i++) {
        const closeVal = indicators.close[i];
        if (closeVal != null) {
          history.push({
            date: new Date(timestamps[i] * 1000).toISOString().split('T')[0],
            close: parseFloat(closeVal.toFixed(2)),
          });
        }
      }
    }

    const suggestion = computeSuggestion(currentPrice, previousClose, history, dayHigh, dayLow, volume);
    const recentHistory = history.slice(-5);

    return NextResponse.json({
      symbol: meta.symbol ?? ticker,
      name: meta.longName ?? meta.shortName ?? ticker,
      price: parseFloat(currentPrice.toFixed(2)),
      currency: meta.currency ?? 'USD',
      exchange: meta.exchangeName ?? '—',
      change: parseFloat(change.toFixed(2)),
      changePercent: parseFloat(changePercent.toFixed(2)),
      trend: change < 0 ? 'down' : change > 0 ? 'up' : 'neutral',
      dayHigh,
      dayLow,
      volume,
      previousClose: parseFloat(previousClose.toFixed(2)),
      history: recentHistory,
      suggestion,
    });
  } catch (err) {
    console.error('Stock API error:', err);
    return NextResponse.json({ error: 'Failed to fetch stock data' }, { status: 500 });
  }
}
