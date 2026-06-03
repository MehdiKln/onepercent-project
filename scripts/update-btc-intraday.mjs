// scripts/update-btc-intraday.mjs
// Run: node scripts/update-btc-intraday.mjs
//
// Populates btcT5m / btcT15m / btcT30m / btcT1h for all macro events.
// Uses Binance BTCUSDT 5-min klines — free, no API key, full history since 2017.
// Rate limit: 1200 req/min → 100ms sleep between requests is well within limits.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIN = 60_000;

const pct = (a, b) => (a != null && b != null) ? ((b - a) / a) * 100 : null;

// Find the 5m candle whose open is closest to targetMs, within tolerance
function barAt(klines, targetMs, toleranceMins = 4) {
  let best = null, bestDiff = Infinity;
  for (const k of klines) {
    const diff = Math.abs(k.openTime - targetMs);
    if (diff < bestDiff && diff <= toleranceMins * MIN) {
      bestDiff = diff;
      best = k;
    }
  }
  return best?.close ?? null;
}

async function fetchKlines(t0Ms) {
  // Fetch ~16 bars around the event: from t0-5m to t0+70m (covers T1h)
  const startTime = t0Ms - 5 * MIN;
  const endTime   = t0Ms + 70 * MIN;
  const url = `https://api.binance.com/api/v3/klines` +
    `?symbol=BTCUSDT&interval=5m&startTime=${startTime}&endTime=${endTime}&limit=20`;

  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    if (!Array.isArray(data) || !data.length) return null;
    return data.map((k) => ({
      openTime: Number(k[0]),
      close:    parseFloat(k[4]),
    }));
  } catch (e) {
    console.warn(`  Binance error: ${e.message}`);
    return null;
  }
}

async function main() {
  const events = await prisma.macroEvent.findMany({
    where:    { btcT5m: null },
    orderBy:  { date: "asc" },
    select:   { id: true, date: true, eventName: true },
  });

  if (!events.length) {
    console.log("Nothing to update — btcT5m already populated for all events.");
    await prisma.$disconnect();
    return;
  }

  console.log(`Events to process: ${events.length}\n`);

  let updated = 0, noData = 0;

  for (const event of events) {
    const t0Ms  = new Date(event.date).getTime();
    const label = `${event.eventName.padEnd(22)} ${event.date.toISOString().slice(0, 10)}`;
    process.stdout.write(`  ${label} … `);

    // Skip future events (can't have intraday data yet)
    if (t0Ms > Date.now()) {
      process.stdout.write("future\n");
      noData++;
      continue;
    }

    const klines = await fetchKlines(t0Ms);
    await sleep(120); // ~8 req/s, well below 20 req/s limit

    if (!klines) {
      process.stdout.write("fetch error\n");
      noData++;
      continue;
    }

    const t0Price = barAt(klines, t0Ms);
    if (!t0Price) {
      process.stdout.write("no bar at t0\n");
      noData++;
      continue;
    }

    const btcT5m  = pct(t0Price, barAt(klines, t0Ms + 5  * MIN));
    const btcT15m = pct(t0Price, barAt(klines, t0Ms + 15 * MIN));
    const btcT30m = pct(t0Price, barAt(klines, t0Ms + 30 * MIN));
    const btcT1h  = pct(t0Price, barAt(klines, t0Ms + 60 * MIN));

    await prisma.macroEvent.update({
      where: { id: event.id },
      data:  { btcT5m, btcT15m, btcT30m, btcT1h },
    });

    const fmt = (v) => v !== null ? `${v > 0 ? "+" : ""}${v.toFixed(2)}%` : "—";
    process.stdout.write(
      `T5m=${fmt(btcT5m)}  T15m=${fmt(btcT15m)}  T30m=${fmt(btcT30m)}  T1h=${fmt(btcT1h)}\n`
    );
    updated++;
  }

  console.log(`\n──────────────────────────────────────────`);
  console.log(`Updated : ${updated} / ${events.length}`);
  console.log(`No data : ${noData}`);

  await prisma.$disconnect();
}

main().catch((err) => { console.error(err); prisma.$disconnect(); process.exit(1); });
