import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { TradeForm } from "@/components/trades/trade-form";

async function getTrade(id: string) {
  const trade = await prisma.trade.findUnique({
    where: { id },
    include: { setup: true, images: true },
  });

  if (!trade) return null;

  return {
    id: trade.id,
    ticker: trade.ticker,
    date: trade.date,
    setupId: trade.setupId || undefined,
    session: trade.session as "RTH" | "ETH Asia" | "ETH London" | "Week-ends",
    direction: trade.direction as "Long" | "Short",
    entryPrice: trade.entryPrice || undefined,
    exitPrice: trade.exitPrice || undefined,
    stopLoss: trade.stopLoss || undefined,
    takeProfit: trade.takeProfit || undefined,
    positionSize: trade.positionSize || undefined,
    entryTime: trade.entryTime || undefined,
    exitTime: trade.exitTime || undefined,
    emotions: JSON.parse(trade.emotions) as string[],
    issues: (() => { try { return JSON.parse(trade.issues); } catch { return []; } })() as string[],
    issueEmotions: (() => { try { return JSON.parse(trade.issueEmotions); } catch { return []; } })() as string[],
    commentsBefore: trade.commentsBefore || undefined,
    commentsDuring: trade.commentsDuring || undefined,
    commentsAfter: trade.commentsAfter || undefined,
    pros: trade.pros || undefined,
    cons: trade.cons || undefined,
    plannedRR: trade.plannedRR || undefined,
    realizedRR: trade.realizedRR || undefined,
    result: trade.result as "Win" | "Loss" | "Breakeven" | "Ongoing" | undefined,
    takeProfit2: trade.takeProfit2 || undefined,
    takeProfit3: trade.takeProfit3 || undefined,
    maePrice: trade.maePrice || undefined,
    mfePrice: trade.mfePrice || undefined,
    regime: (trade.regime as "Trending" | "Range Bound") || undefined,
    trendAlignment: (trade.trendAlignment as "With Trend" | "Against Trend") || undefined,
    positionSizeCorrect: trade.positionSizeCorrect ?? true,
    setupType: trade.setupType || undefined,
    triggers: (() => { try { return JSON.parse(trade.triggers || "[]"); } catch { return []; } })() as string[],
    locations: (() => { try { const v = JSON.parse(trade.location || "[]"); return Array.isArray(v) ? v : []; } catch { return trade.location ? [trade.location] : []; } })() as string[],
    images: trade.images.map(img => ({
      ...img,
      timeframe: img.timeframe || undefined,
    })),
  };
}

export default async function EditTradePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const trade = await getTrade(id);

  if (!trade) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Trade</h1>
        <p className="text-muted-foreground">
          Update trade details for {trade.ticker}
        </p>
      </div>

      <TradeForm initialData={trade} />
    </div>
  );
}
