import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TV_URL = "https://economic-calendar.tradingview.com/events";

interface TvEvent {
  title: string;
  country: string;
  date: string;
  actual?: number | null;
  unit?: string;
  scale?: string;
  importance: number;
}

// Alias pairs: [keywords that appear in FF title] ↔ [keywords that appear in TV title]
// Used for events where both sources use completely different names.
const KNOWN_ALIASES: Array<[string[], string[]]> = [
  // "Federal Funds Rate" (FF) ↔ "Fed Interest Rate Decision" (TV)
  [["federal funds", "fed funds"], ["fed interest rate", "interest rate decision"]],
  // "Advance GDP q/q" (FF) ↔ "GDP Growth Rate QoQ Adv" (TV)
  [["advance gdp", "gdp adv"], ["gdp growth rate"]],
  // "Flash Manufacturing PMI" ↔ "Manufacturing PMI Flash"
  [["flash manufacturing"], ["manufacturing pmi flash"]],
  [["flash services pmi"], ["services pmi flash"]],
  // "FOMC Meeting Minutes" ↔ "Fed Meeting Minutes"
  [["fomc meeting minutes", "fomc minutes"], ["fed meeting minutes", "federal reserve minutes"]],
];

function normalizeTitle(s: string): string {
  return s
    .toLowerCase()
    // Remove common period suffixes before stripping punctuation
    .replace(/\b(m\/m|y\/y|q\/q|prel|preliminary|final|adj|s\.a\.|n\.s\.a\.|mom|yoy|qoq|adv|advanced)\b/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titlesMatch(ffTitle: string, tvTitle: string): boolean {
  const ff = normalizeTitle(ffTitle);
  const tv = normalizeTitle(tvTitle);

  if (ff === tv) return true;
  if (tv.includes(ff) || ff.includes(tv)) return true;

  // Alias-based matching for divergent naming conventions
  for (const [ffKeys, tvKeys] of KNOWN_ALIASES) {
    const ffMatch = ffKeys.some((k) => ff.includes(k));
    const tvMatch = tvKeys.some((k) => tv.includes(k));
    if (ffMatch && tvMatch) return true;
    // Also handle reversed direction
    const ffMatchRev = tvKeys.some((k) => ff.includes(k));
    const tvMatchRev = ffKeys.some((k) => tv.includes(k));
    if (ffMatchRev && tvMatchRev) return true;
  }

  // Token-based fuzzy matching (no stopwords on "rate" — it's meaningful here)
  const stopwords = new Set(["the", "a", "an", "of", "for", "and", "or", "in", "on", "at", "to", "is", "are"]);
  const ffTokens = ff.split(" ").filter((w) => w.length > 2 && !stopwords.has(w));
  const tvSet = new Set(tv.split(" ").filter((w) => w.length > 2 && !stopwords.has(w)));

  const matchCount = ffTokens.filter((w) => tvSet.has(w)).length;
  // Require 2+ shared tokens, or 1 if the FF title only has 1 meaningful token
  return matchCount >= 2 || (ffTokens.length === 1 && matchCount === 1);
}

// Format TradingView numeric actual into a display string
function fmtActual(actual: number, unit?: string): string {
  const u = unit ?? "";
  const formatted = Number.isInteger(actual)
    ? String(actual)
    : parseFloat(actual.toPrecision(4)).toString();
  return `${formatted}${u}`;
}

// Parse Forex Factory date "MM-DD-YYYY" → "YYYY-MM-DD"
function parseFfDate(ffDate: string): string {
  const parts = ffDate.split("-");
  if (parts.length !== 3) return ffDate;
  const [m, d, y] = parts;
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

export async function POST(req: NextRequest) {
  let events: { title: string; date: string; actual: string; [key: string]: unknown }[];
  try {
    const body = await req.json();
    events = body.events ?? [];
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  if (!events.length) {
    return NextResponse.json({ events: [] });
  }

  // Build date range from the FF events
  const dateKeys = events.map((e) => parseFfDate(e.date)).sort();
  const from = new Date(`${dateKeys[0]}T00:00:00.000Z`);
  const to = new Date(`${dateKeys[dateKeys.length - 1]}T23:59:59.999Z`);

  const tvUrl = `${TV_URL}?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&countries=US`;

  let tvEvents: TvEvent[] = [];
  try {
    const res = await fetch(tvUrl, {
      headers: {
        Origin: "https://www.tradingview.com",
        Referer: "https://www.tradingview.com/",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
      },
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      tvEvents = Array.isArray(data?.result) ? data.result : [];
    }
  } catch {
    return NextResponse.json({ events, fetched: 0 });
  }

  // Include all importance levels (0=medium, 1=high) — Forex Factory "red folders" don't always
  // map to TradingView's high-importance tier. Filter to US events with a non-null actual.
  const tvWithActuals = tvEvents.filter(
    (e) => e.country === "US" && e.importance >= 0 && e.actual != null && e.actual !== ""
  );

  let filled = 0;
  const enriched = events.map((e) => {
    // Don't overwrite a manually-entered actual
    if (e.actual) return e;

    const ffDateKey = parseFfDate(e.date);

    const match = tvWithActuals.find((tv) => {
      const tvDateKey = tv.date.split("T")[0];
      // Allow same UTC day, or one day earlier (for events timestamped at midnight UTC)
      const prevDayKey = (() => {
        const d = new Date(`${ffDateKey}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() - 1);
        return d.toISOString().split("T")[0];
      })();
      const dateOk = tvDateKey === ffDateKey || tvDateKey === prevDayKey;
      return dateOk && titlesMatch(e.title, tv.title);
    });

    if (!match || match.actual == null) return e;

    filled++;
    return { ...e, actual: fmtActual(match.actual, match.unit) };
  });

  return NextResponse.json({ events: enriched, fetched: tvWithActuals.length, filled });
}
