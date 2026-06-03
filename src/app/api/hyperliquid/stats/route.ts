import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    // Get all Hyperliquid trades with MAE/MFE data
    const trades = await prisma.trade.findMany({
      where: {
        portfolio: "hyperliquid",
      },
      select: {
        id: true,
        direction: true,
        entryPrice: true,
        exitPrice: true,
        maePrice: true,
        mfePrice: true,
        pnlDollar: true,
      },
    });

    // Filter trades with MAE data
    const tradesWithMAE = trades.filter(
      (t) => t.maePrice !== null && t.entryPrice !== null && t.direction
    );

    // Filter trades with MFE data
    const tradesWithMFE = trades.filter(
      (t) => t.mfePrice !== null && t.entryPrice !== null && t.direction
    );

    // Calculate MAE in percentage
    const calculateMAEPercent = (trade: typeof trades[0]) => {
      if (!trade.maePrice || !trade.entryPrice) return 0;
      if (trade.direction === "Long") {
        // MAE for Long = how far price went against us (entry - lowest) / entry * 100
        return ((trade.entryPrice - trade.maePrice) / trade.entryPrice) * 100;
      } else {
        // MAE for Short = how far price went against us (highest - entry) / entry * 100
        return ((trade.maePrice - trade.entryPrice) / trade.entryPrice) * 100;
      }
    };

    // Calculate MFE in percentage
    const calculateMFEPercent = (trade: typeof trades[0]) => {
      if (!trade.mfePrice || !trade.entryPrice) return 0;
      if (trade.direction === "Long") {
        // MFE for Long = how far price went in our favor (highest - entry) / entry * 100
        return ((trade.mfePrice - trade.entryPrice) / trade.entryPrice) * 100;
      } else {
        // MFE for Short = how far price went in our favor (entry - lowest) / entry * 100
        return ((trade.entryPrice - trade.mfePrice) / trade.entryPrice) * 100;
      }
    };

    const avgMAEPercent =
      tradesWithMAE.length > 0
        ? tradesWithMAE.reduce((sum, t) => sum + calculateMAEPercent(t), 0) /
          tradesWithMAE.length
        : 0;

    const avgMFEPercent =
      tradesWithMFE.length > 0
        ? tradesWithMFE.reduce((sum, t) => sum + calculateMFEPercent(t), 0) /
          tradesWithMFE.length
        : 0;

    return NextResponse.json({
      avgMAEPercent,
      avgMFEPercent,
      tradesWithMAECount: tradesWithMAE.length,
      tradesWithMFECount: tradesWithMFE.length,
      totalTrades: trades.length,
    });
  } catch (error) {
    console.error("Error fetching Hyperliquid stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}
