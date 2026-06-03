// scripts/recalc-all-reactions.mjs
// Run: node scripts/recalc-all-reactions.mjs
//
// Recalculates ALL BTC and SPX reactions from the EXACT release timestamp.
//
// BTC → Binance 1h batch (pre-fetch, all history) for T4h/T24h/T48h
//        Binance 1m per-event (65 candles) for T5m/T15m/T30m/T1h
//
// SPX → Yahoo Finance 1d (full history) for T24h/T48h
//        Yahoo Finance 1h (last 720 days)  for T1h/T4h
//        Yahoo Finance 5m (last 55 days)   for T5m/T15m/T30m
//
// SPX reference time:
//   Pre-market releases (<9:30 AM ET): use 9:30 AM ET open as reference
//   In-session releases (FOMC 2PM ET): use exact release time

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const sleep  = ms => new Promise(r => setTimeout(r, ms));

const MIN = 60_000;
const HR  = 60 * MIN;
const DAY = 24 * HR;

// ── Generic helpers ───────────────────────────────────────────────────────────

function findNearest(map, targetMs, maxDiffMs) {
  let best = null, bestDiff = Infinity;
  for (const [ts, price] of map) {
    const diff = Math.abs(ts - targetMs);
    if (diff < bestDiff && diff <= maxDiffMs) { bestDiff = diff; best = price; }
  }
  return best;
}

function pct(p, p0) {
  if (p == null || p0 == null || p0 === 0) return null;
  return +((p - p0) / p0 * 100).toFixed(3);
}

// EDT = Mar–Nov (month 3–11) → UTC-4; EST otherwise → UTC-5
function etOffsetH(ms) {
  const m = new Date(ms).getUTCMonth() + 1;
  return (m >= 3 && m <= 11) ? -4 : -5;
}

// 9:30 AM ET in UTC on the calendar day of releaseMs
function marketOpenMs(releaseMs) {
  const d   = new Date(releaseMs);
  const utc = 9.5 - etOffsetH(releaseMs); // 13.5 (EDT) or 14.5 (EST)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(),
                  Math.floor(utc), utc % 1 * 60);
}

// SPX reference = release time if in session, else next market open
function spxRefMs(releaseMs) {
  const openMs = marketOpenMs(releaseMs);
  return releaseMs < openMs - 5 * MIN ? openMs : releaseMs;
}

// ── Binance (BTC) ─────────────────────────────────────────────────────────────

async function binanceFetch(interval, startMs, limit) {
  const url = `https://api.binance.com/api/v3/klines` +
    `?symbol=BTCUSDT&interval=${interval}&startTime=${startMs}&limit=${limit}`;
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error(`Binance ${r.status}`);
  return r.json();
}

function toMap(klines) {
  const m = new Map();
  for (const k of klines) m.set(Number(k[0]), parseFloat(k[1]));
  return m;
}

async function fetchBTCHourlyMap(startMs) {
  const map = new Map();
  let cursor = startMs;
  const now  = Date.now();
  let batch  = 0;
  while (cursor < now) {
    if (batch > 0) await sleep(250);
    const klines = await binanceFetch("1h", cursor, 1000);
    if (!klines.length) break;
    for (const k of klines) map.set(Number(k[0]), parseFloat(k[1]));
    cursor = Number(klines[klines.length - 1][0]) + HR;
    batch++;
    if (batch % 10 === 0) process.stdout.write(`  BTC 1h: ${map.size} candles…\r`);
  }
  console.log(`  BTC 1h: ${map.size} candles (${batch} requests)        `);
  return map;
}

// ── Yahoo Finance (SPX) ───────────────────────────────────────────────────────

async function yahooFetch(interval, p1Ms, p2Ms) {
  const p1  = Math.floor(p1Ms / 1000);
  const p2  = Math.floor(p2Ms / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC` +
    `?interval=${interval}&period1=${p1}&period2=${p2}&includePrePost=false`;
  const r = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      "Accept": "application/json",
      "Referer": "https://finance.yahoo.com/",
    },
  });
  if (!r.ok) throw new Error(`Yahoo ${r.status} (interval=${interval})`);
  const j   = await r.json();
  const res = j?.chart?.result?.[0];
  if (!res) return new Map();
  const ts    = res.timestamp || [];
  const opens = res.indicators?.quote?.[0]?.open || [];
  const map   = new Map();
  for (let i = 0; i < ts.length; i++) {
    if (opens[i] != null) map.set(ts[i] * 1000, opens[i]);
  }
  return map;
}

async function fetchSPXMaps(earliestMs) {
  const now = Date.now();

  // 1d — unlimited history (Yahoo Finance supports any range for daily)
  console.log("  SPX 1d (full history)…");
  const mapDay = await yahooFetch("1d", earliestMs - DAY, now + DAY);
  console.log(`  SPX 1d: ${mapDay.size} candles`);

  // 1h — only last 720 days (Yahoo hard limit for 1h interval)
  await sleep(1500);
  const hourStart = Math.max(earliestMs, now - 720 * DAY);
  console.log("  SPX 1h (last 720 days)…");
  let map1h = new Map();
  try {
    map1h = await yahooFetch("1h", hourStart, now);
    console.log(`  SPX 1h: ${map1h.size} candles`);
  } catch (e) {
    console.warn(`  SPX 1h failed (${e.message}) — T1h/T4h will be null for older events`);
  }

  // 5m — last 55 days
  await sleep(1500);
  console.log("  SPX 5m (last 55 days)…");
  let map5m = new Map();
  try {
    map5m = await yahooFetch("5m", now - 55 * DAY, now);
    console.log(`  SPX 5m: ${map5m.size} candles`);
  } catch (e) {
    console.warn(`  SPX 5m failed (${e.message}) — T5m/T15m/T30m will be null for recent events`);
  }

  return { mapDay, map1h, map5m };
}

// ── Compute reactions ─────────────────────────────────────────────────────────

function calcBTC(releaseMs, map1m, map1h) {
  const p0 = map1m.get(releaseMs) ?? findNearest(map1m, releaseMs, 2 * MIN);
  if (!p0) return {};
  return {
    btcT5m:  pct(findNearest(map1m, releaseMs +  5 * MIN, 2 * MIN), p0),
    btcT15m: pct(findNearest(map1m, releaseMs + 15 * MIN, 2 * MIN), p0),
    btcT30m: pct(findNearest(map1m, releaseMs + 30 * MIN, 2 * MIN), p0),
    btcT1h:  pct(findNearest(map1m, releaseMs + 60 * MIN, 2 * MIN), p0),
    btcT4h:  pct(findNearest(map1h, releaseMs +  4 * HR, 30 * MIN), p0),
    btcT24h: pct(findNearest(map1h, releaseMs + 24 * HR, 30 * MIN), p0),
    btcT48h: pct(findNearest(map1h, releaseMs + 48 * HR, 30 * MIN), p0),
  };
}

function calcSPX(releaseMs, mapDay, map1h, map5m) {
  const ref = spxRefMs(releaseMs);

  // Reference price: 5m → 1h → daily (best available)
  const p0 = findNearest(map5m, ref, 10 * MIN)
          ?? findNearest(map1h, ref, 60 * MIN)
          ?? findNearest(mapDay, ref, DAY);
  if (!p0) return {};

  const get = (target, ...sources) => {
    for (const [map, tol] of sources) {
      const v = findNearest(map, target, tol);
      if (v != null) return v;
    }
    return null;
  };

  return {
    spxT5m:  pct(get(ref +  5 * MIN, [map5m,  6 * MIN]), p0),
    spxT15m: pct(get(ref + 15 * MIN, [map5m,  6 * MIN]), p0),
    spxT30m: pct(get(ref + 30 * MIN, [map5m,  6 * MIN]), p0),
    spxT1h:  pct(get(ref + 60 * MIN, [map5m, 10 * MIN], [map1h, 60 * MIN]), p0),
    spxT4h:  pct(get(ref +  4 * HR,  [map5m, 15 * MIN], [map1h, 90 * MIN]), p0),
    // T24h/T48h: prefer 1h precision, fall back to next-day daily open
    spxT24h: pct(get(ref + 24 * HR,  [map1h, 90 * MIN], [mapDay, DAY]), p0),
    spxT48h: pct(get(ref + 48 * HR,  [map1h, 90 * MIN], [mapDay, DAY]), p0),
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const events  = await prisma.macroEvent.findMany({ orderBy: { date: "asc" } });
  const past    = events.filter(e => e.date.getTime() <= Date.now());
  const future  = events.filter(e => e.date.getTime() >  Date.now());
  console.log(`\n${events.length} total events (${past.length} past, ${future.length} future)\n`);

  const earliestMs = past[0].date.getTime();

  // Phase 1 — batch pre-fetch
  console.log("── Phase 1: pre-fetching ───────────────────────────────────────");
  const btcHourly           = await fetchBTCHourlyMap(earliestMs);
  await sleep(500);
  const { mapDay, map1h: spx1h, map5m: spx5m } = await fetchSPXMaps(earliestMs);

  // Phase 2 — per-event BTC 1m fetch + compute + update
  console.log("\n── Phase 2: processing events ──────────────────────────────────");
  let ok = 0, errCount = 0;

  for (let i = 0; i < past.length; i++) {
    const ev        = past[i];
    const releaseMs = ev.date.getTime();
    const label     = `${ev.date.toISOString().slice(0, 10)} ${ev.eventName.padEnd(20)}`;

    try {
      await sleep(220);
      const map1m   = toMap(await binanceFetch("1m", releaseMs, 70));
      const btcData = calcBTC(releaseMs, map1m, btcHourly);
      const spxData = calcSPX(releaseMs, mapDay, spx1h, spx5m);

      // Only write non-null values (don't overwrite good data with null)
      const data = {};
      for (const [k, v] of Object.entries({ ...btcData, ...spxData })) {
        if (v != null) data[k] = v;
      }

      if (Object.keys(data).length > 0) {
        await prisma.macroEvent.update({ where: { id: ev.id }, data });
      }

      const b = btcData.btcT48h != null ? `btcT48h=${btcData.btcT48h >= 0 ? "+" : ""}${btcData.btcT48h}%` : "btcT48h=—";
      const s = spxData.spxT24h != null ? `spxT24h=${spxData.spxT24h >= 0 ? "+" : ""}${spxData.spxT24h}%` : "spxT24h=—";
      console.log(`  [${String(i + 1).padStart(3)}/${past.length}] ${label} ${b}  ${s}`);
      ok++;
    } catch (e) {
      console.error(`  [${String(i + 1).padStart(3)}/${past.length}] ERROR ${label}: ${e.message}`);
      await sleep(2000);
      errCount++;
    }
  }

  console.log(`\n── Done: ${ok} updated, ${errCount} errors`);
  await prisma.$disconnect();
}

main().catch(err => { console.error(err); prisma.$disconnect(); process.exit(1); });
