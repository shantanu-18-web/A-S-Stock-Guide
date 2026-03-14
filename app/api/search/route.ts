import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');

  if (!q || q.trim().length < 2) {
    return NextResponse.json(
      { error: 'Query must be at least 2 characters' },
      { status: 400 },
    );
  }

  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q.trim())}&quotesCount=10&newsCount=0&listsCount=0&enableFuzzyQuery=true`;

    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
      },
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Search failed' },
        { status: 502 },
      );
    }

    const json = await res.json();
    const quotes = json?.quotes ?? [];

    const results = quotes.map((q: Record<string, string>) => ({
      symbol: q.symbol,
      name: q.longname || q.shortname || q.symbol,
      type: q.quoteType || 'UNKNOWN',   // EQUITY, MUTUALFUND, ETF, INDEX, CRYPTOCURRENCY, etc.
      exchange: q.exchange || '—',
    }));

    return NextResponse.json({ results });
  } catch (err) {
    console.error('Search API error:', err);
    return NextResponse.json(
      { error: 'Search service unavailable' },
      { status: 500 },
    );
  }
}
