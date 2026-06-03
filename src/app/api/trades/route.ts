import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  calculatePnlDollar,
  calculatePnlPercent,
  calculateRealizedRR,
  calculateDuration,
  determineResult,
  getDayOfWeek,
} from "@/lib/calculations";
import { autoFetchMAEMFE } from "@/lib/hyperliquid";
import type { Direction } from "@/types";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const portfolio = searchParams.get("portfolio");
  const setupId = searchParams.get("setupId");
  const session = searchParams.get("session");
  const direction = searchParams.get("direction");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  const where: Record<string, unknown> = {};

  if (portfolio) where.portfolio = portfolio;
  if (setupId) where.setupId = setupId;
  if (session) where.session = session;
  if (direction) where.direction = direction;
  if (startDate || endDate) {
    where.date = {};
    if (startDate) (where.date as Record<string, Date>).gte = new Date(startDate);
    if (endDate) (where.date as Record<string, Date>).lte = new Date(endDate);
  }

  try {
    const trades = await prisma.trade.findMany({
      where,
      include: { setup: true, images: true },
      orderBy: { date: "desc" },
    });
    return NextResponse.json(trades);
  } catch (error) {
    console.error("[GET /api/trades] error:", error);
    return NextResponse.json({ error: "Failed to fetch trades", detail: String(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      ticker,
      date,
      setupId,
      session,
      direction,
      entryPrice,
      exitPrice,
      stopLoss,
      takeProfit,
      takeProfit2,
      takeProfit3,
      positionSize,
      maePrice,
      mfePrice,
      entryTime,
      exitTime,
      emotions,
      issues,
      issueEmotions,
      commentsBefore,
      commentsDuring,
      commentsAfter,
      pros,
      cons,
      plannedRR,
      realizedRR: manualRealizedRR,
      result: manualResult,
      exchange,
      setupType,
      location,
      locations,
      triggers,
      regime,
      trendAlignment,
      positionSizeCorrect,
    } = body;

    // Calculate derived fields
    const tradeDate = new Date(date);
    const dayOfWeek = getDayOfWeek(tradeDate);

    let pnlDollar: number | null = null;
    let pnlPercent: number | null = null;
    let realizedRR: number | null = null;
    let duration: number | null = null;
    let result: string | null = null;

    // If manual result is provided, use it
    if (manualResult) {
      result = manualResult;
    }

    // If manual RR is provided, use it
    if (manualRealizedRR !== undefined && manualRealizedRR !== null && !isNaN(manualRealizedRR)) {
      realizedRR = manualRealizedRR;
      // Auto-determine result from RR if not manually set (and not Ongoing)
      if (!result || result === "Ongoing") {
        // Don't override Ongoing status based on RR
        if (result !== "Ongoing") {
          if (manualRealizedRR > 0) {
            result = "Win";
          } else if (manualRealizedRR < 0) {
            result = "Loss";
          } else {
            result = "Breakeven";
          }
        }
      }
    }

    // Calculate from prices if available and no manual RR
    if (exitPrice !== undefined && exitPrice !== null && entryPrice) {
      if (positionSize) {
        pnlDollar = calculatePnlDollar(
          entryPrice,
          exitPrice,
          positionSize,
          direction as Direction
        );
      }
      pnlPercent = calculatePnlPercent(entryPrice, exitPrice, direction as Direction);

      // Only calculate result from prices if not manually set
      if (!result && pnlDollar !== null) {
        result = determineResult(pnlDollar);
      }

      // Only calculate RR from prices if not manually set
      if (realizedRR === null && stopLoss) {
        realizedRR = calculateRealizedRR(
          entryPrice,
          exitPrice,
          stopLoss,
          direction as Direction
        );
      }
    }

    if (entryTime && exitTime) {
      duration = calculateDuration(new Date(entryTime), new Date(exitTime));
    }

    // Auto-fetch MAE/MFE from exchange candles if not provided
    let finalMaePrice = maePrice || null;
    let finalMfePrice = mfePrice || null;

    if (!maePrice && !mfePrice && entryTime && exitTime && entryPrice && direction) {
      try {
        const autoMAEMFE = await autoFetchMAEMFE(
          ticker,
          direction,
          entryPrice,
          new Date(entryTime),
          new Date(exitTime),
          exchange
        );
        if (autoMAEMFE) {
          finalMaePrice = autoMAEMFE.maePrice;
          finalMfePrice = autoMAEMFE.mfePrice;
        }
      } catch (error) {
        console.error("Error auto-fetching MAE/MFE:", error);
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const trade = await (prisma.trade.create as any)({
      data: {
        portfolio: "manual",
        ticker,
        date: tradeDate,
        dayOfWeek,
        setupId: setupId || null,
        session,
        direction,
        entryPrice: entryPrice || 0,
        exitPrice: exitPrice || null,
        stopLoss: stopLoss || null,
        takeProfit: takeProfit || null,
        takeProfit2: takeProfit2 || null,
        takeProfit3: takeProfit3 || null,
        positionSize: positionSize || 1,
        maePrice: finalMaePrice,
        mfePrice: finalMfePrice,
        pnlDollar,
        pnlPercent,
        plannedRR: plannedRR || null,
        realizedRR,
        entryTime: entryTime ? new Date(entryTime) : null,
        exitTime: exitTime ? new Date(exitTime) : null,
        duration,
        result,
        emotions: JSON.stringify(emotions || []),
        issues: JSON.stringify(issues || []),
        issueEmotions: JSON.stringify(issueEmotions || []),
        commentsBefore: commentsBefore || null,
        commentsDuring: commentsDuring || null,
        commentsAfter: commentsAfter || null,
        pros: pros || null,
        cons: cons || null,
        setupType: setupType || null,
        location: Array.isArray(locations) ? JSON.stringify(locations) : (location || null),
        triggers: Array.isArray(triggers) ? JSON.stringify(triggers) : (triggers || "[]"),
        regime: regime || null,
        trendAlignment: trendAlignment || null,
        positionSizeCorrect: positionSizeCorrect !== undefined ? positionSizeCorrect : true,
      },
      include: { setup: true, images: true },
    });

    return NextResponse.json(trade, { status: 201 });
  } catch (error) {
    console.error("Error creating trade:", error);
    return NextResponse.json(
      { error: "Failed to create trade" },
      { status: 500 }
    );
  }
}
