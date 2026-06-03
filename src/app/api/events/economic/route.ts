import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// TradingView's public economic calendar endpoint (used by their widget)
// Returns events with importance: -1 low, 0 medium, 1 high
const TV_URL = "https://economic-calendar.tradingview.com/events";

// Major-impact countries we care about
const COUNTRIES = "US,EU,GB,DE,JP,CN,CA,FR,IT,AU,CH";

interface TvEvent {
  id: string;
  title: string;
  country: string;
  indicator?: string;
  category?: string;
  period?: string;
  source?: string;
  actual?: number | null;
  previous?: number | null;
  forecast?: number | null;
  currency?: string;
  unit?: string;
  scale?: string;
  importance: number; // -1, 0, 1
  date: string; // ISO
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  // Default: current week (Monday → Sunday) in UTC
  const now = new Date();
  const day = now.getUTCDay(); // 0 = Sunday
  const monOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + monOffset));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  sunday.setUTCHours(23, 59, 59, 999);

  const from = fromParam ? new Date(fromParam) : monday;
  const to = toParam ? new Date(toParam) : sunday;

  const url = `${TV_URL}?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&countries=${COUNTRIES}`;

  try {
    const res = await fetch(url, {
      headers: {
        Origin: "https://www.tradingview.com",
        Referer: "https://www.tradingview.com/",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `TradingView error: ${res.status}`, details: body.slice(0, 300) },
        { status: 502 }
      );
    }
    const data = await res.json();
    const result: TvEvent[] = Array.isArray(data?.result) ? data.result : [];

    // Keep only HIGH importance events (importance = 1)
    const filtered = result
      .filter((e) => e.importance === 1)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return NextResponse.json({
      from: from.toISOString(),
      to: to.toISOString(),
      count: filtered.length,
      events: filtered,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to fetch economic events", message: String(err) },
      { status: 500 }
    );
  }
}
