import type { Trade, TradeStats, Direction, TradeResult } from "@/types";

export function calculatePnlDollar(
  entryPrice: number,
  exitPrice: number,
  positionSize: number,
  direction: Direction
): number {
  const multiplier = direction === "Long" ? 1 : -1;
  return (exitPrice - entryPrice) * positionSize * multiplier;
}

export function calculatePnlPercent(
  entryPrice: number,
  exitPrice: number,
  direction: Direction
): number {
  const multiplier = direction === "Long" ? 1 : -1;
  return ((exitPrice - entryPrice) / entryPrice) * 100 * multiplier;
}

export function calculateRealizedRR(
  entryPrice: number,
  exitPrice: number,
  stopLoss: number,
  direction: Direction
): number | null {
  if (!stopLoss) return null;

  const risk = Math.abs(entryPrice - stopLoss);
  if (risk === 0) return null;

  const reward = Math.abs(exitPrice - entryPrice);
  const isProfit =
    direction === "Long" ? exitPrice > entryPrice : exitPrice < entryPrice;

  return isProfit ? reward / risk : -(reward / risk);
}

export function calculatePlannedRR(
  entryPrice: number,
  stopLoss: number,
  takeProfit: number
): number | null {
  if (!stopLoss || !takeProfit) return null;

  const risk = Math.abs(entryPrice - stopLoss);
  if (risk === 0) return null;

  const reward = Math.abs(takeProfit - entryPrice);
  return reward / risk;
}

export function calculateDuration(entryTime: Date, exitTime: Date): number {
  return Math.round((exitTime.getTime() - entryTime.getTime()) / (1000 * 60));
}

export function determineResult(pnl: number): TradeResult {
  if (pnl > 0) return "Win";
  if (pnl < 0) return "Loss";
  return "Breakeven";
}

export function getDayOfWeek(date: Date): string {
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  return days[date.getDay()];
}

export function calculateTradeStats(trades: Trade[]): TradeStats {
  if (trades.length === 0) {
    return {
      totalTrades: 0,
      totalPnl: 0,
      winRate: 0,
      avgWin: 0,
      avgLoss: 0,
      profitFactor: 0,
      currentStreak: 0,
      streakType: "none",
      bestTrade: 0,
      worstTrade: 0,
      avgTradeSize: 0,
      avgDuration: 0,
    };
  }

  const completedTrades = trades.filter(
    (t) => t.result && t.pnlDollar !== undefined
  );
  const wins = completedTrades.filter((t) => t.result === "Win");
  const losses = completedTrades.filter((t) => t.result === "Loss");

  const totalPnl = completedTrades.reduce((sum, t) => sum + (t.pnlDollar || 0), 0);
  const totalWins = wins.reduce((sum, t) => sum + (t.pnlDollar || 0), 0);
  const totalLosses = Math.abs(
    losses.reduce((sum, t) => sum + (t.pnlDollar || 0), 0)
  );

  const winRate =
    completedTrades.length > 0
      ? (wins.length / completedTrades.length) * 100
      : 0;

  const avgWin = wins.length > 0 ? totalWins / wins.length : 0;
  const avgLoss = losses.length > 0 ? totalLosses / losses.length : 0;
  const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? Infinity : 0;

  // Calculate streak
  let currentStreak = 0;
  let streakType: "win" | "loss" | "none" = "none";

  if (completedTrades.length > 0) {
    const sortedTrades = [...completedTrades].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const firstResult = sortedTrades[0].result;
    if (firstResult === "Win" || firstResult === "Loss") {
      streakType = firstResult === "Win" ? "win" : "loss";
      for (const trade of sortedTrades) {
        if (trade.result === firstResult) {
          currentStreak++;
        } else {
          break;
        }
      }
    }
  }

  const pnlValues = completedTrades
    .map((t) => t.pnlDollar || 0)
    .filter((v) => v !== 0);
  const bestTrade = pnlValues.length > 0 ? Math.max(...pnlValues) : 0;
  const worstTrade = pnlValues.length > 0 ? Math.min(...pnlValues) : 0;

  const avgTradeSize =
    trades.length > 0
      ? trades.reduce((sum, t) => sum + t.positionSize, 0) / trades.length
      : 0;

  const tradesWithDuration = completedTrades.filter((t) => t.duration);
  const avgDuration =
    tradesWithDuration.length > 0
      ? tradesWithDuration.reduce((sum, t) => sum + (t.duration || 0), 0) /
        tradesWithDuration.length
      : 0;

  return {
    totalTrades: trades.length,
    totalPnl,
    winRate,
    avgWin,
    avgLoss,
    profitFactor,
    currentStreak,
    streakType,
    bestTrade,
    worstTrade,
    avgTradeSize,
    avgDuration,
  };
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours < 24) return `${hours}h ${mins}m`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return `${days}d ${remainingHours}h`;
}
