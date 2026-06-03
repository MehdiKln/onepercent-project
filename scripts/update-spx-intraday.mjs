// scripts/update-spx-intraday.mjs
// Run: node scripts/update-spx-intraday.mjs
//
// Populates spxT5m / spxT15m / spxT30m for all macro events.
//
// ── Data sources (priority order) ────────────────────────────────────────────
//
//  1. Polygon.io  (POLYGON_KEY in .env)
//     → Full 5-min SPY data including extended hours (pre-market from 4 AM ET)
//     → Free key at https://polygon.io — sign up, no credit card required
//     → 5 requests/minute on free tier — results cached to .spx-cache/ (one file per trading day)
//     → All 195 events completed in ~30 minutes on first run; instant on re-runs (cache hits)
//
//  2. Yahoo Finance 60m fallback (no key needed)
//     → T30m only (approximate). T5m / T15m stay null.
//     → Pre-market events: open of 8:00 bar → close of 8:00 bar
//     → FOMC events:       open of 14:00 bar → close of 14:00 bar
//     → History: ~2 years back (~May 2024 onward as of April 2026)
//
// ── Setup ─────────────────────────────────────────────────────────────────────
//   .env:  POLYGON_KEY=your_key_here
//   then:  node scripts/update-spx-intraday.mjs

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { PrismaClient } from "@prisma/client";

try {
  const env = readFileSync(".env", "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^([^#=][^=]*)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
} catch {}

const prisma   = new PrismaClient();
const sleep    = (ms) => new Promise((r) => setTimeout(r, ms));
const MIN      = 60_000;
const CACHE_DIR = ".spx-cache";
const POLY_KEY  = process.env.POLYGON_KEY ?? "";

if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR);

// ── DST-aware UTC → ET ────────────────────────────────────────────────────────

function etOffset(d) {
  const mo = d.getUTCMonth() + 1, day = d.getUTCDate();
  if (mo > 3 && mo < 11) return -4;
  if (mo < 3 || mo > 11) return -5;
  if (mo === 3) return day >= 8 ? -4 : -5;
  return day <= 7 ? -5 : -4;
}

function toET(utcMs) {
  const d   = new Date(utcMs);
  const off = etOffset(d);
  const et  = new Date(utcMs + off * 3_600_000);
  const yy  = et.getUTCFullYear();
  const mo  = String(et.getUTCMonth() + 1).padStart(2, "0");
  const dd  = String(et.getUTCDate()).padStart(2, "0");
  const h   = et.getUTCHours();
  const m   = et.getUTCMinutes();
  return {
    dateStr:   `${yy}-${mo}-${dd}`,
    totalMins: h * 60 + m,
    timeStr:   `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:00`,
  };
}

const pct = (a, b) => (a && b) ? ((b - a) / a) * 100 : null;

// ── Source A: Polygon.io 5-min SPY (primary) ─────────────────────────────────

// Returns array of {tMs, open, close} sorted by time, or null on error
async function fetchPolygonDay(dateStr) {
  const cachePath = `${CACHE_DIR}/poly_SPY_${dateStr}.json`;
  if (existsSync(cachePath)) {
    const cached = JSON.parse(readFileSync(cachePath, "utf8"));
    if (cached?._outOfRange) return null; // beyond free-tier history, skip
    return cached;
  }

  console.log(`    Fetching Polygon.io SPY 5m for ${dateStr}…`);
  const url = `https://api.polygon.io/v2/aggs/ticker/SPY/range/5/minute/${dateStr}/${dateStr}` +
    `?adjusted=true&sort=asc&limit=500&apiKey=${POLY_KEY}`;

  let r, j;
  try {
    r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    j = await r.json();
  } catch (e) {
    console.warn(`    ⚠ Polygon.io fetch error for ${dateStr}: ${e.message}`);
    return null;
  }

  if (j.status === "ERROR" || j.status === "NOT_AUTHORIZED") {
    const msg = j.error ?? j.message ?? "";
    // "timeframe" = beyond free-tier history (>2 years). Cache as sentinel so we skip next time.
    if (msg.toLowerCase().includes("timeframe") || msg.toLowerCase().includes("upgrade")) {
      writeFileSync(cachePath, JSON.stringify({ _outOfRange: true }), "utf8");
    } else {
      console.warn(`    ⚠ Polygon.io error: ${msg.slice(0,80)}`);
    }
    await sleep(13_000);
    return null;
  }

  if (!j.results?.length) {
    // Market holiday or weekend — cache as empty so we don't re-fetch
    writeFileSync(cachePath, "[]", "utf8");
    await sleep(13_000);
    return [];
  }

  const bars = j.results.map(b => ({ tMs: b.t, open: b.o, close: b.c }));
  writeFileSync(cachePath, JSON.stringify(bars), "utf8");
  console.log(`    ✓ Cached ${bars.length} bars → ${cachePath}`);
  await sleep(13_000); // 5 req/min → 1 req per 12s, use 13s to be safe
  return bars;
}

// Find bar closest to targetMs within tolerance, return field value
function polyBarAt(bars, targetMs, field = "close", toleranceMins = 4) {
  let best = null, bestDiff = Infinity;
  for (const b of bars) {
    const diff = Math.abs(b.tMs - targetMs);
    if (diff < bestDiff && diff <= toleranceMins * 60_000) {
      bestDiff = diff;
      best = b;
    }
  }
  return best?.[field] ?? null;
}

// ── Source B: Yahoo Finance 60m (fallback — T30m only) ────────────────────────

async function fetchYahoo60m(t0Ms) {
  const p1 = Math.floor((t0Ms - 3 * 3_600_000) / 1000);
  const p2 = Math.floor((t0Ms + 6 * 3_600_000) / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/SPY` +
    `?period1=${p1}&period2=${p2}&interval=60m&includePrePost=true`;
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    const j = await r.json();
    const res = j?.chart?.result?.[0];
    if (!res) return null;
    const ts = res.timestamp;
    const q  = res.indicators?.quote?.[0];
    if (!ts || !q) return null;
    return ts.map((t, i) => ({
      ms:    t * 1000,
      open:  q.open?.[i]  ?? null,
      close: q.close?.[i] ?? null,
    })).filter(b => b.close !== null);
  } catch { return null; }
}

// ── Main metric computer ───────────────────────────────────────────────────────

async function getSPXMetrics(t0Ms, polyBars) {
  const et          = toET(t0Ms);
  const MARKET_OPEN = 9 * 60 + 30;
  const isPreMarket = et.totalMins < MARKET_OPEN;

  // ── Path A: Polygon.io 5-min ───────────────────────────────────────────────
  if (polyBars?.length) {
    const t0Price = polyBarAt(polyBars, t0Ms, "close");
    if (t0Price) {
      return {
        spxT5m:  pct(t0Price, polyBarAt(polyBars, t0Ms + 5  * MIN, "close")),
        spxT15m: pct(t0Price, polyBarAt(polyBars, t0Ms + 15 * MIN, "close")),
        spxT30m: pct(t0Price, polyBarAt(polyBars, t0Ms + 30 * MIN, "close")),
        _src: "polygon-5m",
      };
    }
  }

  // ── Path B: Yahoo Finance 60m — T30m only ─────────────────────────────────
  const bars = await fetchYahoo60m(t0Ms);
  await sleep(300);
  if (!bars?.length) return null;

  if (isPreMarket) {
    const bar8 = bars.find(b => {
      const d = new Date(b.ms);
      const h = d.getUTCHours() + etOffset(d);
      return h === 8;
    });
    if (!bar8 || !bar8.open || !bar8.close) return null;
    return {
      spxT5m:  null,
      spxT15m: null,
      spxT30m: pct(bar8.open, bar8.close),
      _src: "yahoo-60m-approx",
    };
  } else {
    const bar14 = bars.find(b => {
      const d = new Date(b.ms);
      const h = d.getUTCHours() + etOffset(d);
      return h === 14;
    });
    if (!bar14 || !bar14.open || !bar14.close) return null;
    return {
      spxT5m:  null,
      spxT15m: null,
      spxT30m: pct(bar14.open, bar14.close),
      _src: "yahoo-60m-approx",
    };
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  if (!POLY_KEY) {
    console.log(`
╔══════════════════════════════════════════════════════════════════════╗
║  Polygon.io key not found — running in FALLBACK mode                ║
║  Fallback gives T30m only (approximate) — T5m / T15m stay null.    ║
║                                                                      ║
║  For full 5-min SPX data (free, no credit card):                    ║
║  1. Go to https://polygon.io and sign up for a free account         ║
║  2. Dashboard → API Keys → copy your key                            ║
║  3. Add to .env:  POLYGON_KEY=your_key_here                         ║
║  4. Re-run this script — all 195 events complete in ~30 min         ║
╚══════════════════════════════════════════════════════════════════════╝
`);
  } else {
    console.log(`Polygon.io key found. Using 5-min SPY data with extended hours.`);
  }

  const events = await prisma.macroEvent.findMany({
    where: { spxT5m: null },
    orderBy: { date: "asc" },
  });

  if (!events.length) {
    console.log("Nothing to update — spxT5m already populated.");
    await prisma.$disconnect();
    return;
  }

  console.log(`\nEvents to process: ${events.length}\n`);

  const tally = { "polygon-5m": 0, "yahoo-60m-approx": 0, noData: 0, errors: 0 };

  for (const event of events) {
    const t0Ms      = new Date(event.date).getTime();
    const et        = toET(t0Ms);
    const label     = `${event.eventName.padEnd(22)} ${et.dateStr}`;
    process.stdout.write(`  ${label} … `);

    try {
      let polyBars = null;
      if (POLY_KEY) {
        // Polygon free tier covers ~2 years of history
        const twoYearsAgo = Date.now() - 2 * 365 * 24 * 3_600_000;
        if (t0Ms >= twoYearsAgo) {
          polyBars = await fetchPolygonDay(et.dateStr);
        }
      }

      const result = await getSPXMetrics(t0Ms, polyBars);
      if (!result) {
        process.stdout.write("no data\n");
        tally.noData++;
        continue;
      }

      const { _src, ...data } = result;
      await prisma.macroEvent.update({ where: { id: event.id }, data });

      const fmt = v => v !== null ? `${v>0?"+":""}${v.toFixed(2)}%` : "—";
      process.stdout.write(
        `[${_src}]  T5m=${fmt(data.spxT5m)}  T15m=${fmt(data.spxT15m)}  T30m=${fmt(data.spxT30m)}\n`
      );
      tally[_src] = (tally[_src] ?? 0) + 1;
    } catch (err) {
      process.stdout.write(`error: ${err.message}\n`);
      tally.errors++;
    }

    await sleep(100);
  }

  const updated = (tally["polygon-5m"] ?? 0) + (tally["yahoo-60m-approx"] ?? 0);
  console.log(`\n──────────────────────────────────────────────────────`);
  console.log(`Updated          : ${updated} / ${events.length}`);
  console.log(`  5-min Polygon (full): ${tally["polygon-5m"] ?? 0}`);
  console.log(`  60m Yahoo (T30m only): ${tally["yahoo-60m-approx"] ?? 0}`);
  console.log(`  No data / errors : ${tally.noData} / ${tally.errors}`);

  if (tally["yahoo-60m-approx"] > 0 && !POLY_KEY) {
    console.log(`\n→ Add POLYGON_KEY to .env to populate T5m + T15m for these events.`);
  }

  await prisma.$disconnect();
}

main().catch(err => { console.error(err); prisma.$disconnect(); process.exit(1); });
