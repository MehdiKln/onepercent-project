// scripts/seed-macro.mjs
// Run: node scripts/seed-macro.mjs
// Fetches real BTC (Binance) + SPX (Yahoo Finance) data for each macro event

import { readFileSync } from "fs";
import { PrismaClient } from "@prisma/client";

// Load .env
try {
  const env = readFileSync(".env", "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^([^#=][^=]*)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
} catch {}

const prisma = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIN = 60_000;
const H = 3600_000;

// ── Binance ──────────────────────────────────────────────────────────────────

async function fetchBinance(startMs, endMs, interval = "5m") {
  const url = `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${interval}&startTime=${startMs}&endTime=${endMs}&limit=1000`;
  try {
    const r = await fetch(url);
    if (!r.ok) return [];
    return r.json();
  } catch {
    return [];
  }
}

// Returns close price of kline nearest to targetMs
function klinesAt(klines, targetMs) {
  if (!klines.length) return null;
  let best = null, bestDiff = Infinity;
  for (const k of klines) {
    const diff = Math.abs(k[0] - targetMs);
    if (diff < bestDiff) { bestDiff = diff; best = k; }
  }
  return best ? parseFloat(best[4]) : null;
}

async function getBTCMetrics(t0Ms) {
  const dayStart = new Date(t0Ms);
  dayStart.setUTCHours(0, 0, 0, 0);

  // Pre-move: midnight UTC → T0
  const preKlines = await fetchBinance(dayStart.getTime(), t0Ms + 5 * MIN);
  await sleep(300);

  // Reactions: T0 → T0 + 49h
  const reactKlines = await fetchBinance(t0Ms - 5 * MIN, t0Ms + 49 * H);
  await sleep(300);

  const allKlines = [...preKlines, ...reactKlines];
  const openPrice = preKlines.length ? parseFloat(preKlines[0][1]) : null; // open of first candle of day
  const t0Price = klinesAt(allKlines, t0Ms);

  const pct = (from, to) => (from && to ? ((to - from) / from) * 100 : null);

  return {
    btcPreMove: pct(openPrice, t0Price),
    btcT5m: pct(t0Price, klinesAt(reactKlines, t0Ms + 5 * MIN)),
    btcT15m: pct(t0Price, klinesAt(reactKlines, t0Ms + 15 * MIN)),
    btcT30m: pct(t0Price, klinesAt(reactKlines, t0Ms + 30 * MIN)),
    btcT1h: pct(t0Price, klinesAt(reactKlines, t0Ms + 1 * H)),
    btcT4h: pct(t0Price, klinesAt(reactKlines, t0Ms + 4 * H)),
    btcT24h: pct(t0Price, klinesAt(reactKlines, t0Ms + 24 * H)),
    btcT48h: pct(t0Price, klinesAt(reactKlines, t0Ms + 48 * H)),
  };
}

// ── Yahoo Finance (SPX) ───────────────────────────────────────────────────────

async function fetchYahoo(period1Sec, period2Sec, interval = "60m") {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?period1=${period1Sec}&period2=${period2Sec}&interval=${interval}&events=history`;
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    });
    if (!r.ok) return null;
    const json = await r.json();
    const res = json?.chart?.result?.[0];
    if (!res) return null;
    const ts = res.timestamp;
    const cl = res.indicators?.quote?.[0]?.close;
    if (!ts || !cl) return null;
    return ts
      .map((t, i) => ({ ms: t * 1000, close: cl[i] }))
      .filter((x) => x.close != null);
  } catch {
    return null;
  }
}

function spxAt(data, targetMs, toleranceMs = 45 * MIN) {
  if (!data?.length) return null;
  let best = null, bestDiff = Infinity;
  for (const d of data) {
    const diff = Math.abs(d.ms - targetMs);
    if (diff < bestDiff && diff < toleranceMs) { bestDiff = diff; best = d; }
  }
  return best?.close ?? null;
}

async function getSPXMetrics(t0Ms) {
  const dayStart = new Date(t0Ms);
  dayStart.setUTCHours(0, 0, 0, 0);

  const p1 = Math.floor(dayStart.getTime() / 1000);
  const p2 = Math.floor((t0Ms + 50 * H) / 1000);

  const data = await fetchYahoo(p1, p2, "60m");
  await sleep(400);

  if (!data) {
    // Fallback: daily data for 24h/48h only
    const dData = await fetchYahoo(p1, p2, "1d");
    await sleep(400);
    if (!dData) return {};
    const t0Price = spxAt(dData, t0Ms, 12 * H);
    const pct = (from, to) => (from && to ? ((to - from) / from) * 100 : null);
    return {
      spxPreMove: null,
      spxT24h: pct(t0Price, spxAt(dData, t0Ms + 24 * H, 12 * H)),
      spxT48h: pct(t0Price, spxAt(dData, t0Ms + 48 * H, 12 * H)),
    };
  }

  // SPX opens at 14:30 UTC (9:30 AM ET) or 13:30 UTC in winter — use first data point after midnight
  const openData = data.find((d) => d.ms >= dayStart.getTime());
  const openPrice = openData?.close ?? null;
  const t0Price = spxAt(data, t0Ms);
  const pct = (from, to) => (from && to ? ((to - from) / from) * 100 : null);

  return {
    spxPreMove: pct(openPrice, t0Price),
    spxT5m: null, // 1h resolution — can't compute 5m
    spxT15m: null,
    spxT30m: null,
    spxT1h: pct(t0Price, spxAt(data, t0Ms + 1 * H)),
    spxT4h: pct(t0Price, spxAt(data, t0Ms + 4 * H)),
    spxT24h: pct(t0Price, spxAt(data, t0Ms + 24 * H)),
    spxT48h: pct(t0Price, spxAt(data, t0Ms + 48 * H)),
  };
}

// ── Surprise computation ──────────────────────────────────────────────────────

function computeSurprise(actual, forecast) {
  if (actual == null || forecast == null) return { surprise: null, surpriseMag: null };
  const surpriseMag = forecast !== 0 ? ((actual - forecast) / Math.abs(forecast)) * 100 : null;
  const surprise = actual > forecast ? "hot" : actual < forecast ? "cold" : "inline";
  return { surprise, surpriseMag };
}

// ── Event definitions ─────────────────────────────────────────────────────────
// Release times are in UTC. DST: US EDT (UTC-4) = summer, EST (UTC-5) = winter.
// 8:30 AM ET = 12:30 UTC (summer/EDT) | 13:30 UTC (winter/EST)
// 2:00 PM ET = 18:00 UTC (summer/EDT) | 19:00 UTC (winter/EST)
// 10:00 AM ET = 14:00 UTC (summer) | 15:00 UTC (winter)

const EVENTS = [
  // ── CPI (YoY %) ────────────────────────────────────────────────────────────
  { date: "2021-03-10T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 1.7, forecast: 1.7, previous: 1.4, unit: "%" },
  { date: "2021-04-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.6, forecast: 2.5, previous: 1.7, unit: "%" },
  { date: "2021-05-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 4.2, forecast: 3.6, previous: 2.6, unit: "%" },
  { date: "2021-06-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 5.0, forecast: 4.7, previous: 4.2, unit: "%" },
  { date: "2021-07-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 5.4, forecast: 4.9, previous: 5.0, unit: "%" },
  { date: "2021-08-11T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 5.4, forecast: 5.3, previous: 5.4, unit: "%" },
  { date: "2021-09-14T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 5.3, forecast: 5.3, previous: 5.4, unit: "%" },
  { date: "2021-10-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 5.4, forecast: 5.3, previous: 5.3, unit: "%" },
  { date: "2021-11-10T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 6.2, forecast: 5.8, previous: 5.4, unit: "%" },
  { date: "2021-12-10T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 6.8, forecast: 6.7, previous: 6.2, unit: "%" },
  { date: "2022-01-12T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 7.0, forecast: 7.0, previous: 6.8, unit: "%" },
  { date: "2022-02-10T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 7.5, forecast: 7.3, previous: 7.0, unit: "%" },
  { date: "2022-03-10T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 7.9, forecast: 7.9, previous: 7.5, unit: "%" },
  { date: "2022-04-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 8.5, forecast: 8.4, previous: 7.9, unit: "%" },
  { date: "2022-05-11T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 8.3, forecast: 8.1, previous: 8.5, unit: "%" },
  { date: "2022-06-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 8.6, forecast: 8.3, previous: 8.3, unit: "%" },
  { date: "2022-07-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 9.1, forecast: 8.8, previous: 8.6, unit: "%" },
  { date: "2022-08-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 8.5, forecast: 8.7, previous: 9.1, unit: "%" },
  { date: "2022-09-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 8.3, forecast: 8.1, previous: 8.5, unit: "%" },
  { date: "2022-10-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 8.2, forecast: 8.1, previous: 8.3, unit: "%" },
  { date: "2022-11-10T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 7.7, forecast: 8.0, previous: 8.2, unit: "%" },
  { date: "2022-12-13T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 7.1, forecast: 7.3, previous: 7.7, unit: "%" },
  { date: "2023-01-12T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 6.5, forecast: 6.5, previous: 7.1, unit: "%" },
  { date: "2023-02-14T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 6.4, forecast: 6.2, previous: 6.5, unit: "%" },
  { date: "2023-03-14T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 6.0, forecast: 6.0, previous: 6.4, unit: "%" },
  { date: "2023-04-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 5.0, forecast: 5.2, previous: 6.0, unit: "%" },
  { date: "2023-05-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 4.9, forecast: 5.0, previous: 5.0, unit: "%" },
  { date: "2023-06-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 4.0, forecast: 4.1, previous: 4.9, unit: "%" },
  { date: "2023-07-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.0, forecast: 3.1, previous: 4.0, unit: "%" },
  { date: "2023-08-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.2, forecast: 3.3, previous: 3.0, unit: "%" },
  { date: "2023-09-13T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.7, forecast: 3.6, previous: 3.2, unit: "%" },
  { date: "2023-10-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.7, forecast: 3.6, previous: 3.7, unit: "%" },
  { date: "2023-11-14T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.2, forecast: 3.3, previous: 3.7, unit: "%" },
  { date: "2023-12-12T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.1, forecast: 3.1, previous: 3.2, unit: "%" },
  { date: "2024-01-11T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.4, forecast: 3.2, previous: 3.1, unit: "%" },
  { date: "2024-02-13T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.1, forecast: 2.9, previous: 3.4, unit: "%" },
  { date: "2024-03-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.2, forecast: 3.1, previous: 3.1, unit: "%" },
  { date: "2024-04-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.5, forecast: 3.4, previous: 3.2, unit: "%" },
  { date: "2024-05-15T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.4, forecast: 3.4, previous: 3.5, unit: "%" },
  { date: "2024-06-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.3, forecast: 3.4, previous: 3.4, unit: "%" },
  { date: "2024-07-11T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.0, forecast: 3.1, previous: 3.3, unit: "%" },
  { date: "2024-08-14T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.9, forecast: 3.0, previous: 3.0, unit: "%" },
  { date: "2024-09-11T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.5, forecast: 2.6, previous: 2.9, unit: "%" },
  { date: "2024-10-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.4, forecast: 2.3, previous: 2.5, unit: "%" },
  { date: "2024-11-13T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.6, forecast: 2.6, previous: 2.4, unit: "%" },
  { date: "2024-12-11T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.7, forecast: 2.7, previous: 2.6, unit: "%" },
  { date: "2025-01-15T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.9, forecast: 2.9, previous: 2.7, unit: "%" },
  { date: "2025-02-12T13:30:00Z", eventName: "CPI", category: "Inflation", actual: 3.0, forecast: 2.9, previous: 2.9, unit: "%" },
  { date: "2025-03-12T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.8, forecast: 2.9, previous: 3.0, unit: "%" },
  { date: "2025-04-10T12:30:00Z", eventName: "CPI", category: "Inflation", actual: 2.4, forecast: 2.6, previous: 2.8, unit: "%" },

  // ── NFP (K jobs) ────────────────────────────────────────────────────────────
  { date: "2021-01-08T13:30:00Z", eventName: "NFP", category: "Labor", actual: -140, forecast: 71, previous: 245, unit: "K" },
  { date: "2021-02-05T13:30:00Z", eventName: "NFP", category: "Labor", actual: 49, forecast: 50, previous: -227, unit: "K" },
  { date: "2021-03-05T13:30:00Z", eventName: "NFP", category: "Labor", actual: 379, forecast: 182, previous: 166, unit: "K" },
  { date: "2021-04-02T12:30:00Z", eventName: "NFP", category: "Labor", actual: 916, forecast: 647, previous: 468, unit: "K" },
  { date: "2021-05-07T12:30:00Z", eventName: "NFP", category: "Labor", actual: 266, forecast: 978, previous: 770, unit: "K" },
  { date: "2021-06-04T12:30:00Z", eventName: "NFP", category: "Labor", actual: 559, forecast: 675, previous: 278, unit: "K" },
  { date: "2021-07-02T12:30:00Z", eventName: "NFP", category: "Labor", actual: 850, forecast: 720, previous: 583, unit: "K" },
  { date: "2021-08-06T12:30:00Z", eventName: "NFP", category: "Labor", actual: 943, forecast: 858, previous: 938, unit: "K" },
  { date: "2021-09-03T12:30:00Z", eventName: "NFP", category: "Labor", actual: 235, forecast: 733, previous: 1053, unit: "K" },
  { date: "2021-10-08T12:30:00Z", eventName: "NFP", category: "Labor", actual: 194, forecast: 500, previous: 366, unit: "K" },
  { date: "2021-11-05T13:30:00Z", eventName: "NFP", category: "Labor", actual: 531, forecast: 450, previous: 312, unit: "K" },
  { date: "2021-12-03T13:30:00Z", eventName: "NFP", category: "Labor", actual: 210, forecast: 550, previous: 546, unit: "K" },
  { date: "2022-01-07T13:30:00Z", eventName: "NFP", category: "Labor", actual: 199, forecast: 422, previous: 249, unit: "K" },
  { date: "2022-02-04T13:30:00Z", eventName: "NFP", category: "Labor", actual: 467, forecast: 150, previous: 510, unit: "K" },
  { date: "2022-03-04T13:30:00Z", eventName: "NFP", category: "Labor", actual: 678, forecast: 423, previous: 481, unit: "K" },
  { date: "2022-04-01T12:30:00Z", eventName: "NFP", category: "Labor", actual: 431, forecast: 490, previous: 750, unit: "K" },
  { date: "2022-05-06T12:30:00Z", eventName: "NFP", category: "Labor", actual: 428, forecast: 391, previous: 428, unit: "K" },
  { date: "2022-06-03T12:30:00Z", eventName: "NFP", category: "Labor", actual: 390, forecast: 328, previous: 436, unit: "K" },
  { date: "2022-07-08T12:30:00Z", eventName: "NFP", category: "Labor", actual: 372, forecast: 268, previous: 384, unit: "K" },
  { date: "2022-08-05T12:30:00Z", eventName: "NFP", category: "Labor", actual: 528, forecast: 250, previous: 398, unit: "K" },
  { date: "2022-09-02T12:30:00Z", eventName: "NFP", category: "Labor", actual: 315, forecast: 298, previous: 526, unit: "K" },
  { date: "2022-10-07T12:30:00Z", eventName: "NFP", category: "Labor", actual: 263, forecast: 255, previous: 315, unit: "K" },
  { date: "2022-11-04T12:30:00Z", eventName: "NFP", category: "Labor", actual: 261, forecast: 200, previous: 263, unit: "K" },
  { date: "2022-12-02T13:30:00Z", eventName: "NFP", category: "Labor", actual: 263, forecast: 200, previous: 284, unit: "K" },
  { date: "2023-01-06T13:30:00Z", eventName: "NFP", category: "Labor", actual: 223, forecast: 200, previous: 256, unit: "K" },
  { date: "2023-02-03T13:30:00Z", eventName: "NFP", category: "Labor", actual: 517, forecast: 187, previous: 260, unit: "K" },
  { date: "2023-03-10T13:30:00Z", eventName: "NFP", category: "Labor", actual: 311, forecast: 225, previous: 504, unit: "K" },
  { date: "2023-04-07T12:30:00Z", eventName: "NFP", category: "Labor", actual: 236, forecast: 239, previous: 326, unit: "K" },
  { date: "2023-05-05T12:30:00Z", eventName: "NFP", category: "Labor", actual: 253, forecast: 185, previous: 165, unit: "K" },
  { date: "2023-06-02T12:30:00Z", eventName: "NFP", category: "Labor", actual: 339, forecast: 190, previous: 294, unit: "K" },
  { date: "2023-07-07T12:30:00Z", eventName: "NFP", category: "Labor", actual: 209, forecast: 225, previous: 306, unit: "K" },
  { date: "2023-08-04T12:30:00Z", eventName: "NFP", category: "Labor", actual: 187, forecast: 200, previous: 185, unit: "K" },
  { date: "2023-09-01T12:30:00Z", eventName: "NFP", category: "Labor", actual: 187, forecast: 170, previous: 157, unit: "K" },
  { date: "2023-10-06T12:30:00Z", eventName: "NFP", category: "Labor", actual: 336, forecast: 170, previous: 227, unit: "K" },
  { date: "2023-11-03T12:30:00Z", eventName: "NFP", category: "Labor", actual: 150, forecast: 180, previous: 297, unit: "K" },
  { date: "2023-12-08T13:30:00Z", eventName: "NFP", category: "Labor", actual: 199, forecast: 200, previous: 150, unit: "K" },
  { date: "2024-01-05T13:30:00Z", eventName: "NFP", category: "Labor", actual: 216, forecast: 175, previous: 173, unit: "K" },
  { date: "2024-02-02T13:30:00Z", eventName: "NFP", category: "Labor", actual: 353, forecast: 185, previous: 333, unit: "K" },
  { date: "2024-03-08T13:30:00Z", eventName: "NFP", category: "Labor", actual: 275, forecast: 198, previous: 229, unit: "K" },
  { date: "2024-04-05T12:30:00Z", eventName: "NFP", category: "Labor", actual: 303, forecast: 214, previous: 270, unit: "K" },
  { date: "2024-05-03T12:30:00Z", eventName: "NFP", category: "Labor", actual: 175, forecast: 238, previous: 310, unit: "K" },
  { date: "2024-06-07T12:30:00Z", eventName: "NFP", category: "Labor", actual: 272, forecast: 185, previous: 165, unit: "K" },
  { date: "2024-07-05T12:30:00Z", eventName: "NFP", category: "Labor", actual: 206, forecast: 190, previous: 218, unit: "K" },
  { date: "2024-08-02T12:30:00Z", eventName: "NFP", category: "Labor", actual: 114, forecast: 175, previous: 179, unit: "K" },
  { date: "2024-09-06T12:30:00Z", eventName: "NFP", category: "Labor", actual: 142, forecast: 164, previous: 89, unit: "K" },
  { date: "2024-10-04T12:30:00Z", eventName: "NFP", category: "Labor", actual: 254, forecast: 150, previous: 159, unit: "K" },
  { date: "2024-11-01T12:30:00Z", eventName: "NFP", category: "Labor", actual: 12, forecast: 113, previous: 223, unit: "K" },
  { date: "2024-12-06T13:30:00Z", eventName: "NFP", category: "Labor", actual: 227, forecast: 200, previous: 36, unit: "K" },
  { date: "2025-01-10T13:30:00Z", eventName: "NFP", category: "Labor", actual: 256, forecast: 155, previous: 212, unit: "K" },
  { date: "2025-02-07T13:30:00Z", eventName: "NFP", category: "Labor", actual: 143, forecast: 170, previous: 307, unit: "K" },
  { date: "2025-03-07T13:30:00Z", eventName: "NFP", category: "Labor", actual: 151, forecast: 160, previous: 125, unit: "K" },
  { date: "2025-04-04T12:30:00Z", eventName: "NFP", category: "Labor", actual: 228, forecast: 135, previous: 117, unit: "K" },

  // ── FOMC Rate Decision (%) ──────────────────────────────────────────────────
  // Surprise: forecast = market-expected rate; hot = more hawkish, cold = more dovish
  { date: "2022-03-16T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 0.375, forecast: 0.375, previous: 0.125, unit: "%" },
  { date: "2022-05-04T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 0.875, forecast: 0.875, previous: 0.375, unit: "%" },
  { date: "2022-06-15T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 1.625, forecast: 1.375, previous: 0.875, unit: "%" },
  { date: "2022-07-27T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 2.375, forecast: 2.375, previous: 1.625, unit: "%" },
  { date: "2022-09-21T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 3.125, forecast: 3.125, previous: 2.375, unit: "%" },
  { date: "2022-11-02T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 3.875, forecast: 3.875, previous: 3.125, unit: "%" },
  { date: "2022-12-14T19:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.375, forecast: 4.375, previous: 3.875, unit: "%" },
  { date: "2023-02-01T19:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.625, forecast: 4.625, previous: 4.375, unit: "%" },
  { date: "2023-03-22T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.875, forecast: 4.875, previous: 4.625, unit: "%" },
  { date: "2023-05-03T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.125, forecast: 5.125, previous: 4.875, unit: "%" },
  { date: "2023-06-14T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.125, forecast: 5.125, previous: 5.125, unit: "%" },
  { date: "2023-07-26T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.125, unit: "%" },
  { date: "2023-09-20T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2023-11-01T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2023-12-13T19:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2024-01-31T19:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2024-03-20T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2024-05-01T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2024-06-12T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2024-07-31T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 5.375, forecast: 5.375, previous: 5.375, unit: "%" },
  { date: "2024-09-18T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.875, forecast: 5.125, previous: 5.375, unit: "%" },
  { date: "2024-11-07T19:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.625, forecast: 4.625, previous: 4.875, unit: "%" },
  { date: "2024-12-18T19:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.375, forecast: 4.375, previous: 4.625, unit: "%" },
  { date: "2025-01-29T19:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.375, forecast: 4.375, previous: 4.375, unit: "%" },
  { date: "2025-03-19T18:00:00Z", eventName: "FOMC Rate Decision", category: "Monetary", actual: 4.375, forecast: 4.375, previous: 4.375, unit: "%" },

  // ── Core PCE (%) ────────────────────────────────────────────────────────────
  { date: "2022-06-30T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.7, forecast: 4.8, previous: 4.9, unit: "%" },
  { date: "2022-07-29T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.8, forecast: 4.7, previous: 4.7, unit: "%" },
  { date: "2022-08-26T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.6, forecast: 4.7, previous: 4.8, unit: "%" },
  { date: "2022-09-30T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 5.1, forecast: 4.7, previous: 4.6, unit: "%" },
  { date: "2022-10-28T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 5.1, forecast: 5.2, previous: 5.1, unit: "%" },
  { date: "2022-12-23T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.7, forecast: 4.6, previous: 5.0, unit: "%" },
  { date: "2023-01-27T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.4, forecast: 4.4, previous: 4.7, unit: "%" },
  { date: "2023-02-24T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.7, forecast: 4.3, previous: 4.4, unit: "%" },
  { date: "2023-03-31T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.6, forecast: 4.7, previous: 4.7, unit: "%" },
  { date: "2023-05-26T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.7, forecast: 4.6, previous: 4.6, unit: "%" },
  { date: "2023-06-30T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.1, forecast: 4.2, previous: 4.7, unit: "%" },
  { date: "2023-07-28T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 4.2, forecast: 4.2, previous: 4.1, unit: "%" },
  { date: "2023-08-31T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 3.9, forecast: 4.2, previous: 4.2, unit: "%" },
  { date: "2023-09-29T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 3.9, forecast: 3.9, previous: 3.9, unit: "%" },
  { date: "2023-10-27T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 3.7, forecast: 3.7, previous: 3.8, unit: "%" },
  { date: "2023-11-30T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 3.5, forecast: 3.5, previous: 3.7, unit: "%" },
  { date: "2023-12-22T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 3.2, forecast: 3.3, previous: 3.5, unit: "%" },
  { date: "2024-01-26T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.9, forecast: 3.0, previous: 3.2, unit: "%" },
  { date: "2024-02-29T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.8, forecast: 2.8, previous: 2.9, unit: "%" },
  { date: "2024-03-29T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.8, forecast: 2.8, previous: 2.8, unit: "%" },
  { date: "2024-04-26T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.8, forecast: 2.6, previous: 2.8, unit: "%" },
  { date: "2024-05-31T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.6, forecast: 2.6, previous: 2.8, unit: "%" },
  { date: "2024-06-28T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.6, forecast: 2.6, previous: 2.6, unit: "%" },
  { date: "2024-07-26T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.6, forecast: 2.5, previous: 2.6, unit: "%" },
  { date: "2024-08-30T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.7, forecast: 2.7, previous: 2.6, unit: "%" },
  { date: "2024-09-27T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.6, forecast: 2.7, previous: 2.7, unit: "%" },
  { date: "2024-10-31T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.7, forecast: 2.6, previous: 2.6, unit: "%" },
  { date: "2024-11-27T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.8, forecast: 2.9, previous: 2.7, unit: "%" },
  { date: "2024-12-20T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.8, forecast: 2.9, previous: 2.8, unit: "%" },
  { date: "2025-01-31T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.8, forecast: 2.6, previous: 2.8, unit: "%" },
  { date: "2025-02-28T13:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.6, forecast: 2.6, previous: 2.8, unit: "%" },
  { date: "2025-03-28T12:30:00Z", eventName: "Core PCE", category: "Inflation", actual: 2.8, forecast: 2.7, previous: 2.6, unit: "%" },

  // ── GDP Advance (QoQ %) ─────────────────────────────────────────────────────
  { date: "2022-01-27T13:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 6.9, forecast: 5.5, previous: 2.3, unit: "%" },
  { date: "2022-04-28T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: -1.4, forecast: 1.0, previous: 6.9, unit: "%" },
  { date: "2022-07-28T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: -0.9, forecast: 0.3, previous: -1.4, unit: "%" },
  { date: "2022-10-27T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 2.6, forecast: 2.4, previous: -0.6, unit: "%" },
  { date: "2023-01-26T13:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 2.9, forecast: 2.6, previous: 3.2, unit: "%" },
  { date: "2023-04-27T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 1.1, forecast: 2.0, previous: 2.6, unit: "%" },
  { date: "2023-07-27T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 2.4, forecast: 1.8, previous: 2.0, unit: "%" },
  { date: "2023-10-26T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 4.9, forecast: 4.3, previous: 2.1, unit: "%" },
  { date: "2024-01-25T13:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 3.3, forecast: 2.0, previous: 4.9, unit: "%" },
  { date: "2024-04-25T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 1.6, forecast: 2.4, previous: 3.4, unit: "%" },
  { date: "2024-07-25T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 2.8, forecast: 2.0, previous: 1.4, unit: "%" },
  { date: "2024-10-30T12:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 2.8, forecast: 3.1, previous: 3.0, unit: "%" },
  { date: "2025-01-30T13:30:00Z", eventName: "GDP Advance", category: "Growth", actual: 2.3, forecast: 2.6, previous: 3.1, unit: "%" },

  // ── ISM Manufacturing (Index) ───────────────────────────────────────────────
  { date: "2022-01-04T15:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 58.7, forecast: 60.0, previous: 61.1, unit: "Index" },
  { date: "2022-04-01T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 57.1, forecast: 59.0, previous: 58.6, unit: "Index" },
  { date: "2022-07-01T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 53.0, forecast: 54.5, previous: 56.1, unit: "Index" },
  { date: "2022-10-03T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 50.9, forecast: 52.0, previous: 52.8, unit: "Index" },
  { date: "2023-01-04T15:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 48.4, forecast: 48.5, previous: 49.0, unit: "Index" },
  { date: "2023-04-03T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 46.3, forecast: 46.8, previous: 47.7, unit: "Index" },
  { date: "2023-07-03T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 46.0, forecast: 47.0, previous: 46.9, unit: "Index" },
  { date: "2023-10-02T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 49.0, forecast: 47.8, previous: 47.6, unit: "Index" },
  { date: "2024-01-03T15:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 47.4, forecast: 47.1, previous: 46.7, unit: "Index" },
  { date: "2024-04-01T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 50.3, forecast: 48.3, previous: 47.8, unit: "Index" },
  { date: "2024-07-01T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 48.5, forecast: 49.0, previous: 48.7, unit: "Index" },
  { date: "2024-10-01T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 47.2, forecast: 47.5, previous: 47.2, unit: "Index" },
  { date: "2025-01-02T15:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 49.3, forecast: 48.2, previous: 48.4, unit: "Index" },
  { date: "2025-04-01T14:00:00Z", eventName: "ISM Manufacturing", category: "Sentiment", actual: 49.0, forecast: 49.7, previous: 50.3, unit: "Index" },

  // ── Michigan Sentiment (Index) ──────────────────────────────────────────────
  { date: "2022-04-22T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 65.2, forecast: 59.0, previous: 59.7, unit: "Index" },
  { date: "2022-07-15T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 51.5, forecast: 50.0, previous: 50.0, unit: "Index" },
  { date: "2022-10-28T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 59.9, forecast: 58.5, previous: 58.6, unit: "Index" },
  { date: "2023-04-14T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 63.5, forecast: 62.0, previous: 62.0, unit: "Index" },
  { date: "2023-10-13T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 63.0, forecast: 67.4, previous: 67.9, unit: "Index" },
  { date: "2024-04-12T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 77.9, forecast: 79.0, previous: 76.9, unit: "Index" },
  { date: "2024-10-11T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 68.9, forecast: 70.8, previous: 70.1, unit: "Index" },
  { date: "2025-02-14T15:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 67.8, forecast: 72.0, previous: 71.1, unit: "Index" },
  { date: "2025-03-14T14:00:00Z", eventName: "Michigan Sentiment", category: "Sentiment", actual: 57.9, forecast: 63.0, previous: 64.7, unit: "Index" },
];

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n🚀 Seeding ${EVENTS.length} macro events with real price data...\n`);

  let inserted = 0, skipped = 0, failed = 0;

  for (let i = 0; i < EVENTS.length; i++) {
    const ev = EVENTS[i];
    const t0 = new Date(ev.date).getTime();
    const label = `[${i + 1}/${EVENTS.length}] ${ev.date.slice(0, 10)} ${ev.eventName}`;

    // Skip if already exists
    const existing = await prisma.macroEvent.findFirst({
      where: { date: new Date(ev.date), eventName: ev.eventName },
    });
    if (existing) {
      console.log(`  ⟳  ${label} (already exists)`);
      skipped++;
      continue;
    }

    try {
      process.stdout.write(`  ⬇  ${label} — fetching BTC... `);
      const btc = await getBTCMetrics(t0);

      process.stdout.write(`SPX... `);
      const spx = await getSPXMetrics(t0);

      const { surprise, surpriseMag } = computeSurprise(ev.actual, ev.forecast);

      await prisma.macroEvent.create({
        data: {
          date: new Date(ev.date),
          eventName: ev.eventName,
          category: ev.category,
          actual: ev.actual,
          forecast: ev.forecast,
          previous: ev.previous,
          unit: ev.unit,
          surprise,
          surpriseMag,
          btcPreMove: btc.btcPreMove ?? null,
          btcT5m: btc.btcT5m ?? null,
          btcT15m: btc.btcT15m ?? null,
          btcT30m: btc.btcT30m ?? null,
          btcT1h: btc.btcT1h ?? null,
          btcT4h: btc.btcT4h ?? null,
          btcT24h: btc.btcT24h ?? null,
          btcT48h: btc.btcT48h ?? null,
          spxPreMove: spx.spxPreMove ?? null,
          spxT5m: spx.spxT5m ?? null,
          spxT15m: spx.spxT15m ?? null,
          spxT30m: spx.spxT30m ?? null,
          spxT1h: spx.spxT1h ?? null,
          spxT4h: spx.spxT4h ?? null,
          spxT24h: spx.spxT24h ?? null,
          spxT48h: spx.spxT48h ?? null,
          notes: null,
        },
      });

      const btcStr = btc.btcT24h != null ? `BTC24h=${btc.btcT24h.toFixed(2)}%` : "BTC=?";
      const spxStr = spx.spxT24h != null ? `SPX24h=${spx.spxT24h.toFixed(2)}%` : "SPX=?";
      console.log(`✓  [${surprise ?? "?"}]  ${btcStr}  ${spxStr}`);
      inserted++;

    } catch (err) {
      console.log(`✗  ERROR: ${err.message}`);
      failed++;
    }
  }

  console.log(`\n✅ Done. Inserted: ${inserted}  Skipped: ${skipped}  Failed: ${failed}\n`);
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
