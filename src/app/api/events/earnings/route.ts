import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Nasdaq public earnings calendar (used by their site)
// One call per date, returns rows with company, ticker, time (BMO/AMC/TAS), eps estimates
const NASDAQ_URL = "https://api.nasdaq.com/api/calendar/earnings";

interface NasdaqRow {
  symbol: string;
  name: string;
  marketCap?: string;
  fiscalQuarterEnding?: string;
  epsForecast?: string;
  noOfEsts?: string;
  lastYearRptDt?: string;
  lastYearEPS?: string;
  time?: string; // "time-pre-market", "time-after-hours", "time-not-supplied"
}

interface EarningsItem {
  date: string; // YYYY-MM-DD
  symbol: string;
  name: string;
  marketCap: number | null; // numeric, USD
  epsForecast: string | null;
  time: "bmo" | "amc" | "tas"; // before / after / time-not-supplied
}

function parseMarketCap(s: string | undefined): number | null {
  if (!s) return null;
  const num = Number(s.replace(/[$,]/g, ""));
  return Number.isFinite(num) ? num : null;
}

function classifyTime(t: string | undefined): "bmo" | "amc" | "tas" {
  if (!t) return "tas";
  if (t.includes("pre")) return "bmo";
  if (t.includes("after")) return "amc";
  return "tas";
}

function fmtDate(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

async function fetchDay(dateStr: string): Promise<EarningsItem[]> {
  const url = `${NASDAQ_URL}?date=${dateStr}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9",
      Origin: "https://www.nasdaq.com",
      Referer: "https://www.nasdaq.com/",
    },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const data = await res.json().catch(() => null);
  const rows: NasdaqRow[] = data?.data?.rows ?? [];
  return rows.map((r) => ({
    date: dateStr,
    symbol: r.symbol,
    name: r.name,
    marketCap: parseMarketCap(r.marketCap),
    epsForecast: r.epsForecast && r.epsForecast !== "N/A" ? r.epsForecast : null,
    time: classifyTime(r.time),
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const fromParam = searchParams.get("from");
  const minMcapParam = searchParams.get("minMcap");
  const minMcap = minMcapParam ? Number(minMcapParam) : 100_000_000_000; // default: $100B+

  // Default: current week Mon-Fri (no earnings on weekends typically)
  const now = new Date();
  const day = now.getUTCDay();
  const monOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + monOffset));
  const start = fromParam ? new Date(fromParam) : monday;

  // Build Mon-Fri dates
  const dates: string[] = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    dates.push(fmtDate(d));
  }

  try {
    const settled = await Promise.all(dates.map(fetchDay));
    const all = settled.flat();
    const filtered = all
      .filter((e) => (e.marketCap ?? 0) >= minMcap)
      .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));

    return NextResponse.json({
      from: dates[0],
      to: dates[dates.length - 1],
      count: filtered.length,
      earnings: filtered,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to fetch earnings", message: String(err) },
      { status: 500 }
    );
  }
}
