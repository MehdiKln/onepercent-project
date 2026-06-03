import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { fetchBlofinPositionsHistory, BlofinCredentials } from "@/lib/blofin";
import { getDayOfWeek, determineResult } from "@/lib/calculations";

function extractCoin(instId: string): string {
  return instId.split("-")[0];
}

export async function POST(request: NextRequest) {
  let positions: Awaited<ReturnType<typeof fetchBlofinPositionsHistory>> = [];
  try {
    // Accept credentials from request body (fallback to env vars in lib)
    const body = await request.json().catch(() => ({}));
    const creds: BlofinCredentials | undefined =
      body.apiKey && body.apiSecret && body.passphrase
        ? { apiKey: body.apiKey, apiSecret: body.apiSecret, passphrase: body.passphrase }
        : undefined;

    positions = await fetchBlofinPositionsHistory(creds);

    if (!positions || positions.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No trades found",
        imported: 0,
        skipped: 0,
      });
    }

    let imported = 0;
    let skipped = 0;

    for (const pos of positions) {
      const externalId = `bf_${pos.historyId}`;

      // Check if already imported
      const existing = await prisma.trade.findUnique({
        where: { externalId },
      });

      if (existing) {
        skipped++;
        continue;
      }

      const coin = extractCoin(pos.instId);
      // Determine direction: positionSide can be "net" in one-way mode
      let direction: "Long" | "Short";
      if (pos.positionSide === "long") {
        direction = "Long";
      } else if (pos.positionSide === "short") {
        direction = "Short";
      } else {
        const open = parseFloat(pos.openAveragePrice);
        const close = parseFloat(pos.closeAveragePrice);
        const pnl = parseFloat(pos.realizedPnl);
        direction = (close > open) === (pnl >= 0) ? "Long" : "Short";
      }
      const entryPrice = parseFloat(pos.openAveragePrice);
      const exitPrice = parseFloat(pos.closeAveragePrice);
      const size = parseFloat(pos.closePositions);
      const pnl = parseFloat(pos.realizedPnl);
      const fee = parseFloat(pos.fee || "0");
      const entryTime = new Date(parseInt(pos.createTime));
      const exitTime = new Date(parseInt(pos.updateTime));
      const duration = Math.round((exitTime.getTime() - entryTime.getTime()) / (1000 * 60));

      await prisma.trade.create({
        data: {
          portfolio: "blofin",
          ticker: coin,
          date: entryTime,
          dayOfWeek: getDayOfWeek(entryTime),
          session: "RTH",
          direction,
          entryPrice,
          exitPrice,
          positionSize: size,
          pnlDollar: pnl,
          pnlPercent: entryPrice > 0
            ? ((exitPrice - entryPrice) / entryPrice) * 100 * (direction === "Long" ? 1 : -1)
            : 0,
          result: determineResult(pnl),
          entryTime,
          exitTime,
          duration,
          emotions: "[]",
          externalId,
          funding: fee * -1,
        },
      });

      imported++;
    }

    return NextResponse.json({
      success: true,
      message: "Import complete",
      imported,
      skipped,
      total: positions.length,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("Error syncing Blofin trades:", errMsg);
    return NextResponse.json(
      { error: "Failed to sync trades", details: errMsg, sample: (positions as any)?.[0] || null },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const blofinTrades = await prisma.trade.count({
      where: { portfolio: "blofin" },
    });

    const lastSync = await prisma.trade.findFirst({
      where: { portfolio: "blofin" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    return NextResponse.json({
      totalTrades: blofinTrades,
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
    const result = await prisma.trade.deleteMany({
      where: { portfolio: "blofin" },
    });

    return NextResponse.json({
      success: true,
      deleted: result.count,
      message: `Deleted ${result.count} Blofin trades`,
    });
  } catch (error) {
    console.error("Error deleting Blofin trades:", error);
    return NextResponse.json(
      { error: "Failed to delete trades", details: String(error) },
      { status: 500 }
    );
  }
}
