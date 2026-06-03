import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

// Bitstamp BTC/USD — free public API, data from 2013, no auth needed
// Timestamp in response = start of daily candle (00:00 UTC)
// Starting from 2013-01-01 to match CoinGlass and other reference sources
const BITSTAMP_START_SEC = 1356998400; // 2013-01-01 00:00 UTC

async function fetchBitstampBatchClean(
  startSec: number,
  endSec: number
): Promise<[number, number][]> {
  const url = `https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&start=${startSec}&end=${endSec}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Bitstamp error: ${res.status} — ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const candles: Array<{ timestamp: string; close: string }> = data.data?.ohlc ?? [];
  const result: [number, number][] = [];
  for (const c of candles) {
    const ts = parseInt(c.timestamp) * 1000; // seconds → ms
    const price = parseFloat(c.close);
    if (price > 0) result.push([ts, price]);
  }
  return result;
}

// Fetch daily close prices from Bitstamp with parallel batching (1000 candles/request)
async function fetchBitstampHistory(days: number): Promise<[number, number][]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec =
    days > 0
      ? Math.max(nowSec - days * 86400, BITSTAMP_START_SEC)
      : BITSTAMP_START_SEC;

  const totalDays = Math.ceil((nowSec - startSec) / 86400);
  const batchSize = 1000;
  const numBatches = Math.ceil(totalDays / batchSize);

  // Build date ranges for each batch, then fetch all in parallel
  const batchRanges: [number, number][] = [];
  for (let i = 0; i < numBatches; i++) {
    const bStart = startSec + i * batchSize * 86400;
    const bEnd = Math.min(bStart + batchSize * 86400, nowSec + 86400);
    batchRanges.push([bStart, bEnd]);
  }

  const batches = await Promise.all(
    batchRanges.map(([s, e]) => fetchBitstampBatchClean(s, e))
  );

  // Merge + deduplicate by timestamp
  const candleMap = new Map<number, number>();
  for (const batch of batches) {
    for (const [ts, price] of batch) {
      candleMap.set(ts, price);
    }
  }

  return Array.from(candleMap.entries()).sort((a, b) => a[0] - b[0]);
}

function computeDailyReturns(prices: [number, number][]) {
  const returns: {
    date: string;
    dayOfWeek: number;
    month: number;
    year: number;
    return: number;
  }[] = [];

  for (let i = 1; i < prices.length; i++) {
    const prev = prices[i - 1][1];
    const curr = prices[i][1];
    if (prev === 0) continue;
    const ret = (curr - prev) / prev;
    // Bitstamp: prices[i][0] = candle open time (Monday 00:00 UTC), prices[i][1] = Monday close.
    // Return (Sunday_close → Monday_close) belongs to Monday → attribute to prices[i][0].
    const d = new Date(prices[i][0]);
    returns.push({
      date: d.toISOString().slice(0, 10),
      dayOfWeek: d.getUTCDay(),
      month: d.getUTCMonth() + 1,
      year: d.getUTCFullYear(),
      return: ret,
    });
  }
  return returns;
}

function filterByRange(
  returns: ReturnType<typeof computeDailyReturns>,
  range: string,
  fromDate?: string,
  toDate?: string
) {
  if (range === "custom" && fromDate && toDate) {
    const from = new Date(fromDate);
    const to = new Date(toDate);
    return returns.filter((r) => {
      const d = new Date(r.date);
      return d >= from && d <= to;
    });
  }
  if (range === "all") return returns;

  const daysMap: Record<string, number> = {
    "30d": 30,
    "90d": 90,
    "180d": 180,
    "1y": 365,
    "2y": 365 * 2,
    "3y": 365 * 3,
    "5y": 365 * 5,
    "10y": 365 * 10,
  };
  if (daysMap[range]) {
    const cutoff = new Date(Date.now() - daysMap[range] * 24 * 60 * 60 * 1000);
    return returns.filter((r) => new Date(r.date) >= cutoff);
  }
  return returns;
}

function analyzeByDayOfWeek(returns: ReturnType<typeof computeDailyReturns>) {
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return [0, 1, 2, 3, 4, 5, 6].map((dow) => {
    const subset = returns.filter((r) => r.dayOfWeek === dow);
    if (subset.length === 0) return { day: labels[dow], avgReturn: 0, winRate: 0, count: 0, stdDev: 0 };
    const avg = subset.reduce((s, r) => s + r.return, 0) / subset.length;
    const wins = subset.filter((r) => r.return > 0).length;
    const variance = subset.reduce((s, r) => s + Math.pow(r.return - avg, 2), 0) / subset.length;
    return {
      day: labels[dow],
      avgReturn: avg * 100,
      winRate: (wins / subset.length) * 100,
      count: subset.length,
      stdDev: Math.sqrt(variance) * 100,
    };
  });
}

function analyzeByMonth(returns: ReturnType<typeof computeDailyReturns>) {
  const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // Compound daily returns within each (year, month) to get a true monthly return per instance.
  // Then average across all years for each calendar month.
  const instanceMap = new Map<string, { month: number; dailyReturns: number[] }>();
  for (const r of returns) {
    const key = `${r.year}-${String(r.month).padStart(2, "0")}`;
    if (!instanceMap.has(key)) instanceMap.set(key, { month: r.month, dailyReturns: [] });
    instanceMap.get(key)!.dailyReturns.push(r.return);
  }

  const byCalendarMonth: Record<number, number[]> = {};
  for (let m = 1; m <= 12; m++) byCalendarMonth[m] = [];

  for (const { month, dailyReturns } of instanceMap.values()) {
    const monthlyReturn = dailyReturns.reduce((acc, r) => acc * (1 + r), 1) - 1;
    byCalendarMonth[month].push(monthlyReturn);
  }

  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => {
    const monthReturns = byCalendarMonth[m];
    if (monthReturns.length === 0)
      return { month: labels[m - 1], avgReturn: 0, medianReturn: 0, winRate: 0, count: 0, stdDev: 0 };
    const avg = monthReturns.reduce((s, r) => s + r, 0) / monthReturns.length;
    const sorted = [...monthReturns].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    const wins = monthReturns.filter((r) => r > 0).length;
    const variance = monthReturns.reduce((s, r) => s + Math.pow(r - avg, 2), 0) / monthReturns.length;
    return {
      month: labels[m - 1],
      avgReturn: avg * 100,
      medianReturn: median * 100,
      winRate: (wins / monthReturns.length) * 100,
      count: monthReturns.length,
      stdDev: Math.sqrt(variance) * 100,
    };
  });
}

// Year × Month grid (CoinGlass-style): each cell = compounded monthly return for that year/month
function buildYearlyGrid(returns: ReturnType<typeof computeDailyReturns>) {
  const instanceMap = new Map<string, { year: number; month: number; dailyReturns: number[] }>();
  for (const r of returns) {
    const key = `${r.year}-${String(r.month).padStart(2, "0")}`;
    if (!instanceMap.has(key)) instanceMap.set(key, { year: r.year, month: r.month, dailyReturns: [] });
    instanceMap.get(key)!.dailyReturns.push(r.return);
  }

  const grid: { year: number; month: number; return: number }[] = [];
  for (const { year, month, dailyReturns } of instanceMap.values()) {
    const monthlyReturn = (dailyReturns.reduce((acc, r) => acc * (1 + r), 1) - 1) * 100;
    grid.push({ year, month, return: monthlyReturn });
  }
  return grid;
}

// Build multi-series seasonality: monthly average return per window
// Each series has 12 data points (one per calendar month) — uses full allReturns history
function buildSeasonality(allReturns: ReturnType<typeof computeDailyReturns>) {
  const now = Date.now();
  const MS_PER_YEAR = 365.25 * 86400 * 1000;
  const windows = [
    { label: "1Y",  years: 1,    cutoffMs: now - 1  * MS_PER_YEAR },
    { label: "3Y",  years: 3,    cutoffMs: now - 3  * MS_PER_YEAR },
    { label: "5Y",  years: 5,    cutoffMs: now - 5  * MS_PER_YEAR },
    { label: "7Y",  years: 7,    cutoffMs: now - 7  * MS_PER_YEAR },
    { label: "10Y", years: 10,   cutoffMs: now - 10 * MS_PER_YEAR },
    { label: "All", years: null, cutoffMs: 0 },
  ];
  const allYears = new Set(allReturns.map((r) => r.year));
  return windows.map(({ label, years, cutoffMs }) => {
    const filtered = cutoffMs > 0
      ? allReturns.filter((r) => new Date(r.date).getTime() >= cutoffMs)
      : allReturns;
    const monthlyData = analyzeByMonth(filtered);
    // Use the defined window duration, not the calendar-year count (which can be window+1 at year boundaries)
    const yearCount = years ?? allYears.size;
    return { label, yearCount, monthlyData };
  });
}

// Year × Quarter grid: each cell = compounded quarterly return
function buildQuarterlyGrid(returns: ReturnType<typeof computeDailyReturns>) {
  const instanceMap = new Map<string, { year: number; quarter: number; dailyReturns: number[] }>();
  for (const r of returns) {
    const quarter = Math.ceil(r.month / 3); // 1-4
    const key = `${r.year}-Q${quarter}`;
    if (!instanceMap.has(key)) instanceMap.set(key, { year: r.year, quarter, dailyReturns: [] });
    instanceMap.get(key)!.dailyReturns.push(r.return);
  }
  const grid: { year: number; quarter: number; return: number }[] = [];
  for (const { year, quarter, dailyReturns } of instanceMap.values()) {
    grid.push({ year, quarter, return: (dailyReturns.reduce((acc, r) => acc * (1 + r), 1) - 1) * 100 });
  }
  return grid;
}

// ── Hourly data (Bitstamp step=3600) ────────────────────────────────────────

interface HourlyCandle {
  ts: number;
  close: number;
  volume: number;
}

async function fetchBitstampHourlyBatch(startSec: number, endSec: number): Promise<HourlyCandle[]> {
  const url = `https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=3600&limit=1000&start=${startSec}&end=${endSec}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Bitstamp hourly error: ${res.status}`);
  const data = await res.json();
  const candles: Array<{ timestamp: string; close: string; volume: string }> = data.data?.ohlc ?? [];
  const result: HourlyCandle[] = [];
  for (const c of candles) {
    const ts = parseInt(c.timestamp) * 1000;
    const close = parseFloat(c.close);
    const volume = parseFloat(c.volume);
    if (close > 0) result.push({ ts, close, volume });
  }
  return result;
}

async function fetchBitstampHourly(hours: number): Promise<HourlyCandle[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = nowSec - hours * 3600;
  const batchSize = 1000;
  const numBatches = Math.ceil(hours / batchSize);

  const batchRanges: [number, number][] = [];
  for (let i = 0; i < numBatches; i++) {
    const bStart = startSec + i * batchSize * 3600;
    const bEnd = Math.min(bStart + batchSize * 3600, nowSec + 3600);
    batchRanges.push([bStart, bEnd]);
  }

  const batches = await Promise.all(batchRanges.map(([s, e]) => fetchBitstampHourlyBatch(s, e)));
  const candleMap = new Map<number, HourlyCandle>();
  for (const batch of batches) {
    for (const c of batch) candleMap.set(c.ts, c);
  }
  return Array.from(candleMap.values()).sort((a, b) => a.ts - b.ts);
}

function getSessionLabel(hour: number): string {
  if (hour >= 0 && hour <= 6) return "Asia";
  if (hour >= 7 && hour <= 11) return "London";
  if (hour >= 12 && hour <= 19) return "NY";
  return "Late";
}

function computeHourlyReturns(candles: HourlyCandle[]) {
  const returns: { hour: number; dayOfWeek: number; session: string; return: number }[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1].close;
    const curr = candles[i].close;
    if (prev === 0) continue;
    const d = new Date(candles[i].ts);
    const hour = d.getUTCHours();
    returns.push({
      hour,
      dayOfWeek: d.getUTCDay(),
      session: getSessionLabel(hour),
      return: (curr - prev) / prev,
    });
  }
  return returns;
}

function buildHourlyHeatmap(returns: ReturnType<typeof computeHourlyReturns>) {
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const result: { hour: number; day: string; avgReturn: number; count: number }[] = [];
  for (let h = 0; h < 24; h++) {
    for (let dow = 0; dow < 7; dow++) {
      const subset = returns.filter((r) => r.hour === h && r.dayOfWeek === dow);
      const avg = subset.length > 0 ? (subset.reduce((s, r) => s + r.return, 0) / subset.length) * 100 : 0;
      result.push({ hour: h, day: dayLabels[dow], avgReturn: avg, count: subset.length });
    }
  }
  // Hourly averages (all days)
  for (let h = 0; h < 24; h++) {
    const subset = returns.filter((r) => r.hour === h);
    const avg = subset.length > 0 ? (subset.reduce((s, r) => s + r.return, 0) / subset.length) * 100 : 0;
    result.push({ hour: h, day: "Avg", avgReturn: avg, count: subset.length });
  }
  return result;
}

// Session breakdown: compound hourly returns within each session per calendar day,
// then average those daily-session returns. This shows "how much price moves during
// the full Asia/London/NY/Late session on average" rather than a single-hour avg.
function buildSessionBreakdown(returns: ReturnType<typeof computeHourlyReturns>) {
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const sessions = ["Asia", "London", "NY", "Late"];

  // Group returns by date string for bucketing
  // Each return's "date" = the calendar day it belongs to
  // We approximate: returns already have dayOfWeek; for grouping by calendar day
  // we need the actual date. Let's re-derive it from the original candle timestamps.
  // Since we don't have it here, we'll sum (not compound) hourly returns per session-day
  // instance. For small returns, sum ≈ compound. Group by (session, dayOfWeek, weekIndex).
  // We use the count of hours per session to group into day instances.

  // Better approach: group into day instances by counting sequential hours
  // For each (session, dow), collect all returns sorted chronologically
  // Then chunk them into day instances (each instance = one occurrence of that session on that dow)

  const result: { session: string; day: string; avgReturn: number; count: number }[] = [];

  for (const session of sessions) {
    for (let dow = 0; dow < 7; dow++) {
      const subset = returns.filter((r) => r.session === session && r.dayOfWeek === dow);
      if (subset.length === 0) {
        result.push({ session, day: dayLabels[dow], avgReturn: 0, count: 0 });
        continue;
      }
      // Sum all hourly returns, then divide by number of day instances
      // Number of day instances ≈ total hours / hours per session
      const sessionHourCount = session === "Asia" ? 7 : session === "London" ? 5 : session === "NY" ? 8 : 4;
      const dayInstances = Math.round(subset.length / sessionHourCount) || 1;
      const totalReturn = subset.reduce((s, r) => s + r.return, 0) * 100;
      result.push({ session, day: dayLabels[dow], avgReturn: totalReturn / dayInstances, count: dayInstances });
    }
  }
  // Overall per-session averages
  for (const session of sessions) {
    const subset = returns.filter((r) => r.session === session);
    if (subset.length === 0) {
      result.push({ session, day: "Avg", avgReturn: 0, count: 0 });
      continue;
    }
    const sessionHourCount = session === "Asia" ? 7 : session === "London" ? 5 : session === "NY" ? 8 : 4;
    const dayInstances = Math.round(subset.length / sessionHourCount) || 1;
    const totalReturn = subset.reduce((s, r) => s + r.return, 0) * 100;
    result.push({ session, day: "Avg", avgReturn: totalReturn / dayInstances, count: dayInstances });
  }
  return result;
}

// ── Volume file cache ────────────────────────────────────────────────────────

const CACHE_DIR = path.join(process.cwd(), "data");
const CACHE_FILE = path.join(CACHE_DIR, "volume-cache.json");

interface VolumeCache {
  // exchange key → map of hourTs(ms) → volumeBtc
  [exchange: string]: Record<string, number>;
}

function readVolumeCache(): VolumeCache {
  try {
    if (!fs.existsSync(CACHE_FILE)) return {};
    const raw = fs.readFileSync(CACHE_FILE, "utf-8");
    return JSON.parse(raw) as VolumeCache;
  } catch {
    return {};
  }
}

function writeVolumeCache(cache: VolumeCache) {
  try {
    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache), "utf-8");
  } catch (e) {
    console.warn("[VolumeCache] Write failed:", e);
  }
}

// ── Multi-exchange volume aggregation (BTC volume) ──────────────────────────

interface VolumeSample {
  ts: number;       // hour timestamp in ms
  volumeBtc: number; // BTC volume for that hour
}

// Generic batch fetcher helper
async function fetchAllBatches(
  startMs: number,
  endMs: number,
  batchSizeHours: number,
  fetcher: (start: number, end: number) => Promise<VolumeSample[]>,
  maxConcurrent = 10
): Promise<VolumeSample[]> {
  const batchMs = batchSizeHours * 3600_000;
  const ranges: [number, number][] = [];
  for (let s = startMs; s < endMs; s += batchMs) {
    ranges.push([s, Math.min(s + batchMs, endMs)]);
  }
  const results: VolumeSample[] = [];
  for (let i = 0; i < ranges.length; i += maxConcurrent) {
    const chunk = ranges.slice(i, i + maxConcurrent);
    const batches = await Promise.all(chunk.map(([s, e]) => fetcher(s, e)));
    for (const batch of batches) results.push(...batch);
  }
  return results;
}

// All exchanges available for volume
const VOLUME_EXCHANGES: Record<string, {
  batchSize: number;
  concurrency: number;
  fetcher: (start: number, end: number) => Promise<VolumeSample[]>;
}> = {
  "binance-futures": {
    batchSize: 1500, concurrency: 5,
    fetcher: async (startMs, endMs) => {
      try {
        const url = `https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&startTime=${startMs}&endTime=${endMs}&limit=1500`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return [];
        const data = await res.json();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (data as any[][]).map((k) => ({ ts: k[0] as number, volumeBtc: parseFloat(k[5] as string) }));
      } catch { return []; }
    },
  },
  "binance-spot": {
    batchSize: 1000, concurrency: 5,
    fetcher: async (startMs, endMs) => {
      try {
        const url = `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1h&startTime=${startMs}&endTime=${endMs}&limit=1000`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return [];
        const data = await res.json();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (data as any[][]).map((k) => ({ ts: k[0] as number, volumeBtc: parseFloat(k[5] as string) }));
      } catch { return []; }
    },
  },
  "bybit": {
    batchSize: 200, concurrency: 8,
    fetcher: async (startMs, endMs) => {
      try {
        const url = `https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=60&start=${startMs}&end=${endMs}&limit=200`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return [];
        const data = await res.json();
        const list: Array<[string, string, string, string, string, string, string]> = data.result?.list ?? [];
        // [startTime, open, high, low, close, volume(BTC), turnover(USD)]
        return list.map((k) => ({ ts: parseInt(k[0]), volumeBtc: parseFloat(k[5]) }));
      } catch { return []; }
    },
  },
  "coinbase": {
    batchSize: 300, concurrency: 5,
    fetcher: async (startMs, endMs) => {
      try {
        const startIso = new Date(startMs).toISOString();
        const endIso = new Date(endMs).toISOString();
        const url = `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600&start=${startIso}&end=${endIso}`;
        const res = await fetch(url, { cache: "no-store", headers: { "User-Agent": "onepercent-journal" } });
        if (!res.ok) return [];
        const data = await res.json();
        // [[time(s), low, high, open, close, volume(BTC)], ...]
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (data as any[][]).map((k) => ({
          ts: (k[0] as number) * 1000,
          volumeBtc: k[5] as number,
        }));
      } catch { return []; }
    },
  },
  "hyperliquid": {
    batchSize: 5000, concurrency: 3,
    fetcher: async (startMs, endMs) => {
      try {
        const res = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "candleSnapshot",
            req: { coin: "BTC", interval: "1h", startTime: startMs, endTime: endMs },
          }),
        });
        if (!res.ok) return [];
        const data = await res.json();
        // [{t: open_time_ms, v: volume_BTC (string), ...}, ...]
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (data as any[]).map((k) => ({ ts: k.t as number, volumeBtc: parseFloat(k.v as string) }));
      } catch { return []; }
    },
  },
};

const EXCHANGE_LABELS: Record<string, string> = {
  "binance-futures": "Binance Futures",
  "binance-spot": "Binance Spot",
  "bybit": "Bybit",
  "coinbase": "Coinbase",
  "hyperliquid": "Hyperliquid",
};

// Aggregate volume from selected exchanges — returns BTC volume, with file cache
async function fetchAggregatedVolume(
  hours: number,
  selectedExchanges: string[]
): Promise<{ volumes: VolumeEntry[]; exchanges: string[]; totalDays: number }> {
  const nowMs = Date.now();
  const currentHourTs = Math.floor(nowMs / 3600_000) * 3600_000;
  const startMs = nowMs - hours * 3600_000;

  const cache = readVolumeCache();
  let cacheUpdated = false;

  const fetches = selectedExchanges
    .filter((ex) => VOLUME_EXCHANGES[ex])
    .map(async (ex) => {
      const cfg = VOLUME_EXCHANGES[ex];
      const cached = cache[ex] ?? {};

      // Find the latest cached timestamp for this exchange
      const cachedTs = Object.keys(cached).map(Number);
      const lastCachedHour = cachedTs.length > 0 ? Math.max(...cachedTs) : 0;

      // Only fetch data we don't have yet (from last cached hour onward)
      // Always re-fetch the current hour since it's still forming
      const fetchFrom = lastCachedHour > 0
        ? Math.max(startMs, lastCachedHour) // resume from last known point
        : startMs;

      let newSamples: VolumeSample[] = [];
      if (fetchFrom < currentHourTs) {
        newSamples = await fetchAllBatches(fetchFrom, nowMs, cfg.batchSize, cfg.fetcher, cfg.concurrency);
        // Store completed hours only (exclude current forming hour)
        for (const s of newSamples) {
          const hourTs = Math.floor(s.ts / 3600_000) * 3600_000;
          if (hourTs < currentHourTs) {
            cached[String(hourTs)] = s.volumeBtc;
          }
        }
        cache[ex] = cached;
        cacheUpdated = true;
      }

      // Build full sample list from cache (within requested range) + current hour from newSamples
      const samples: VolumeSample[] = [];
      for (const [tsStr, vol] of Object.entries(cached)) {
        const ts = Number(tsStr);
        if (ts >= startMs) samples.push({ ts, volumeBtc: vol });
      }
      // Add current forming hour from fresh fetch
      for (const s of newSamples) {
        const hourTs = Math.floor(s.ts / 3600_000) * 3600_000;
        if (hourTs === currentHourTs) samples.push({ ts: hourTs, volumeBtc: s.volumeBtc });
      }

      const fromCache = cachedTs.filter((t) => t >= startMs).length;
      const fetched = newSamples.length;
      console.log(`[Volume] ${EXCHANGE_LABELS[ex]}: ${fromCache} from cache, ${fetched} fetched`);

      return { ex, samples };
    });

  const results = await Promise.all(fetches);

  if (cacheUpdated) writeVolumeCache(cache);

  const exchanges: string[] = [];
  const aggregated = new Map<number, number>();

  for (const { ex, samples } of results) {
    if (samples.length > 0) exchanges.push(EXCHANGE_LABELS[ex] || ex);
    for (const s of samples) {
      const hourTs = Math.floor(s.ts / 3600_000) * 3600_000;
      aggregated.set(hourTs, (aggregated.get(hourTs) || 0) + s.volumeBtc);
    }
  }

  const volumes: VolumeEntry[] = [];
  for (const [ts, vol] of aggregated.entries()) {
    const d = new Date(ts);
    const hour = d.getUTCHours();
    volumes.push({ hour, dayOfWeek: d.getUTCDay(), session: getSessionLabel(hour), volume: vol });
  }

  return { volumes, exchanges, totalDays: Math.round(hours / 24) };
}

type VolumeEntry = { hour: number; dayOfWeek: number; session: string; volume: number };

function buildVolumeHeatmap(volumes: VolumeEntry[]) {
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const result: { hour: number; day: string; avgVolume: number; count: number }[] = [];
  for (let h = 0; h < 24; h++) {
    for (let dow = 0; dow < 7; dow++) {
      const subset = volumes.filter((v) => v.hour === h && v.dayOfWeek === dow);
      const avg = subset.length > 0 ? subset.reduce((s, v) => s + v.volume, 0) / subset.length : 0;
      result.push({ hour: h, day: dayLabels[dow], avgVolume: avg, count: subset.length });
    }
  }
  for (let h = 0; h < 24; h++) {
    const subset = volumes.filter((v) => v.hour === h);
    const avg = subset.length > 0 ? subset.reduce((s, v) => s + v.volume, 0) / subset.length : 0;
    result.push({ hour: h, day: "Avg", avgVolume: avg, count: subset.length });
  }
  for (let dow = 0; dow < 7; dow++) {
    const subset = volumes.filter((v) => v.dayOfWeek === dow);
    const avg = subset.length > 0 ? subset.reduce((s, v) => s + v.volume, 0) / subset.length : 0;
    result.push({ hour: -1, day: dayLabels[dow], avgVolume: avg, count: subset.length });
  }
  const overallAvg = volumes.length > 0 ? volumes.reduce((s, v) => s + v.volume, 0) / volumes.length : 0;
  result.push({ hour: -1, day: "Avg", avgVolume: overallAvg, count: volumes.length });
  return result;
}

function buildSessionVolumeSummary(volumes: VolumeEntry[]) {
  const sessions = ["Asia", "London", "NY", "Late"];
  const sessionHours: Record<string, number[]> = {
    Asia: [0, 1, 2, 3, 4, 5, 6],
    London: [7, 8, 9, 10, 11],
    NY: [12, 13, 14, 15, 16, 17, 18, 19],
    Late: [20, 21, 22, 23],
  };
  const dailyAvg = volumes.length > 0 ? volumes.reduce((s, v) => s + v.volume, 0) / volumes.length : 1;

  return sessions.map((session) => {
    const subset = volumes.filter((v) => v.session === session);
    const avgPerHour = subset.length > 0 ? subset.reduce((s, v) => s + v.volume, 0) / subset.length : 0;

    const hours = sessionHours[session];
    let peakHour = hours[0];
    let peakAvg = 0;
    for (const h of hours) {
      const hSubset = volumes.filter((v) => v.hour === h);
      const hAvg = hSubset.length > 0 ? hSubset.reduce((s, v) => s + v.volume, 0) / hSubset.length : 0;
      if (hAvg > peakAvg) { peakAvg = hAvg; peakHour = h; }
    }

    return {
      session,
      avgPerHour: Math.round(avgPerHour * 100) / 100,
      peakHour,
      peakVolume: Math.round(peakAvg * 100) / 100,
      pctOfDailyAvg: dailyAvg > 0 ? Math.round((avgPerHour / dailyAvg) * 100) : 0,
      hourCount: hours.length,
    };
  });
}

function buildHeatmap(returns: ReturnType<typeof computeDailyReturns>) {
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const heatmap: { day: string; month: string; avgReturn: number; count: number }[] = [];
  for (let dow = 0; dow < 7; dow++) {
    for (let m = 1; m <= 12; m++) {
      const subset = returns.filter((r) => r.dayOfWeek === dow && r.month === m);
      const avg =
        subset.length > 0
          ? (subset.reduce((s, r) => s + r.return, 0) / subset.length) * 100
          : 0;
      heatmap.push({ day: dayLabels[dow], month: monthLabels[m - 1], avgReturn: avg, count: subset.length });
    }
  }
  return heatmap;
}

function generateWeekdayInsights(weekdayData: ReturnType<typeof analyzeByDayOfWeek>) {
  const insights: string[] = [];
  const withData = weekdayData.filter((d) => d.count >= 4);
  if (withData.length === 0) return insights;

  const best = withData.reduce((a, b) => (a.avgReturn > b.avgReturn ? a : b));
  const worst = withData.reduce((a, b) => (a.avgReturn < b.avgReturn ? a : b));
  const mostConsistent = withData.reduce((a, b) => (a.stdDev < b.stdDev ? a : b));

  if (best.avgReturn > 0.1)
    insights.push(`${best.day} is the strongest day (+${best.avgReturn.toFixed(2)}% avg, ${best.winRate.toFixed(0)}% win rate)`);
  if (worst.avgReturn < -0.1)
    insights.push(`${worst.day} is the weakest day (${worst.avgReturn.toFixed(2)}% avg, ${worst.winRate.toFixed(0)}% win rate)`);
  if (mostConsistent.stdDev < best.stdDev && mostConsistent.count >= 10)
    insights.push(`${mostConsistent.day} shows the most consistent returns (std dev: ${mostConsistent.stdDev.toFixed(2)}%)`);

  const negativeDays = withData.filter((d) => d.avgReturn < 0);
  if (negativeDays.length > 0)
    insights.push(`Historically negative days: ${negativeDays.map((d) => d.day).join(", ")} — consider reducing exposure`);

  return insights;
}

function generateMonthlyInsights(monthlyData: ReturnType<typeof analyzeByMonth>) {
  const insights: string[] = [];
  const withData = monthlyData.filter((m) => m.count >= 3);
  if (withData.length === 0) return insights;

  const sorted = [...withData].sort((a, b) => b.avgReturn - a.avgReturn);
  const top3 = sorted.slice(0, 3);
  const bottom3 = sorted.slice(-3).reverse();
  const mostConsistent = [...withData].sort((a, b) => a.stdDev - b.stdDev)[0];
  const leastConsistent = [...withData].sort((a, b) => b.stdDev - a.stdDev)[0];

  insights.push(`Strongest months: ${top3.map(m => `${m.month} (+${m.avgReturn.toFixed(1)}%, ${m.winRate.toFixed(0)}% win rate)`).join(" · ")}`);
  insights.push(`Weakest months: ${bottom3.map(m => `${m.month} (${m.avgReturn.toFixed(1)}%, ${m.winRate.toFixed(0)}% win rate)`).join(" · ")}`);

  const negativeMonths = withData.filter((m) => m.avgReturn < 0);
  if (negativeMonths.length > 0)
    insights.push(`Historically bearish months: ${negativeMonths.map(m => m.month).join(", ")}`);

  if (mostConsistent.count >= 5)
    insights.push(`${mostConsistent.month} is the most consistent month (std dev: ${mostConsistent.stdDev.toFixed(1)}%)`);
  if (leastConsistent.count >= 5)
    insights.push(`${leastConsistent.month} is the most volatile month (std dev: ${leastConsistent.stdDev.toFixed(1)}%)`);

  return insights;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const asset = (searchParams.get("asset") || "BTC").toUpperCase();
  const range = searchParams.get("range") || "1y";
  const mode = searchParams.get("mode") || "daily"; // "daily" | "hourly"
  const fromDate = searchParams.get("from") || undefined;
  const toDate = searchParams.get("to") || undefined;

  if (asset !== "BTC") {
    return NextResponse.json({ error: "Only BTC supported currently" }, { status: 400 });
  }

  // ── Hourly mode: separate fetch + response ─────────────────────────────
  if (mode === "hourly") {
    const hoursMap: Record<string, number> = {
      "30d": 30 * 24, "90d": 90 * 24, "180d": 180 * 24,
      "1y": 365 * 24, "2y": 2 * 365 * 24, "3y": 3 * 365 * 24, "5y": 5 * 365 * 24,
    };
    // Cap hourly to 3 years max (26k candles) for perf
    const hours = hoursMap[range] ?? 365 * 24;
    try {
      const candles = await fetchBitstampHourly(hours);
      const returns = computeHourlyReturns(candles);
      const hourlyHeatmap = buildHourlyHeatmap(returns);
      const sessionBreakdown = buildSessionBreakdown(returns);
      return NextResponse.json({ asset, range, mode, totalHours: returns.length, hourlyHeatmap, sessionBreakdown });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("Failed to fetch hourly data:", msg);
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }

  // ── Volume mode: aggregated multi-exchange volume ───────────────────────
  if (mode === "volume") {
    const hoursMap: Record<string, number> = {
      "30d": 30 * 24, "90d": 90 * 24, "180d": 180 * 24,
      "1y": 365 * 24, "2y": 2 * 365 * 24, "3y": 3 * 365 * 24, "5y": 5 * 365 * 24,
    };
    const hours = hoursMap[range] ?? 2 * 365 * 24;
    const exchangesParam = searchParams.get("exchanges") || "binance-futures,binance-spot,bybit,coinbase";
    const selectedExchanges = exchangesParam.split(",").filter(Boolean);
    try {
      const { volumes, exchanges, totalDays } = await fetchAggregatedVolume(hours, selectedExchanges);
      const volumeHeatmap = buildVolumeHeatmap(volumes);
      const sessionVolumeSummary = buildSessionVolumeSummary(volumes);
      return NextResponse.json({
        asset, range, mode,
        totalDays,
        exchanges,
        availableExchanges: Object.keys(VOLUME_EXCHANGES),
        volumeHeatmap,
        sessionVolumeSummary,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("Failed to fetch volume data:", msg);
      return NextResponse.json({ error: msg }, { status: 500 });
    }
  }

  // ── Daily mode (default) ────────────────────────────────────────────────
  try {
    // Always fetch full history so seasonality can show 3Y/5Y/10Y/All curves
    const prices = await fetchBitstampHistory(0);
    const allReturns = computeDailyReturns(prices);
    const filtered = filterByRange(allReturns, range, fromDate, toDate);

    const weekdayData = analyzeByDayOfWeek(filtered);
    const monthlyData = analyzeByMonth(filtered);
    const yearlyGrid = buildYearlyGrid(filtered);
    const quarterlyGrid = buildQuarterlyGrid(filtered);
    const seasonality = buildSeasonality(allReturns);
    const heatmap = buildHeatmap(filtered);
    const weekdayInsights = generateWeekdayInsights(weekdayData);
    const monthlyInsights = generateMonthlyInsights(monthlyData);

    return NextResponse.json({
      asset,
      range,
      totalDays: filtered.length,
      weekdayData,
      monthlyData,
      yearlyGrid,
      quarterlyGrid,
      seasonality,
      heatmap,
      weekdayInsights,
      monthlyInsights,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Failed to fetch market history:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
