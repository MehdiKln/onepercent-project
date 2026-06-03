import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const VALID_EXCHANGES = new Set(["hyperliquid", "blofin"]);
const MIN_INTERVAL_MS = 60_000; // 1 minute rate-limit per exchange

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { exchange, accountValue, unrealizedPnl, marginUsed } = body;

    if (!exchange || !VALID_EXCHANGES.has(exchange)) {
      return NextResponse.json({ error: "Invalid exchange" }, { status: 400 });
    }
    if (
      typeof accountValue !== "number" ||
      typeof unrealizedPnl !== "number" ||
      typeof marginUsed !== "number"
    ) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    // Reject obvious empty states (zeros across the board) — happens when API call failed
    if (accountValue === 0 && unrealizedPnl === 0 && marginUsed === 0) {
      return NextResponse.json({ skipped: true, reason: "empty" });
    }

    // Rate-limit: skip if the latest snapshot for this exchange is within MIN_INTERVAL_MS
    const latest = await prisma.portfolioSnapshot.findFirst({
      where: { exchange },
      orderBy: { ts: "desc" },
    });
    const now = new Date();
    if (latest && now.getTime() - latest.ts.getTime() < MIN_INTERVAL_MS) {
      return NextResponse.json({ skipped: true, reason: "rate-limited" });
    }

    const snapshot = await prisma.portfolioSnapshot.create({
      data: {
        exchange,
        ts: now,
        accountValue,
        unrealizedPnl,
        marginUsed,
      },
    });

    return NextResponse.json({ saved: true, id: snapshot.id });
  } catch (error) {
    console.error("Error saving snapshot:", error);
    return NextResponse.json(
      { error: "Failed to save snapshot", details: String(error) },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const exchange = sp.get("exchange");
    const fromParam = sp.get("from"); // ISO date or ms timestamp
    const toParam = sp.get("to");

    const where: Record<string, unknown> = {};
    if (exchange) {
      if (!VALID_EXCHANGES.has(exchange)) {
        return NextResponse.json({ error: "Invalid exchange" }, { status: 400 });
      }
      where.exchange = exchange;
    }

    if (fromParam || toParam) {
      const tsFilter: Record<string, Date> = {};
      if (fromParam) {
        const from = isNaN(Number(fromParam)) ? new Date(fromParam) : new Date(Number(fromParam));
        if (!isNaN(from.getTime())) tsFilter.gte = from;
      }
      if (toParam) {
        const to = isNaN(Number(toParam)) ? new Date(toParam) : new Date(Number(toParam));
        if (!isNaN(to.getTime())) tsFilter.lte = to;
      }
      if (Object.keys(tsFilter).length > 0) where.ts = tsFilter;
    }

    const snapshots = await prisma.portfolioSnapshot.findMany({
      where,
      orderBy: { ts: "asc" },
      select: {
        exchange: true,
        ts: true,
        accountValue: true,
        unrealizedPnl: true,
        marginUsed: true,
      },
    });

    return NextResponse.json(snapshots);
  } catch (error) {
    console.error("Error reading snapshots:", error);
    return NextResponse.json(
      { error: "Failed to read snapshots", details: String(error) },
      { status: 500 }
    );
  }
}
