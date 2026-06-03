import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

// ── Types ────────────────────────────────────────────────────────────────────

interface VolumeSample {
  ts: number;
  volumeBtc: number;
}

interface LiveVolumeResponse {
  currentHour: {
    utc: number;
    paris: number;
    volumeBtc: number;
    elapsedMinutes: number;
    projectedBtc: number;
    avgBtc: number;
    ratio: number;
  };
  currentSession: {
    name: string;
    parisLabel: string;
    elapsedHours: number;
    totalHours: number;
    volumeBtcSoFar: number;
    projectedSessionBtc: number;
    avgSessionBtc: number;
    ratio: number;
  };
  currentDay: {
    label: string;
    elapsedHours: number;
    volumeBtcSoFar: number;
    projectedDayBtc: number;
    avgDayBtc: number;
    ratio: number;
  };
  recentHours: {
    parisHour: number;
    volumeBtc: number;
    avgBtc: number;
    ratio: number;
    isCurrentHour: boolean;
  }[];
  perExchange: { exchange: string; volumeBtc: number; projectedBtc: number; avgBtc: number; ratio: number }[];
  perExchangeSession: { exchange: string; volumeBtc: number; avgBtc: number; ratio: number }[];
  perExchangeDay: { exchange: string; volumeBtc: number; avgBtc: number; ratio: number }[];
  exchanges: string[];
  lastUpdated: number;
  cacheDays: number;
  btcPrice: number;
}

// ── Session definitions (UTC) ────────────────────────────────────────────────

const SESSIONS: { name: string; hours: number[]; parisLabel: string }[] = [
  { name: "Asia",   hours: [0,1,2,3,4,5,6],           parisLabel: "02:00–08:00" },
  { name: "London", hours: [7,8,9,10,11],              parisLabel: "09:00–13:00" },
  { name: "NY",     hours: [12,13,14,15,16,17,18,19],  parisLabel: "14:00–21:00" },
  { name: "Late",   hours: [20,21,22,23],               parisLabel: "22:00–01:00" },
];

function getSession(utcHour: number) {
  return SESSIONS.find((s) => s.hours.includes(utcHour)) ?? SESSIONS[3];
}

// ── Range helpers ─────────────────────────────────────────────────────────────

const RANGE_HOURS: Record<string, number> = {
  "5y":   5 * 365 * 24,
  "2y":   2 * 365 * 24,
  "1y":   365 * 24,
  "180d": 180 * 24,
  "90d":  90 * 24,
  "30d":  30 * 24,
};

// ── File cache (shared with market-history) ───────────────────────────────────

const CACHE_DIR = path.join(process.cwd(), "data");
const CACHE_FILE = path.join(CACHE_DIR, "volume-cache.json");

type VolumeCache = Record<string, Record<string, number>>;

function readVolumeCache(): VolumeCache {
  try {
    if (!fs.existsSync(CACHE_FILE)) return {};
    return JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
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

// ── Exchange config & labels ──────────────────────────────────────────────────

const EXCHANGE_LABELS: Record<string, string> = {
  "binance-futures": "Binance Futures",
  "binance-spot":    "Binance Spot",
  "bybit":           "Bybit",
  "coinbase":        "Coinbase",
  "hyperliquid":     "Hyperliquid",
};

const EXCHANGE_CONFIG: Record<string, { batchSize: number; concurrency: number }> = {
  "binance-futures": { batchSize: 1500, concurrency: 5 },
  "binance-spot":    { batchSize: 1000, concurrency: 5 },
  "bybit":           { batchSize: 200,  concurrency: 8 },
  "coinbase":        { batchSize: 300,  concurrency: 5 },
  "hyperliquid":     { batchSize: 5000, concurrency: 3 },
};

// ── Batch historical fetcher ──────────────────────────────────────────────────

async function fetchBatch(exchange: string, startMs: number, endMs: number): Promise<VolumeSample[]> {
  try {
    switch (exchange) {
      case "binance-futures": {
        const url = `https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&startTime=${startMs}&endTime=${endMs}&limit=1500`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return [];
        const data = await res.json() as string[][];
        return data.map((k) => ({ ts: Number(k[0]), volumeBtc: parseFloat(k[5]) }));
      }
      case "binance-spot": {
        const url = `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1h&startTime=${startMs}&endTime=${endMs}&limit=1000`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return [];
        const data = await res.json() as string[][];
        return data.map((k) => ({ ts: Number(k[0]), volumeBtc: parseFloat(k[5]) }));
      }
      case "bybit": {
        const url = `https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=60&start=${startMs}&end=${endMs}&limit=200`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return [];
        const data = await res.json();
        const list: string[][] = data.result?.list ?? [];
        return list.map((k) => ({ ts: parseInt(k[0]), volumeBtc: parseFloat(k[5]) }));
      }
      case "coinbase": {
        const startIso = new Date(startMs).toISOString();
        const endIso = new Date(endMs).toISOString();
        const url = `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600&start=${startIso}&end=${endIso}`;
        const res = await fetch(url, { cache: "no-store", headers: { "User-Agent": "onepercent-journal" } });
        if (!res.ok) return [];
        const data = await res.json() as number[][];
        return data.map((k) => ({ ts: k[0] * 1000, volumeBtc: k[5] }));
      }
      case "hyperliquid": {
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
        const data = await res.json() as { t: number; v: string }[];
        return data.map((k) => ({ ts: k.t, volumeBtc: parseFloat(k.v) }));
      }
      default: return [];
    }
  } catch {
    return [];
  }
}

async function fetchHistoricalRange(exchange: string, startMs: number, endMs: number): Promise<VolumeSample[]> {
  const cfg = EXCHANGE_CONFIG[exchange];
  if (!cfg) return [];
  const batchMs = cfg.batchSize * 3600_000;
  const ranges: [number, number][] = [];
  for (let s = startMs; s < endMs; s += batchMs) {
    ranges.push([s, Math.min(s + batchMs, endMs)]);
  }
  const results: VolumeSample[] = [];
  for (let i = 0; i < ranges.length; i += cfg.concurrency) {
    const chunk = ranges.slice(i, i + cfg.concurrency);
    const batches = await Promise.all(chunk.map(([s, e]) => fetchBatch(exchange, s, e)));
    for (const b of batches) results.push(...b);
  }
  return results;
}

// ── Current-hour live fetcher ─────────────────────────────────────────────────

async function fetchCurrentHourVolume(exchange: string, hourStartMs: number): Promise<number> {
  const samples = await fetchBatch(exchange, hourStartMs, hourStartMs + 3600_000);
  return samples.reduce((s, v) => s + v.volumeBtc, 0);
}

async function fetchBtcPrice(): Promise<number> {
  try {
    const res = await fetch("https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT", { cache: "no-store" });
    if (!res.ok) return 0;
    const data = await res.json() as { price: string };
    return parseFloat(data.price);
  } catch {
    return 0;
  }
}

// ── Main handler ─────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const exchangesParam = searchParams.get("exchanges") || "binance-futures,binance-spot,bybit,coinbase,hyperliquid";
  const rangeParam = searchParams.get("range") || "1y";
  const selectedExchanges = exchangesParam.split(",").filter((e) => EXCHANGE_LABELS[e]);

  const rangeHours = RANGE_HOURS[rangeParam] ?? RANGE_HOURS["1y"];
  const nowMs = Date.now();
  const currentHourTs = Math.floor(nowMs / 3600_000) * 3600_000;
  const rangeStartMs = nowMs - rangeHours * 3600_000;
  const elapsedMinutes = Math.floor((nowMs - currentHourTs) / 60_000);

  const nowDate = new Date(nowMs);
  const utcHour = nowDate.getUTCHours();
  const utcDow = nowDate.getUTCDay();
  const PARIS_OFFSET = 2;
  const parisHour = (utcHour + PARIS_OFFSET) % 24;

  // 1. Fetch current hour live from all exchanges + BTC price in parallel
  const [btcPrice, ...currentHourVolumes] = await Promise.all([
    fetchBtcPrice(),
    ...selectedExchanges.map((ex) => fetchCurrentHourVolume(ex, currentHourTs)),
  ]);
  const currentHourBtc = currentHourVolumes.reduce((s, v) => s + v, 0);
  const activeExchanges = selectedExchanges.filter((_, i) => currentHourVolumes[i] > 0);

  // 2. Load cache and auto-fill missing historical data for each exchange
  const cache = readVolumeCache();
  let cacheUpdated = false;

  await Promise.all(selectedExchanges.map(async (ex) => {
    const cached = cache[ex] ?? {};
    const cachedTs = Object.keys(cached).map(Number).filter((t) => t >= rangeStartMs);

    // Determine if we have enough coverage: expect ~(rangeHours - 24) hours minimum
    const expectedHours = rangeHours - 24;
    if (cachedTs.length < expectedHours * 0.8) {
      // Find the last cached ts overall (not just in range) to do incremental fetch
      const allCachedTs = Object.keys(cached).map(Number);
      const lastCachedHour = allCachedTs.length > 0 ? Math.max(...allCachedTs) : 0;
      const fetchFrom = lastCachedHour > 0
        ? Math.max(rangeStartMs, lastCachedHour)
        : rangeStartMs;

      if (fetchFrom < currentHourTs) {
        console.log(`[VolumeTracker] Auto-fetching ${EXCHANGE_LABELS[ex]} from ${new Date(fetchFrom).toISOString()}`);
        const samples = await fetchHistoricalRange(ex, fetchFrom, currentHourTs);
        for (const s of samples) {
          const hourTs = Math.floor(s.ts / 3600_000) * 3600_000;
          if (hourTs < currentHourTs) cached[String(hourTs)] = s.volumeBtc;
        }
        cache[ex] = cached;
        cacheUpdated = true;
      }
    }
  }));

  if (cacheUpdated) writeVolumeCache(cache);

  // 3. Build aggregated hourly map restricted to requested range
  const hourlyAgg = new Map<number, number>();
  for (const ex of selectedExchanges) {
    const exCache = cache[ex] ?? {};
    for (const [tsStr, vol] of Object.entries(exCache)) {
      const ts = Number(tsStr);
      if (ts < rangeStartMs) continue;
      hourlyAgg.set(ts, (hourlyAgg.get(ts) ?? 0) + vol);
    }
  }

  const cacheDays = Math.round(hourlyAgg.size / 24);

  // Helper: historical avg for a given utcHour (+ optional dow) within range
  function historicalAvg(filterHour: number, filterDow?: number): number {
    const samples: number[] = [];
    for (const [ts, vol] of hourlyAgg.entries()) {
      if (ts >= currentHourTs - 3600_000) continue; // exclude current hour
      const d = new Date(ts);
      if (d.getUTCHours() !== filterHour) continue;
      if (filterDow !== undefined && d.getUTCDay() !== filterDow) continue;
      samples.push(vol);
    }
    return samples.length > 0 ? samples.reduce((s, v) => s + v, 0) / samples.length : 0;
  }

  // 4. Current hour avg & projection
  const currentHourAvg = historicalAvg(utcHour, utcDow);
  const projectedHourBtc = elapsedMinutes > 0 ? (currentHourBtc / elapsedMinutes) * 60 : currentHourBtc;

  // 5. Current session
  const session = getSession(utcHour);
  const sessionElapsedHours = session.hours.filter((h) => h < utcHour).length;
  const todayMidnight = new Date(nowMs);
  todayMidnight.setUTCHours(0, 0, 0, 0);
  let sessionVolumeSoFar = currentHourBtc;
  for (const completedH of session.hours.filter((h) => h < utcHour)) {
    const targetTs = todayMidnight.getTime() + completedH * 3600_000;
    sessionVolumeSoFar += hourlyAgg.get(targetTs) ?? 0;
  }
  const sessionAvgBtc = session.hours.reduce((s, h) => s + historicalAvg(h, utcDow), 0);
  const elapsedSessionHours = sessionElapsedHours + elapsedMinutes / 60;
  const projectedSessionBtc = elapsedSessionHours > 0
    ? (sessionVolumeSoFar / elapsedSessionHours) * session.hours.length
    : sessionVolumeSoFar;

  // 6. Current day
  let dayVolumeSoFar = currentHourBtc;
  for (let h = 0; h < utcHour; h++) {
    dayVolumeSoFar += hourlyAgg.get(todayMidnight.getTime() + h * 3600_000) ?? 0;
  }
  const elapsedDayHours = utcHour + elapsedMinutes / 60;
  const avgDayBtc = Array.from({ length: 24 }, (_, h) => historicalAvg(h, utcDow)).reduce((s, v) => s + v, 0);
  const projectedDayBtc = elapsedDayHours > 0 ? (dayVolumeSoFar / elapsedDayHours) * 24 : dayVolumeSoFar;

  // 7. Per-exchange breakdown for current hour
  const perExchange = selectedExchanges.map((ex, i) => {
    const exCache = cache[ex] ?? {};
    const exSamples: number[] = [];
    for (const [tsStr, vol] of Object.entries(exCache)) {
      const ts = Number(tsStr);
      if (ts < rangeStartMs || ts >= currentHourTs - 3600_000) continue;
      const d = new Date(ts);
      if (d.getUTCHours() === utcHour && d.getUTCDay() === utcDow) exSamples.push(vol);
    }
    const exAvg = exSamples.length > 0 ? exSamples.reduce((s, v) => s + v, 0) / exSamples.length : 0;
    const exVol = currentHourVolumes[i];
    const exProjected = elapsedMinutes > 0 ? (exVol / elapsedMinutes) * 60 : exVol;
    return {
      exchange: EXCHANGE_LABELS[ex] || ex,
      volumeBtc: exVol,
      projectedBtc: exProjected,
      avgBtc: exAvg,
      ratio: exAvg > 0 ? exProjected / exAvg : 0,
    };
  }).filter((e) => e.volumeBtc > 0 || e.avgBtc > 0);

  // 8. Per-exchange breakdown for current session
  const perExchangeSession = selectedExchanges.map((ex, i) => {
    const exCache = cache[ex] ?? {};
    // Historical avg for full session on this dow
    const exSessionAvg = session.hours.reduce((sum, h) => {
      const exSamples: number[] = [];
      for (const [tsStr, vol] of Object.entries(exCache)) {
        const ts = Number(tsStr);
        if (ts < rangeStartMs || ts >= currentHourTs - 3600_000) continue;
        const d = new Date(ts);
        if (d.getUTCHours() === h && d.getUTCDay() === utcDow) exSamples.push(vol);
      }
      return sum + (exSamples.length > 0 ? exSamples.reduce((s, v) => s + v, 0) / exSamples.length : 0);
    }, 0);
    // Current session volume for this exchange: completed hours from cache + current hour
    let exSessionVol = currentHourVolumes[i];
    for (const completedH of session.hours.filter((h) => h < utcHour)) {
      const targetTs = todayMidnight.getTime() + completedH * 3600_000;
      exSessionVol += (cache[ex] ?? {})[String(targetTs)] ?? 0;
    }
    const exProjected = elapsedSessionHours > 0
      ? (exSessionVol / (elapsedSessionHours + elapsedMinutes / 60)) * session.hours.length
      : exSessionVol;
    return {
      exchange: EXCHANGE_LABELS[ex] || ex,
      volumeBtc: exSessionVol,
      avgBtc: exSessionAvg,
      ratio: exSessionAvg > 0 ? exProjected / exSessionAvg : 0,
    };
  }).filter((e) => e.volumeBtc > 0 || e.avgBtc > 0);

  // 9. Per-exchange breakdown for current day
  const perExchangeDay = selectedExchanges.map((ex, i) => {
    const exCache = cache[ex] ?? {};
    // Historical avg for full day on this dow
    const exDayAvg = Array.from({ length: 24 }, (_, h) => {
      const exSamples: number[] = [];
      for (const [tsStr, vol] of Object.entries(exCache)) {
        const ts = Number(tsStr);
        if (ts < rangeStartMs || ts >= currentHourTs - 3600_000) continue;
        const d = new Date(ts);
        if (d.getUTCHours() === h && d.getUTCDay() === utcDow) exSamples.push(vol);
      }
      return exSamples.length > 0 ? exSamples.reduce((s, v) => s + v, 0) / exSamples.length : 0;
    }).reduce((s, v) => s + v, 0);
    // Current day volume for this exchange: completed hours from cache + current hour
    let exDayVol = currentHourVolumes[i];
    for (let h = 0; h < utcHour; h++) {
      exDayVol += (cache[ex] ?? {})[String(todayMidnight.getTime() + h * 3600_000)] ?? 0;
    }
    const exProjected = elapsedDayHours > 0 ? (exDayVol / elapsedDayHours) * 24 : exDayVol;
    return {
      exchange: EXCHANGE_LABELS[ex] || ex,
      volumeBtc: exDayVol,
      avgBtc: exDayAvg,
      ratio: exDayAvg > 0 ? exProjected / exDayAvg : 0,
    };
  }).filter((e) => e.volumeBtc > 0 || e.avgBtc > 0);

  // 10. Last 12 hours sparkline
  const recentHours = [];
  for (let i = 11; i >= 0; i--) {
    const hourTs = currentHourTs - i * 3600_000;
    const d = new Date(hourTs);
    const h = d.getUTCHours();
    const dow = d.getUTCDay();
    const paris = (h + PARIS_OFFSET) % 24;
    const isCurrentHour = i === 0;
    const vol = isCurrentHour ? projectedHourBtc : (hourlyAgg.get(hourTs) ?? 0);
    const avg = historicalAvg(h, dow);
    recentHours.push({ parisHour: paris, volumeBtc: vol, avgBtc: avg, ratio: avg > 0 ? vol / avg : 0, isCurrentHour });
  }

  const DAY_LABELS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

  const response: LiveVolumeResponse = {
    currentHour: {
      utc: utcHour, paris: parisHour, volumeBtc: currentHourBtc,
      elapsedMinutes, projectedBtc: projectedHourBtc,
      avgBtc: currentHourAvg,
      ratio: currentHourAvg > 0 ? projectedHourBtc / currentHourAvg : 0,
    },
    currentSession: {
      name: session.name, parisLabel: session.parisLabel,
      elapsedHours: sessionElapsedHours, totalHours: session.hours.length,
      volumeBtcSoFar: sessionVolumeSoFar, projectedSessionBtc,
      avgSessionBtc: sessionAvgBtc,
      ratio: sessionAvgBtc > 0 ? projectedSessionBtc / sessionAvgBtc : 0,
    },
    currentDay: {
      label: DAY_LABELS[utcDow], elapsedHours: Math.floor(elapsedDayHours),
      volumeBtcSoFar: dayVolumeSoFar, projectedDayBtc, avgDayBtc,
      ratio: avgDayBtc > 0 ? projectedDayBtc / avgDayBtc : 0,
    },
    recentHours,
    perExchange,
    perExchangeSession,
    perExchangeDay,
    exchanges: activeExchanges.map((e) => EXCHANGE_LABELS[e] || e),
    lastUpdated: nowMs,
    cacheDays,
    btcPrice,
  };

  return NextResponse.json(response);
}
