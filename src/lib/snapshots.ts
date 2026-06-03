import prisma from "@/lib/prisma";

const MIN_INTERVAL_MS = 60_000; // 1 minute rate-limit per exchange

/**
 * Save a portfolio snapshot for the given exchange. Rate-limited to once per minute
 * per exchange. Failures are swallowed (fire-and-forget from API routes).
 */
export async function saveSnapshot(input: {
  exchange: "hyperliquid" | "blofin";
  accountValue: number;
  unrealizedPnl: number;
  marginUsed: number;
}) {
  try {
    if (
      input.accountValue === 0 &&
      input.unrealizedPnl === 0 &&
      input.marginUsed === 0
    ) {
      return; // skip empty
    }
    const latest = await prisma.portfolioSnapshot.findFirst({
      where: { exchange: input.exchange },
      orderBy: { ts: "desc" },
    });
    const now = new Date();
    if (latest && now.getTime() - latest.ts.getTime() < MIN_INTERVAL_MS) {
      return;
    }
    await prisma.portfolioSnapshot.create({
      data: {
        exchange: input.exchange,
        ts: now,
        accountValue: input.accountValue,
        unrealizedPnl: input.unrealizedPnl,
        marginUsed: input.marginUsed,
      },
    });
  } catch (error) {
    console.error(`Snapshot save failed (${input.exchange}):`, error);
  }
}
