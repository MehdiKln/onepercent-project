import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { fetchUserFills, groupFillsIntoTrades } from "@/lib/hyperliquid";
import { getDayOfWeek, determineResult } from "@/lib/calculations";

const DEFAULT_WALLET = "";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const wallet = body.wallet || DEFAULT_WALLET;

    // Fetch fills from Hyperliquid
    const fills = await fetchUserFills(wallet);

    if (!fills || fills.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No trades found",
        imported: 0,
        skipped: 0,
      });
    }

    // Group fills into trades
    const trades = groupFillsIntoTrades(fills);

    let imported = 0;
    let skipped = 0;

    for (const trade of trades) {
      // Create a unique external ID for this trade
      const externalId = `hl_${trade.coin}_${trade.entryTime}_${trade.exitTime}`;

      // Check if already imported
      const existing = await prisma.trade.findUnique({
        where: { externalId },
      });

      if (existing) {
        skipped++;
        continue;
      }

      const tradeDate = new Date(trade.entryTime);
      const exitDate = new Date(trade.exitTime);

      // Calculate duration in minutes
      const duration = Math.round((trade.exitTime - trade.entryTime) / (1000 * 60));

      // Create the trade
      await prisma.trade.create({
        data: {
          portfolio: "hyperliquid",
          ticker: trade.coin,
          date: tradeDate,
          dayOfWeek: getDayOfWeek(tradeDate),
          session: "RTH", // Default, user can update
          direction: trade.direction,
          entryPrice: trade.entryPrice,
          exitPrice: trade.exitPrice,
          positionSize: trade.size,
          pnlDollar: trade.pnl,
          pnlPercent: ((trade.exitPrice - trade.entryPrice) / trade.entryPrice) * 100 * (trade.direction === "Long" ? 1 : -1),
          result: determineResult(trade.pnl),
          entryTime: tradeDate,
          exitTime: exitDate,
          duration,
          emotions: "[]",
          externalId,
          funding: trade.fees * -1,
        },
      });

      imported++;
    }

    return NextResponse.json({
      success: true,
      message: `Import complete`,
      imported,
      skipped,
      total: trades.length,
    });
  } catch (error) {
    console.error("Error syncing Hyperliquid trades:", error);
    return NextResponse.json(
      { error: "Failed to sync trades", details: String(error) },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    // Return sync status
    const hyperliquidTrades = await prisma.trade.count({
      where: { portfolio: "hyperliquid" },
    });

    const lastSync = await prisma.trade.findFirst({
      where: { portfolio: "hyperliquid" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    return NextResponse.json({
      totalTrades: hyperliquidTrades,
      lastSync: lastSync?.createdAt || null,
    });
  } catch (error) {
    console.error("Error getting sync status:", error);
    return NextResponse.json(
      { error: "Failed to get sync status" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    // Delete all Hyperliquid trades
    const result = await prisma.trade.deleteMany({
      where: { portfolio: "hyperliquid" },
    });

    return NextResponse.json({
      success: true,
      deleted: result.count,
      message: `Deleted ${result.count} Hyperliquid trades`,
    });
  } catch (error) {
    console.error("Error deleting Hyperliquid trades:", error);
    return NextResponse.json(
      { error: "Failed to delete trades", details: String(error) },
      { status: 500 }
    );
  }
}
