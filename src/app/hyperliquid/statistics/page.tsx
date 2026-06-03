"use client";

import { useState, useEffect } from "react";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Target,
  DollarSign,
  Percent,
  Calendar,
  Clock
} from "lucide-react";
import { format, subDays, startOfDay, startOfWeek } from "date-fns";
import { toLocalDateString } from "@/lib/utils";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { HyperliquidCalendar } from "@/components/hyperliquid/hyperliquid-calendar";
import { HyperliquidWeeklyCalendar } from "@/components/hyperliquid/hyperliquid-weekly-calendar";
import { HyperliquidPrivacyToggle } from "@/components/hyperliquid/privacy-toggle";
import { useHyperliquid } from "@/contexts/hyperliquid-context";
import { groupFillsIntoTrades, HyperliquidFill } from "@/lib/hyperliquid";

interface Fill {
  coin: string;
  px: string;
  sz: string;
  side: string;
  time: number;
  closedPnl: string;
  fee: string;
  tid: number;
}


interface Stats {
  totalTrades: number;
  totalPnl: number;
  totalFees: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  profitFactor: number;
  expectancy: number;
  largestWin: number;
  largestLoss: number;
  tradedCoins: string[];
  dailyStats: { date: string; pnl: number; trades: number }[];
  weeklyStats: { week: string; startDate: string; pnl: number; trades: number }[];
}

const DEFAULT_WALLET = "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5";

interface MAEMFEStats {
  avgMAEPercent: number;
  avgMFEPercent: number;
  tradesWithMAECount: number;
  tradesWithMFECount: number;
}

export default function HyperliquidStatisticsPage() {
  const [fills, setFills] = useState<Fill[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [stats, setStats] = useState<Stats | null>(null);
  const [maeMfeStats, setMaeMfeStats] = useState<MAEMFEStats | null>(null);

  const { formatValue } = useHyperliquid();

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Fetch fills
      const fillsResponse = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "userFills",
          user: DEFAULT_WALLET,
        }),
      });

      if (fillsResponse.ok) {
        const data = await fillsResponse.json();
        setFills(data);
      }

      // Fetch MAE/MFE stats from database
      const maeMfeResponse = await fetch("/api/hyperliquid/stats");
      if (maeMfeResponse.ok) {
        const data = await maeMfeResponse.json();
        setMaeMfeStats(data);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (fills.length > 0) {
      calculateStats();
    }
  }, [fills, period]);

  const calculateStats = () => {
    const periodDays = parseInt(period);
    const startDate = startOfDay(subDays(new Date(), periodDays));

    // Filter fills by period first
    const filteredFills = fills.filter(f => new Date(f.time) >= startDate);

    // Group fills into aggregated trades (multiple fills = 1 trade)
    const aggregatedTrades = groupFillsIntoTrades(filteredFills as HyperliquidFill[]);

    // Only count closed trades (with realized P&L) - entries without exits are not counted
    const closedTrades = aggregatedTrades.filter(t => t.pnl !== 0);
    const winningTrades = closedTrades.filter(t => t.pnl > 0);
    const losingTrades = closedTrades.filter(t => t.pnl < 0);

    // Calculate totals from closed trades only
    const grossPnl = closedTrades.reduce((sum, t) => sum + t.pnl, 0);
    const totalFees = closedTrades.reduce((sum, t) => sum + Math.abs(t.fees), 0);
    const totalPnl = grossPnl - totalFees; // Net P&L after fees

    const totalWins = winningTrades.reduce((sum, t) => sum + t.pnl, 0);
    const totalLosses = Math.abs(losingTrades.reduce((sum, t) => sum + t.pnl, 0));

    const avgWin = winningTrades.length > 0 ? totalWins / winningTrades.length : 0;
    const avgLoss = losingTrades.length > 0 ? totalLosses / losingTrades.length : 0;
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? Infinity : 0;

    const winRate = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;

    const pnlValues = closedTrades.map(t => t.pnl);
    const largestWin = pnlValues.length > 0 ? Math.max(...pnlValues.filter(v => v > 0), 0) : 0;
    const largestLoss = pnlValues.length > 0 ? Math.min(...pnlValues.filter(v => v < 0), 0) : 0;

    const tradedCoins = [...new Set(closedTrades.map(t => t.coin))];

    // Daily stats based on closed trades only (P&L net of fees)
    const dailyMap = new Map<string, { pnl: number; trades: number }>();
    closedTrades.forEach(t => {
      const dateKey = toLocalDateString(t.exitTime);
      const existing = dailyMap.get(dateKey) || { pnl: 0, trades: 0 };
      const netPnl = t.pnl - Math.abs(t.fees);
      dailyMap.set(dateKey, {
        pnl: existing.pnl + netPnl,
        trades: existing.trades + 1
      });
    });

    const dailyStats = Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => b.date.localeCompare(a.date));

    // Weekly stats based on closed trades
    const weeklyMap = new Map<string, { pnl: number; trades: number; startDate: string }>();
    closedTrades.forEach(t => {
      const tradeDate = new Date(t.exitTime);
      const weekStart = startOfWeek(tradeDate, { weekStartsOn: 1 }); // Monday
      const weekKey = format(weekStart, "yyyy-'W'ww");
      const existing = weeklyMap.get(weekKey) || { pnl: 0, trades: 0, startDate: format(weekStart, "yyyy-MM-dd") };
      const netPnl = t.pnl - Math.abs(t.fees);
      weeklyMap.set(weekKey, {
        pnl: existing.pnl + netPnl,
        trades: existing.trades + 1,
        startDate: existing.startDate
      });
    });

    const weeklyStats = Array.from(weeklyMap.entries())
      .map(([week, data]) => ({ week, ...data }))
      .sort((a, b) => b.week.localeCompare(a.week));

    // Calculate expectancy: (winRate * avgWin) - (lossRate * avgLoss)
    const winRateDecimal = closedTrades.length > 0 ? winningTrades.length / closedTrades.length : 0;
    const lossRateDecimal = closedTrades.length > 0 ? losingTrades.length / closedTrades.length : 0;
    const expectancy = (winRateDecimal * avgWin) - (lossRateDecimal * avgLoss);

    setStats({
      totalTrades: closedTrades.length,
      totalPnl,
      totalFees,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate,
      avgWin,
      avgLoss,
      profitFactor,
      expectancy,
      largestWin,
      largestLoss,
      tradedCoins,
      dailyStats,
      weeklyStats
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Hyperliquid Statistics</h1>
          <p className="text-muted-foreground">
            Analyze your Hyperliquid trading performance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last year</SelectItem>
              <SelectItem value="9999">All time</SelectItem>
            </SelectContent>
          </Select>
          <HyperliquidPrivacyToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Total P&L
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${(stats?.totalPnl || 0) >= 0 ? 'text-profit' : 'text-loss'}`}>
              {(stats?.totalPnl || 0) >= 0 ? '+' : ''}{formatValue(stats?.totalPnl || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Fees: -{formatValue(stats?.totalFees || 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Target className="h-4 w-4" />
              Win Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(stats?.winRate || 0).toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {stats?.winningTrades || 0}W / {stats?.losingTrades || 0}L
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Percent className="h-4 w-4" />
              Profit Factor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.profitFactor === Infinity ? '∞' : (stats?.profitFactor || 0).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              Ratio of wins to losses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Total Trades
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalTrades || 0}</div>
            <p className="text-xs text-muted-foreground">
              {stats?.tradedCoins?.length || 0} different coins
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Target className="h-4 w-4" />
              Expectancy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${(stats?.expectancy || 0) >= 0 ? 'text-profit' : 'text-loss'}`}>
              {(stats?.expectancy || 0) >= 0 ? '+' : ''}{formatValue(stats?.expectancy || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Expected $ per trade
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Stats */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-profit" />
              Win Statistics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Average Win</span>
              <span className="font-semibold text-profit">
                +{formatValue(stats?.avgWin || 0)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Largest Win</span>
              <span className="font-semibold text-profit">
                +{formatValue(stats?.largestWin || 0)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Winning Trades</span>
              <span className="font-semibold">{stats?.winningTrades || 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-loss" />
              Loss Statistics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Average Loss</span>
              <span className="font-semibold text-loss">
                -{formatValue(stats?.avgLoss || 0)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Largest Loss</span>
              <span className="font-semibold text-loss">
                {formatValue(Math.abs(stats?.largestLoss || 0))}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Losing Trades</span>
              <span className="font-semibold">{stats?.losingTrades || 0}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* MAE/MFE Stats */}
      {maeMfeStats && (maeMfeStats.tradesWithMAECount > 0 || maeMfeStats.tradesWithMFECount > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingDown className="h-5 w-5 text-loss" />
                Average MAE
              </CardTitle>
              <CardDescription>Maximum Adverse Excursion</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-loss">
                -{maeMfeStats.avgMAEPercent.toFixed(2)}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {maeMfeStats.tradesWithMAECount} trades with MAE data
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-profit" />
                Average MFE
              </CardTitle>
              <CardDescription>Maximum Favorable Excursion</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-profit">
                +{maeMfeStats.avgMFEPercent.toFixed(2)}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {maeMfeStats.tradesWithMFECount} trades with MFE data
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Traded Coins */}
      <Card>
        <CardHeader>
          <CardTitle>Traded Assets</CardTitle>
          <CardDescription>Assets you've traded in this period</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {stats?.tradedCoins?.map(coin => (
              <Badge key={coin} variant="outline" className="flex items-center gap-1.5 pr-2.5">
                <CryptoIcon symbol={coin} size="sm" className="h-4 w-4" />
                {coin}
              </Badge>
            ))}
            {(!stats?.tradedCoins || stats.tradedCoins.length === 0) && (
              <span className="text-muted-foreground">No trades in this period</span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Weekly Performance */}
      <div>
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Weekly Performance
        </h2>
        {isLoading ? (
          <Card>
            <CardContent className="py-8">
              <div className="flex items-center justify-center">
                <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        ) : (
          <HyperliquidWeeklyCalendar dailyStats={stats?.dailyStats || []} />
        )}
      </div>

      {/* Monthly Calendar */}
      <div>
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Monthly Performance
        </h2>
        {isLoading ? (
          <Card>
            <CardContent className="py-8">
              <div className="flex items-center justify-center">
                <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        ) : (
          <HyperliquidCalendar dailyStats={stats?.dailyStats || []} />
        )}
      </div>
    </div>
  );
}
