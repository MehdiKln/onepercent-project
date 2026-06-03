// scripts/fix-fomc-2025.mjs
// Run: node scripts/fix-fomc-2025.mjs
//
// 1. Updates Jan/Mar 2025 FOMC btcT48h to match Breakout infographic
// 2. Adds all missing FOMC meetings from May 2025 → March 2026
// 3. Adds pending Apr 29, 2026 FOMC (today, Hold expected)

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ── FOMC rate trajectory ──────────────────────────────────────────────────────
// Source: Breakout infographic (Updated April 2026)
// btcT48h = BTC % change 48h after announcement
//
// Note: FOMC times stored as 2PM ET (18:00 UTC EDT / 19:00 UTC EST)
// EDT months (Mar–Nov): UTC-4 → 14:00 ET = 18:00 UTC
// EST months (Nov–Mar): UTC-5 → 14:00 ET = 19:00 UTC

const UPDATES = [
  // Fix existing entries (btcT48h was wrong in seed data)
  { id: "cmojs4y530015bqzqdd18j69g", btcT48h: -27.0 },  // Jan 29, 2025 Hold
  { id: "cmojs4zdd0016bqzqpreqrxol", btcT48h: -14.0 },  // Mar 19, 2025 Hold
];

const NEW_EVENTS = [
  // ── 2025 ─────────────────────────────────────────────────────────────────
  {
    date:       new Date("2025-05-07T18:00:00.000Z"), // 2PM EDT
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     4.125,
    forecast:   4.375,   // expected hold → surprise cut
    previous:   4.375,
    surprise:   "cold",  // unexpected 25bps cut
    btcT48h:    15.0,    // outlier: only positive reaction in the cycle
  },
  {
    date:       new Date("2025-06-18T18:00:00.000Z"),
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     4.125,
    forecast:   4.125,
    previous:   4.125,
    surprise:   "inline",
    btcT48h:    -8.0,
  },
  {
    date:       new Date("2025-07-30T18:00:00.000Z"),
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     4.125,
    forecast:   4.125,
    previous:   4.125,
    surprise:   "inline",
    btcT48h:    -6.0,
  },
  {
    date:       new Date("2025-09-17T18:00:00.000Z"),
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     3.875,
    forecast:   4.125,   // cut was expected
    previous:   4.125,
    surprise:   "inline",
    btcT48h:    -7.0,
  },
  {
    date:       new Date("2025-10-29T18:00:00.000Z"),
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     3.625,
    forecast:   3.875,
    previous:   3.875,
    surprise:   "inline",
    btcT48h:    -29.0,   // largest sell-off in the cycle
  },
  {
    date:       new Date("2025-12-10T19:00:00.000Z"), // 2PM EST
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     3.375,
    forecast:   3.625,
    previous:   3.625,
    surprise:   "inline",
    btcT48h:    -9.0,
  },
  // ── 2026 ─────────────────────────────────────────────────────────────────
  {
    date:       new Date("2026-01-28T19:00:00.000Z"),
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     3.375,
    forecast:   3.375,
    previous:   3.375,
    surprise:   "inline",
    btcT48h:    -7.0,
  },
  {
    date:       new Date("2026-03-18T18:00:00.000Z"),
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     3.375,
    forecast:   3.375,
    previous:   3.375,
    surprise:   "inline",
    btcT48h:    -4.0,
  },
  // ── Pending: Apr 29, 2026 (today) ─────────────────────────────────────────
  {
    date:       new Date("2026-04-29T18:00:00.000Z"),
    eventName:  "FOMC Rate Decision",
    category:   "Monetary",
    unit:       "%",
    actual:     null,   // decision not yet released (or just happening)
    forecast:   3.375,  // expected hold
    previous:   3.375,
    surprise:   null,
    btcT48h:    null,   // pending
  },
];

async function main() {
  console.log("── Updating existing FOMC entries ──────────────────────────");
  for (const u of UPDATES) {
    await prisma.macroEvent.update({
      where: { id: u.id },
      data:  { btcT48h: u.btcT48h },
    });
    console.log(`  Updated ${u.id} → btcT48h=${u.btcT48h}`);
  }

  console.log("\n── Adding missing FOMC events ──────────────────────────────");
  for (const ev of NEW_EVENTS) {
    // Skip if already exists for that date
    const exists = await prisma.macroEvent.findFirst({
      where: { eventName: "FOMC Rate Decision", date: ev.date },
    });
    if (exists) {
      console.log(`  Already exists: ${ev.date.toISOString().slice(0,10)} — skipping`);
      continue;
    }
    const created = await prisma.macroEvent.create({ data: ev });
    const label = ev.btcT48h !== null
      ? `btcT48h=${ev.btcT48h > 0 ? "+" : ""}${ev.btcT48h}%`
      : "pending";
    console.log(`  Added ${ev.date.toISOString().slice(0,10)} FOMC  ${label}`);
  }

  const total = await prisma.macroEvent.count({ where: { eventName: "FOMC Rate Decision" } });
  console.log(`\n── Done. Total FOMC events in DB: ${total}`);
  await prisma.$disconnect();
}

main().catch(err => { console.error(err); prisma.$disconnect(); process.exit(1); });
