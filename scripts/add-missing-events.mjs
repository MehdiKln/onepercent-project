// scripts/add-missing-events.mjs
// Run: node scripts/add-missing-events.mjs
//
// 1. Inserts all missing red-folder events (CPI, Core CPI, NFP, PPI,
//    Core PCE, GDP Advance, Retail Sales) for 2022–2026
// 2. Fetches BTC daily close prices from CoinGecko (single request)
// 3. Computes btcT24h / btcT48h (close-to-close) for ALL events with null btcT48h

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const sleep  = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Event definitions ────────────────────────────────────────────────────────

// CPI dates already in DB through 2025-04-10.
// New CPI dates (May 2025 → Apr 2026):
const CPI_NEW = [
  "2025-05-13","2025-06-11","2025-07-15","2025-08-12",
  "2025-09-10","2025-10-15","2025-11-12","2025-12-10",
  "2026-01-15","2026-02-12","2026-03-12",
  // 2026-04-10 already in DB
];

// All historical CPI dates (for Core CPI pairing):
const CPI_ALL = [
  // 2021
  "2021-03-10","2021-04-13","2021-05-12","2021-06-10",
  "2021-07-13","2021-08-11","2021-09-14","2021-10-13",
  "2021-11-10","2021-12-10",
  // 2022
  "2022-01-12","2022-02-10","2022-03-10","2022-04-12",
  "2022-05-11","2022-06-10","2022-07-13","2022-08-10",
  "2022-09-13","2022-10-13","2022-11-10","2022-12-13",
  // 2023
  "2023-01-12","2023-02-14","2023-03-14","2023-04-12",
  "2023-05-10","2023-06-13","2023-07-12","2023-08-10",
  "2023-09-13","2023-10-12","2023-11-14","2023-12-12",
  // 2024
  "2024-01-11","2024-02-13","2024-03-12","2024-04-10",
  "2024-05-15","2024-06-12","2024-07-11","2024-08-14",
  "2024-09-11","2024-10-10","2024-11-13","2024-12-11",
  // 2025
  "2025-01-15","2025-02-12","2025-03-12","2025-04-10",
  ...CPI_NEW,
];

// PPI dates (released ~1-3 days after CPI, sometimes same week):
const PPI_DATES = [
  "2022-01-13","2022-02-15","2022-03-15","2022-04-13",
  "2022-05-12","2022-06-14","2022-07-14","2022-08-11",
  "2022-09-14","2022-10-12","2022-11-15","2022-12-09",
  "2023-01-18","2023-02-16","2023-03-15","2023-04-13",
  "2023-05-11","2023-06-14","2023-07-13","2023-08-11",
  "2023-09-14","2023-10-11","2023-11-15","2023-12-12",
  "2024-01-12","2024-02-09","2024-03-14","2024-04-11",
  "2024-05-14","2024-06-13","2024-07-12","2024-08-13",
  "2024-09-12","2024-10-11","2024-11-14","2024-12-12",
  "2025-01-14","2025-02-13","2025-03-13","2025-04-11",
  "2025-05-15","2025-06-12","2025-07-16","2025-08-14",
  "2025-09-11","2025-10-16","2025-11-13","2025-12-11",
  "2026-01-16","2026-02-13","2026-03-13","2026-04-11",
];

// NFP dates (first Friday, some shifted for holidays):
const NFP_NEW = [
  "2025-05-02","2025-06-06","2025-07-03","2025-08-01",
  "2025-09-05","2025-10-03","2025-11-07","2025-12-05",
  "2026-01-09","2026-02-06","2026-03-06","2026-04-03",
];

// Core PCE dates (end-of-month BEA release):
const CORE_PCE_NEW = [
  "2025-04-30","2025-05-30","2025-06-27","2025-07-25",
  "2025-08-29","2025-09-26","2025-10-31","2025-11-26",
  "2025-12-19","2026-01-30","2026-02-27","2026-03-27",
];

// GDP Advance (quarterly, end of following month):
const GDP_ADV_NEW = [
  "2025-04-30","2025-07-30","2025-10-30","2026-01-29",
];

// Retail Sales (Census Bureau, ~2nd week of following month):
const RETAIL_DATES = [
  "2022-01-14","2022-02-16","2022-03-16","2022-04-14",
  "2022-05-17","2022-06-15","2022-07-15","2022-08-17",
  "2022-09-15","2022-10-14","2022-11-16","2022-12-15",
  "2023-01-18","2023-02-15","2023-03-15","2023-04-14",
  "2023-05-12","2023-06-15","2023-07-14","2023-08-15",
  "2023-09-15","2023-10-17","2023-11-15","2023-12-15",
  "2024-01-17","2024-02-15","2024-03-15","2024-04-15",
  "2024-05-15","2024-06-18","2024-07-16","2024-08-15",
  "2024-09-17","2024-10-17","2024-11-15","2024-12-17",
  "2025-01-16","2025-02-14","2025-03-17","2025-04-16",
  "2025-05-15","2025-06-17","2025-07-17","2025-08-15",
  "2025-09-12","2025-10-16","2025-11-14","2025-12-16",
  "2026-01-16","2026-02-13","2026-03-17","2026-04-16",
];

// ─── Build master event list ──────────────────────────────────────────────────

// EDT months (Mar–Nov): 8:30 AM ET = 12:30 UTC
// EST months (Nov–Mar): 8:30 AM ET = 13:30 UTC
function releaseTime(dateStr) {
  const [y, m] = dateStr.split("-").map(Number);
  const isEDT = m >= 3 && m <= 11;
  return `${dateStr}T${isEDT ? "12" : "13"}:30:00.000Z`;
}

function mkEvent(dateStr, eventName, category, unit) {
  return {
    date: new Date(releaseTime(dateStr)),
    eventName,
    category,
    unit,
    actual:     null,
    forecast:   null,
    previous:   null,
    surprise:   null,
    btcPreMove: null,
    spxPreMove: null,
    btcT5m: null, btcT15m: null, btcT30m: null,
    btcT1h: null, btcT4h: null, btcT24h: null, btcT48h: null,
    spxT5m: null, spxT15m: null, spxT30m: null,
    spxT1h: null, spxT4h: null, spxT24h: null, spxT48h: null,
    notes: null,
  };
}

const ALL_EVENTS = [
  ...CPI_ALL.map(d => mkEvent(d, "CPI", "Inflation", "%")),
  ...CPI_ALL.map(d => mkEvent(d, "Core CPI", "Inflation", "%")),
  ...PPI_DATES.map(d => mkEvent(d, "PPI", "Inflation", "%")),
  ...NFP_NEW.map(d => mkEvent(d, "NFP", "Labor", "K")),
  ...CORE_PCE_NEW.map(d => mkEvent(d, "Core PCE", "Inflation", "%")),
  ...GDP_ADV_NEW.map(d => mkEvent(d, "GDP Advance", "Growth", "%")),
  ...RETAIL_DATES.map(d => mkEvent(d, "Retail Sales", "Growth", "%")),
];

// ─── CoinGecko BTC daily prices ───────────────────────────────────────────────

async function fetchBTCHistory() {
  console.log("Fetching BTC-USD daily price history from Yahoo Finance…");
  // Fetch 2020-01-01 → today
  const p1 = Math.floor(new Date("2020-01-01").getTime() / 1000);
  const p2 = Math.floor(Date.now() / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/BTC-USD` +
    `?period1=${p1}&period2=${p2}&interval=1d&includePrePost=false`;
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error(`Yahoo Finance HTTP ${r.status}`);
  const j = await r.json();
  const res = j?.chart?.result?.[0];
  if (!res) throw new Error("No data in Yahoo Finance response");

  const timestamps = res.timestamp;
  const closes     = res.indicators?.quote?.[0]?.close;
  if (!timestamps?.length || !closes?.length) throw new Error("Empty price data");

  const map = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    if (closes[i] == null) continue;
    const key = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
    map.set(key, closes[i]);
  }
  console.log(`  ✓ ${map.size} days of BTC price data`);
  return map;
}

function computeReactions(priceMap, dateStr) {
  const p0 = priceMap.get(dateStr);
  if (!p0) return null;

  const d1 = new Date(dateStr);
  d1.setUTCDate(d1.getUTCDate() + 1);
  const p24 = priceMap.get(d1.toISOString().slice(0, 10));

  const d2 = new Date(dateStr);
  d2.setUTCDate(d2.getUTCDate() + 2);
  const p48 = priceMap.get(d2.toISOString().slice(0, 10));

  return {
    btcT24h: p24 != null ? ((p24 - p0) / p0) * 100 : null,
    btcT48h: p48 != null ? ((p48 - p0) / p0) * 100 : null,
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  // Step 1: Fetch BTC price history
  const priceMap = await fetchBTCHistory();
  await sleep(2000); // CoinGecko rate limit courtesy

  // Step 2: Insert missing events
  console.log(`\nInserting missing events…`);
  let inserted = 0, skipped = 0;
  for (const ev of ALL_EVENTS) {
    const dateStr = ev.date.toISOString().slice(0, 10);
    const exists = await prisma.macroEvent.findFirst({
      where: { eventName: ev.eventName, date: ev.date },
    });
    if (exists) { skipped++; continue; }

    // Add BTC reactions immediately
    const reactions = computeReactions(priceMap, dateStr);
    if (reactions) {
      ev.btcT24h = reactions.btcT24h;
      ev.btcT48h = reactions.btcT48h;
    }

    await prisma.macroEvent.create({ data: ev });
    inserted++;
  }
  console.log(`  Inserted: ${inserted} | Skipped (already exist): ${skipped}`);

  // Step 3: Update ALL existing events with null btcT48h
  console.log(`\nUpdating existing events with missing BTC reactions…`);
  const nullEvents = await prisma.macroEvent.findMany({
    where: { btcT48h: null, eventName: { not: "FOMC Rate Decision" } },
    select: { id: true, date: true, eventName: true },
    orderBy: { date: "asc" },
  });
  console.log(`  Found ${nullEvents.length} events with null btcT48h`);

  let updated = 0;
  for (const ev of nullEvents) {
    const dateStr = ev.date.toISOString().slice(0, 10);
    const reactions = computeReactions(priceMap, dateStr);
    if (!reactions?.btcT48h) continue;
    await prisma.macroEvent.update({
      where: { id: ev.id },
      data: { btcT24h: reactions.btcT24h, btcT48h: reactions.btcT48h },
    });
    updated++;
  }
  console.log(`  Updated btcT48h for ${updated} events`);

  // Final summary
  const counts = await prisma.macroEvent.groupBy({
    by: ["eventName"],
    _count: true,
    orderBy: { eventName: "asc" },
  });
  console.log(`\n── Final DB state ─────────────────────────────`);
  for (const c of counts) console.log(`  ${c.eventName.padEnd(25)} n=${c._count}`);

  await prisma.$disconnect();
}

main().catch(err => { console.error(err); prisma.$disconnect(); process.exit(1); });
