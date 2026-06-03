// scripts/update-fomc-apr2026.mjs
// Run: node scripts/update-fomc-apr2026.mjs
//
// Updates the April 29, 2026 FOMC entry from "pending" to final:
// - Hold at 3.375% (8-4 vote, 100% priced in)
// - BTC measured from FOMC candle (18:00 UTC Apr 29) → 18:00 UTC May 1 → btcT48h = +3.17%

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const target = new Date("2026-04-29T18:00:00.000Z");

  const event = await prisma.macroEvent.findFirst({
    where: { eventName: "FOMC Rate Decision", date: target },
  });

  if (!event) {
    console.error("❌  April 29, 2026 FOMC entry not found in DB.");
    return;
  }

  await prisma.macroEvent.update({
    where: { id: event.id },
    data: {
      actual:   3.375,
      surprise: "inline",
      btcT48h:  3.17,
    },
  });

  console.log(`✓  Updated FOMC Apr 29, 2026 (id: ${event.id})`);
  console.log(`   actual=3.375%  surprise=inline  btcT48h=+3.17%`);

  await prisma.$disconnect();
}

main().catch(err => { console.error(err); prisma.$disconnect(); process.exit(1); });
