/**
 * One-time script to add missing Blofin trades (Feb 25-28, 2026)
 * that are not returned by the positions-history API.
 *
 * Run with: npx tsx scripts/seed-missing-blofin.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function getDayOfWeek(date: Date): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][date.getDay()];
}

function determineResult(pnl: number): string {
  if (pnl > 0) return "Win";
  if (pnl < 0) return "Loss";
  return "Breakeven";
}

const missingTrades = [
  {
    externalId: "bf_manual_20260225_1",
    entryTime: new Date("2026-02-25T18:48:03Z"),
    exitTime:  new Date("2026-02-25T19:37:58Z"),
    direction: "Short" as const,
    entryPrice: 68881.1,
    exitPrice:  69465.2,
    positionSize: 0.0778,
    pnlDollar: -57.88,
  },
  {
    externalId: "bf_manual_20260225_2",
    entryTime: new Date("2026-02-25T19:47:04Z"),
    exitTime:  new Date("2026-02-25T22:35:13Z"),
    direction: "Short" as const,
    entryPrice: 69292.2,
    exitPrice:  69282.9,
    positionSize: 0.0697,
    pnlDollar: -4.18,
  },
  {
    externalId: "bf_manual_20260225_3",
    entryTime: new Date("2026-02-25T22:42:23Z"),
    exitTime:  new Date("2026-02-27T07:42:15Z"),
    direction: "Short" as const,
    entryPrice: 69248.5,
    exitPrice:  67740.0,
    positionSize: 0.0681,
    pnlDollar: 98.06,
  },
  {
    externalId: "bf_manual_20260227_1",
    entryTime: new Date("2026-02-27T09:48:36Z"),
    exitTime:  new Date("2026-02-27T10:51:14Z"),
    direction: "Long" as const,
    entryPrice: 67961.1,
    exitPrice:  67317.2,
    positionSize: 0.0689,
    pnlDollar: -45.32,
  },
  {
    externalId: "bf_manual_20260227_2",
    entryTime: new Date("2026-02-27T11:03:08Z"),
    exitTime:  new Date("2026-02-28T21:20:59Z"),
    direction: "Short" as const,
    entryPrice: 67239.8,
    exitPrice:  66846.2,
    positionSize: 0.0911,
    pnlDollar: 29.72,
  },
  {
    externalId: "bf_manual_20260228_1",
    entryTime: new Date("2026-02-28T21:20:59Z"),
    exitTime:  new Date("2026-02-28T21:33:05Z"),
    direction: "Long" as const,
    entryPrice: 66843.8,
    exitPrice:  66691.4,
    positionSize: 0.0911,
    pnlDollar: -19.96,
  },
];

async function main() {
  let added = 0;
  let skipped = 0;

  for (const t of missingTrades) {
    const existing = await prisma.trade.findUnique({ where: { externalId: t.externalId } });
    if (existing) { skipped++; continue; }

    const duration = Math.round((t.exitTime.getTime() - t.entryTime.getTime()) / (1000 * 60));
    const pnlPercent = ((t.exitPrice - t.entryPrice) / t.entryPrice) * 100 * (t.direction === "Long" ? 1 : -1);

    await prisma.trade.create({
      data: {
        portfolio:    "blofin",
        ticker:       "BTC",
        date:         t.entryTime,
        dayOfWeek:    getDayOfWeek(t.entryTime),
        session:      "RTH",
        direction:    t.direction,
        entryPrice:   t.entryPrice,
        exitPrice:    t.exitPrice,
        positionSize: t.positionSize,
        pnlDollar:    t.pnlDollar,
        pnlPercent,
        result:       determineResult(t.pnlDollar),
        entryTime:    t.entryTime,
        exitTime:     t.exitTime,
        duration,
        emotions:     "[]",
        externalId:   t.externalId,
      },
    });
    added++;
    console.log(`Added: ${t.externalId} | ${t.direction} | PnL: ${t.pnlDollar}`);
  }

  console.log(`\nDone — added: ${added}, skipped (already exist): ${skipped}`);
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
