import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import {
  TrendingUp,
  TrendingDown,
  Target,
  Activity,
  Percent,
  Zap,
  BarChart3,
} from "lucide-react";
import prisma from "@/lib/prisma";
import { formatPercent } from "@/lib/calculations";
import Link from "next/link";
import { format } from "date-fns";
import { TradingCalendar } from "@/components/calendar/trading-calendar";

async function getDashboardData() {
  // Only fetch manual trades for the journal dashboard
  const trades = await prisma.trade.findMany({
    where: { portfolio: "manual" },
    include: { setup: true, images: true },
    orderBy: { date: "desc" },
  });

  const observations = await prisma.observation.findMany({
    include: { category: true },
  });

  const tradesWithEmotions = trades.map((t) => ({
    ...t,
    emotions: JSON.parse(t.emotions) as string[],
  }));

  // Calculate RR-based stats
  const completedTrades = tradesWithEmotions.filter(t => t.result && t.realizedRR !== null);
  const wins = completedTrades.filter(t => t.result === "Win");
  const losses = completedTrades.filter(t => t.result === "Loss");

  const winRate = completedTrades.length > 0 ? (wins.length / completedTrades.length) * 100 : 0;

  const avgWinRR = wins.length > 0
    ? wins.reduce((sum, t) => sum + (t.realizedRR || 0), 0) / wins.length
    : 0;
  const avgLossRR = losses.length > 0
    ? Math.abs(losses.reduce((sum, t) => sum + (t.realizedRR || 0), 0) / losses.length)
    : 0;

  const totalRR = completedTrades.reduce((sum, t) => sum + (t.realizedRR || 0), 0);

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

  return {
    trades: tradesWithEmotions,
    observations,
    stats: {
      totalTrades: trades.length,
      winRate,
      avgWinRR,
      avgLossRR,
      totalRR,
      currentStreak,
      streakType,
    },
  };
}

export default async function DashboardPage() {
  const { trades, observations, stats } = await getDashboardData();
  const recentTrades = trades.slice(0, 5);

  // Calculate observation stats
  const playedOut = observations.filter((o) => o.result === "played_out").length;
  const observationSuccessRate =
    observations.length > 0 ? (playedOut / observations.length) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back! Here&apos;s your trading performance overview.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total R
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${
                stats.totalRR >= 0 ? "text-profit" : "text-loss"
              }`}
            >
              {stats.totalRR >= 0 ? "+" : ""}{stats.totalRR.toFixed(2)}R
            </div>
            <p className="text-xs text-muted-foreground">
              From {stats.totalTrades} trades
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Win Rate
            </CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.winRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">
              Based on completed trades
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg Win / Loss
            </CardTitle>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-profit">
                +{stats.avgWinRR.toFixed(2)}R
              </span>
              <span className="text-muted-foreground">/</span>
              <span className="text-lg font-bold text-loss">
                -{stats.avgLossRR.toFixed(2)}R
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Average risk/reward per trade
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Current Streak
            </CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">{stats.currentStreak}</span>
              {stats.streakType === "win" && (
                <Badge variant="default" className="bg-profit text-white">
                  Wins
                </Badge>
              )}
              {stats.streakType === "loss" && (
                <Badge variant="default" className="bg-loss text-white">
                  Losses
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.streakType === "none"
                ? "No streak"
                : `${stats.currentStreak} consecutive ${stats.streakType}s`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Trading Calendar */}
      <TradingCalendar trades={trades} compact />

      {/* Two Column Layout */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Trades */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Recent Trades</CardTitle>
            <Link
              href="/journal"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentTrades.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">No trades yet</p>
                <Link
                  href="/trades/new"
                  className="text-sm text-primary hover:underline mt-2"
                >
                  Add your first trade
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentTrades.map((trade) => (
                  <Link
                    key={trade.id}
                    href={`/trades/${trade.id}`}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <CryptoIcon symbol={trade.ticker} size="lg" className="h-10 w-10" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{trade.ticker}</span>
                          {trade.direction === "Long" ? (
                            <TrendingUp className="h-4 w-4 text-profit" />
                          ) : (
                            <TrendingDown className="h-4 w-4 text-loss" />
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(trade.date), "MMM d, yyyy")} •{" "}
                          {trade.setup?.name || "No setup"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      {trade.realizedRR !== null ? (
                        <>
                          <div
                            className={`font-semibold ${
                              trade.realizedRR >= 0 ? "text-profit" : "text-loss"
                            }`}
                          >
                            {trade.realizedRR >= 0 ? "+" : ""}{trade.realizedRR.toFixed(2)}R
                          </div>
                          {trade.pnlPercent !== null && (
                            <div className="text-xs text-muted-foreground">
                              {formatPercent(trade.pnlPercent)}
                            </div>
                          )}
                        </>
                      ) : trade.result === "Ongoing" ? (
                        <Badge variant="secondary" className="bg-blue-500/20 text-blue-500">
                          Ongoing
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Open</Badge>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Data Collector Overview */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">
              Data Collector
            </CardTitle>
            <Link
              href="/data-collector/volume-profiles"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {observations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Activity className="h-12 w-12 text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">No observations yet</p>
                <Link
                  href="/data-collector/volume-profiles"
                  className="text-sm text-primary hover:underline mt-2"
                >
                  Add your first observation
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-muted/50">
                    <div className="text-2xl font-bold">
                      {observations.length}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Total Observations
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-muted/50">
                    <div className="text-2xl font-bold">
                      {observationSuccessRate.toFixed(1)}%
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Success Rate
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-sm font-medium text-muted-foreground">
                    Recent Observations
                  </div>
                  {observations.slice(0, 3).map((obs) => (
                    <div
                      key={obs.id}
                      className="flex items-center justify-between p-2 rounded bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {obs.category?.name}
                        </Badge>
                        <span className="text-sm truncate max-w-[150px]">
                          {obs.ticker || "General"}
                        </span>
                      </div>
                      {obs.result && (
                        <Badge
                          variant={
                            obs.result === "played_out" ? "default" : "secondary"
                          }
                          className={
                            obs.result === "played_out"
                              ? "bg-profit text-white"
                              : ""
                          }
                        >
                          {obs.result === "played_out" ? "Played Out" : "Did Not"}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/trades/new"
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary/50 hover:bg-muted/50 transition-colors"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="font-medium">Add Trade</div>
                <div className="text-xs text-muted-foreground">
                  Log a new trade
                </div>
              </div>
            </Link>

            <Link
              href="/journal/calendar"
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary/50 hover:bg-muted/50 transition-colors"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Activity className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="font-medium">Calendar</div>
                <div className="text-xs text-muted-foreground">
                  View trading activity
                </div>
              </div>
            </Link>

            <Link
              href="/statistics"
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary/50 hover:bg-muted/50 transition-colors"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <BarChart3 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="font-medium">Statistics</div>
                <div className="text-xs text-muted-foreground">
                  Analyze performance
                </div>
              </div>
            </Link>

            <Link
              href="/data-collector/volume-profiles"
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary/50 hover:bg-muted/50 transition-colors"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Zap className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="font-medium">Data Collector</div>
                <div className="text-xs text-muted-foreground">
                  Log observations
                </div>
              </div>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
