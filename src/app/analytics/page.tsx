import prisma from "@/lib/prisma";
import { StatisticsDashboard } from "@/components/statistics/statistics-dashboard";

async function getStatisticsData() {
  // Fetch only manually entered trades (playbook) for statistics
  const trades = await prisma.trade.findMany({
    where: { portfolio: "manual" },
    include: { setup: true },
    orderBy: { date: "asc" },
  });

  const setups = await prisma.setup.findMany();

  const tradesWithEmotions = trades.map((t) => ({
    ...t,
    emotions: JSON.parse(t.emotions) as string[],
  }));

  // Calculate RR-based stats
  const completedTrades = tradesWithEmotions.filter(t => t.result && t.realizedRR !== null);
  const completedTradesPnl = tradesWithEmotions.filter(t => t.result && t.pnlPercent !== null);
  const wins = completedTrades.filter(t => t.result === "Win");
  const losses = completedTrades.filter(t => t.result === "Loss");
  const winsPnl = completedTradesPnl.filter(t => t.result === "Win");
  const lossesPnl = completedTradesPnl.filter(t => t.result === "Loss");

  const winRate = completedTrades.length > 0 ? (wins.length / completedTrades.length) * 100 : 0;

  const avgWinRR = wins.length > 0
    ? wins.reduce((sum, t) => sum + (t.realizedRR || 0), 0) / wins.length
    : 0;
  const avgLossRR = losses.length > 0
    ? Math.abs(losses.reduce((sum, t) => sum + (t.realizedRR || 0), 0) / losses.length)
    : 0;

  const totalRR = completedTrades.reduce((sum, t) => sum + (t.realizedRR || 0), 0);
  const profitFactor = avgLossRR > 0 && losses.length > 0
    ? (wins.reduce((sum, t) => sum + (t.realizedRR || 0), 0)) / Math.abs(losses.reduce((sum, t) => sum + (t.realizedRR || 0), 0))
    : wins.length > 0 ? Infinity : 0;

  const avgWinPnl = winsPnl.length > 0
    ? winsPnl.reduce((sum, t) => sum + (t.pnlPercent || 0), 0) / winsPnl.length
    : 0;
  const avgLossPnl = lossesPnl.length > 0
    ? Math.abs(lossesPnl.reduce((sum, t) => sum + (t.pnlPercent || 0), 0) / lossesPnl.length)
    : 0;

  const totalPnl = completedTradesPnl.reduce((sum, t) => sum + (t.pnlPercent || 0), 0);
  const profitFactorPnl = avgLossPnl > 0 && lossesPnl.length > 0
    ? (winsPnl.reduce((sum, t) => sum + (t.pnlPercent || 0), 0)) / Math.abs(lossesPnl.reduce((sum, t) => sum + (t.pnlPercent || 0), 0))
    : winsPnl.length > 0 ? Infinity : 0;

  const completedTradesDollar = tradesWithEmotions.filter(t => t.result && t.pnlDollar !== null);
  const winsDollar = completedTradesDollar.filter(t => t.result === "Win");
  const lossesDollar = completedTradesDollar.filter(t => t.result === "Loss");
  const avgWinDollar = winsDollar.length > 0
    ? winsDollar.reduce((sum, t) => sum + (t.pnlDollar || 0), 0) / winsDollar.length
    : 0;
  const avgLossDollar = lossesDollar.length > 0
    ? Math.abs(lossesDollar.reduce((sum, t) => sum + (t.pnlDollar || 0), 0) / lossesDollar.length)
    : 0;
  const totalPnlDollar = completedTradesDollar.reduce((sum, t) => sum + (t.pnlDollar || 0), 0);
  const profitFactorDollar = avgLossDollar > 0 && lossesDollar.length > 0
    ? winsDollar.reduce((sum, t) => sum + (t.pnlDollar || 0), 0) / Math.abs(lossesDollar.reduce((sum, t) => sum + (t.pnlDollar || 0), 0))
    : winsDollar.length > 0 ? Infinity : 0;

  const winRateDecimal = completedTrades.length > 0 ? wins.length / completedTrades.length : 0;
  const lossRateDecimal = completedTrades.length > 0 ? losses.length / completedTrades.length : 0;
  const expectancy = (winRateDecimal * avgWinRR) - (lossRateDecimal * avgLossRR);
  const expectancyPnl = (winRateDecimal * avgWinPnl) - (lossRateDecimal * avgLossPnl);
  const winRateDecimalDollar = completedTradesDollar.length > 0 ? winsDollar.length / completedTradesDollar.length : 0;
  const lossRateDecimalDollar = completedTradesDollar.length > 0 ? lossesDollar.length / completedTradesDollar.length : 0;
  const expectancyDollar = (winRateDecimalDollar * avgWinDollar) - (lossRateDecimalDollar * avgLossDollar);

  const tradesWithMAE = tradesWithEmotions.filter(t =>
    t.maePrice !== null && t.entryPrice && t.stopLoss && t.direction
  );
  const tradesWithMFE = tradesWithEmotions.filter(t =>
    t.mfePrice !== null && t.entryPrice && t.stopLoss && t.direction
  );

  const calculateMAEinR = (trade: typeof tradesWithEmotions[0]) => {
    if (!trade.maePrice || !trade.entryPrice || !trade.stopLoss) return 0;
    const risk = Math.abs(trade.entryPrice - trade.stopLoss);
    if (risk === 0) return 0;
    return trade.direction === "Long"
      ? (trade.entryPrice - trade.maePrice) / risk
      : (trade.maePrice - trade.entryPrice) / risk;
  };

  const calculateMFEinR = (trade: typeof tradesWithEmotions[0]) => {
    if (!trade.mfePrice || !trade.entryPrice || !trade.stopLoss) return 0;
    const risk = Math.abs(trade.entryPrice - trade.stopLoss);
    if (risk === 0) return 0;
    return trade.direction === "Long"
      ? (trade.mfePrice - trade.entryPrice) / risk
      : (trade.entryPrice - trade.mfePrice) / risk;
  };

  const calculateMAEinPercent = (trade: typeof tradesWithEmotions[0]) => {
    if (!trade.maePrice || !trade.entryPrice) return 0;
    return trade.direction === "Long"
      ? ((trade.entryPrice - trade.maePrice) / trade.entryPrice) * 100
      : ((trade.maePrice - trade.entryPrice) / trade.entryPrice) * 100;
  };

  const calculateMFEinPercent = (trade: typeof tradesWithEmotions[0]) => {
    if (!trade.mfePrice || !trade.entryPrice) return 0;
    return trade.direction === "Long"
      ? ((trade.mfePrice - trade.entryPrice) / trade.entryPrice) * 100
      : ((trade.entryPrice - trade.mfePrice) / trade.entryPrice) * 100;
  };

  const calculateMAEinDollar = (trade: typeof tradesWithEmotions[0]) => {
    if (!trade.maePrice || !trade.entryPrice || !trade.positionSize) return 0;
    return trade.direction === "Long"
      ? (trade.entryPrice - trade.maePrice) * trade.positionSize
      : (trade.maePrice - trade.entryPrice) * trade.positionSize;
  };

  const calculateMFEinDollar = (trade: typeof tradesWithEmotions[0]) => {
    if (!trade.mfePrice || !trade.entryPrice || !trade.positionSize) return 0;
    return trade.direction === "Long"
      ? (trade.mfePrice - trade.entryPrice) * trade.positionSize
      : (trade.entryPrice - trade.mfePrice) * trade.positionSize;
  };

  const avgMAE = tradesWithMAE.length > 0
    ? tradesWithMAE.reduce((sum, t) => sum + calculateMAEinR(t), 0) / tradesWithMAE.length
    : 0;
  const avgMFE = tradesWithMFE.length > 0
    ? tradesWithMFE.reduce((sum, t) => sum + calculateMFEinR(t), 0) / tradesWithMFE.length
    : 0;
  const avgMAEPercent = tradesWithMAE.length > 0
    ? tradesWithMAE.reduce((sum, t) => sum + calculateMAEinPercent(t), 0) / tradesWithMAE.length
    : 0;
  const avgMFEPercent = tradesWithMFE.length > 0
    ? tradesWithMFE.reduce((sum, t) => sum + calculateMFEinPercent(t), 0) / tradesWithMFE.length
    : 0;
  const avgMAEDollar = tradesWithMAE.length > 0
    ? tradesWithMAE.reduce((sum, t) => sum + calculateMAEinDollar(t), 0) / tradesWithMAE.length
    : 0;
  const avgMFEDollar = tradesWithMFE.length > 0
    ? tradesWithMFE.reduce((sum, t) => sum + calculateMFEinDollar(t), 0) / tradesWithMFE.length
    : 0;

  const winsWithMFE = tradesWithEmotions.filter(t =>
    t.result === "Win" && t.mfePrice !== null && t.exitPrice !== null && t.entryPrice
  );
  const avgMFECaptureRate = winsWithMFE.length > 0
    ? winsWithMFE.reduce((sum, t) => {
        const mfePts = t.direction === "Long" ? t.mfePrice! - t.entryPrice : t.entryPrice - t.mfePrice!;
        const taken = t.direction === "Long" ? t.exitPrice! - t.entryPrice : t.entryPrice - t.exitPrice!;
        if (mfePts <= 0) return sum;
        return sum + Math.max(0, Math.min(1, taken / mfePts)) * 100;
      }, 0) / winsWithMFE.length
    : 0;

  const avgPointsLeftOnTable = winsWithMFE.length > 0
    ? winsWithMFE.reduce((sum, t) => {
        const mfePts = t.direction === "Long" ? t.mfePrice! - t.entryPrice : t.entryPrice - t.mfePrice!;
        const taken = t.direction === "Long" ? t.exitPrice! - t.entryPrice : t.entryPrice - t.exitPrice!;
        return sum + Math.max(0, mfePts - Math.max(0, taken));
      }, 0) / winsWithMFE.length
    : 0;

  const tradesWithStopAndMAE = tradesWithEmotions.filter(t =>
    t.maePrice !== null && t.stopLoss !== null && t.entryPrice
  );
  const avgStopEfficiency = tradesWithStopAndMAE.length > 0
    ? tradesWithStopAndMAE.reduce((sum, t) => {
        const stopDist = t.direction === "Long" ? t.entryPrice - t.stopLoss! : t.stopLoss! - t.entryPrice;
        const maePts = t.direction === "Long" ? t.entryPrice - t.maePrice! : t.maePrice! - t.entryPrice;
        if (stopDist <= 0) return sum;
        return sum + Math.min(1, Math.max(0, maePts / stopDist)) * 100;
      }, 0) / tradesWithStopAndMAE.length
    : 0;

  return {
    trades: tradesWithEmotions,
    setups,
    stats: {
      totalTrades: trades.length,
      totalRR,
      totalPnl,
      totalPnlDollar,
      winRate,
      avgWinRR,
      avgLossRR,
      avgWinPnl,
      avgLossPnl,
      avgWinDollar,
      avgLossDollar,
      profitFactor,
      profitFactorPnl,
      profitFactorDollar,
      expectancy,
      expectancyPnl,
      expectancyDollar,
      avgMAE,
      avgMFE,
      avgMAEPercent,
      avgMFEPercent,
      avgMAEDollar,
      avgMFEDollar,
      avgMFECaptureRate,
      avgPointsLeftOnTable,
      avgStopEfficiency,
      winsWithMFECount: winsWithMFE.length,
      tradesWithStopAndMAECount: tradesWithStopAndMAE.length,
      tradesWithMAECount: tradesWithMAE.length,
      tradesWithMFECount: tradesWithMFE.length,
      bestTrade: completedTrades.length > 0 ? Math.max(...completedTrades.map(t => t.realizedRR || 0)) : 0,
      worstTrade: completedTrades.length > 0 ? Math.min(...completedTrades.map(t => t.realizedRR || 0)) : 0,
      bestTradePnl: completedTradesPnl.length > 0 ? Math.max(...completedTradesPnl.map(t => t.pnlPercent || 0)) : 0,
      worstTradePnl: completedTradesPnl.length > 0 ? Math.min(...completedTradesPnl.map(t => t.pnlPercent || 0)) : 0,
    },
  };
}

export default async function AnalyticsPage() {
  const { trades, setups, stats } = await getStatisticsData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
        <p className="text-muted-foreground">
          Analyze your trading performance
        </p>
      </div>

      <StatisticsDashboard trades={trades} setups={setups} stats={stats} />
    </div>
  );
}
