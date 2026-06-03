"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Target,
  DollarSign,
  Percent,
  Calendar,
  Clock,
} from "lucide-react";
import { startOfDay, subDays } from "date-fns";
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
import { BlofinCalendar } from "@/components/blofin/blofin-calendar";
import { BlofinWeeklyCalendar } from "@/components/blofin/blofin-weekly-calendar";
import { BlofinPrivacyToggle } from "@/components/blofin/privacy-toggle";
import { useBlofin } from "@/contexts/blofin-context";

// Raw shapes from Blofin API (subset of what we need)
interface RawPositionHistory {
  historyId: string;
  instId: string;
  positionSide: string;
  closePositions: string;
  openAveragePrice: string;
  closeAveragePrice: string;
  createTime: string;
  updateTime: string;
  leverage: string;
  realizedPnl: string;
  fee: string;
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
}

interface MAEMFEStats {
  avgMAEPercent: number;
  avgMFEPercent: number;
  tradesWithMAECount: number;
  tradesWithMFECount: number;
}

function extractCoin(instId: string): string {
  return instId.split("-")[0];
}

export default function BlofinStatisticsPage() {
  const [rawPositions, setRawPositions] = useState<RawPositionHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState("9999");
  const [maeMfeStats, setMaeMfeStats] = useState<MAEMFEStats | null>(null);

  const { formatValue, getCredentials } = useBlofin();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const creds = getCredentials();
      const credBody = creds ? JSON.stringify(creds) : "{}";
      const credInit: RequestInit = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: credBody,
      };

      const [posRes, maeMfeRes] = await Promise.all([
        fetch("/api/blofin/positions-history", credInit),
        fetch("/api/blofin/stats"),
      ]);

      if (posRes.ok) {
        const data = await posRes.json();
        setRawPositions(Array.isArray(data) ? data : []);
      }
      if (maeMfeRes.ok) {
        const data = await maeMfeRes.json();
        setMaeMfeStats(data);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  }, [getCredentials]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Compute stats based on the page-level period filter
  const stats = useMemo<Stats>(() => {
    const periodDays = parseInt(period);
    const startDate = startOfDay(subDays(new Date(), periodDays));
    const startTs = startDate.getTime();

    const filtered = rawPositions
      .map((p) => ({
        coin: extractCoin(p.instId),
        ts: parseInt(p.updateTime),
        pnl: parseFloat(p.realizedPnl || "0"),
        fee: parseFloat(p.fee || "0"),
      }))
      .filter((t) => !isNaN(t.ts) && t.ts >= startTs);

    const closed = filtered.filter((t) => t.pnl !== 0);
    const wins = closed.filter((t) => t.pnl > 0);
    const losses = closed.filter((t) => t.pnl < 0);

    const totalFees = closed.reduce((sum, t) => sum + Math.abs(t.fee), 0);
    const grossPnl = closed.reduce((sum, t) => sum + t.pnl, 0);
    const totalPnl = grossPnl - totalFees;

    const totalWins = wins.reduce((sum, t) => sum + t.pnl, 0);
    const totalLosses = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));

    const avgWin = wins.length > 0 ? totalWins / wins.length : 0;
    const avgLoss = losses.length > 0 ? totalLosses / losses.length : 0;
    const profitFactor =
      totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? Infinity : 0;
    const winRate = closed.length > 0 ? (wins.length / closed.length) * 100 : 0;

    const pnls = closed.map((t) => t.pnl);
    const largestWin = pnls.length > 0 ? Math.max(...pnls.filter((v) => v > 0), 0) : 0;
    const largestLoss = pnls.length > 0 ? Math.min(...pnls.filter((v) => v < 0), 0) : 0;

    const tradedCoins = [...new Set(closed.map((t) => t.coin))];

    const dailyMap = new Map<string, { pnl: number; trades: number }>();
    closed.forEach((t) => {
      const dateKey = toLocalDateString(t.ts);
      const existing = dailyMap.get(dateKey) || { pnl: 0, trades: 0 };
      dailyMap.set(dateKey, {
        pnl: existing.pnl + (t.pnl - Math.abs(t.fee)),
        trades: existing.trades + 1,
      });
    });
    const dailyStats = Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const winRateDecimal = closed.length > 0 ? wins.length / closed.length : 0;
    const lossRateDecimal = closed.length > 0 ? losses.length / closed.length : 0;
    const expectancy = winRateDecimal * avgWin - lossRateDecimal * avgLoss;

    return {
      totalTrades: closed.length,
      totalPnl,
      totalFees,
      winningTrades: wins.length,
      losingTrades: losses.length,
      winRate,
      avgWin,
      avgLoss,
      profitFactor,
      expectancy,
      largestWin,
      largestLoss,
      tradedCoins,
      dailyStats,
    };
  }, [rawPositions, period]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Blofin Statistics</h1>
          <p className="text-muted-foreground">
            Live data from Blofin API · {rawPositions.length} closed positions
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
          <BlofinPrivacyToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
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
            <div className={`text-2xl font-bold ${stats.totalPnl >= 0 ? "text-profit" : "text-loss"}`}>
              {stats.totalPnl >= 0 ? "+" : ""}{formatValue(stats.totalPnl)}
            </div>
            <p className="text-xs text-muted-foreground">
              Fees: -{formatValue(stats.totalFees)}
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
              {stats.winRate.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.winningTrades}W / {stats.losingTrades}L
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
              {stats.profitFactor === Infinity ? "∞" : stats.profitFactor.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Ratio of wins to losses</p>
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
            <div className="text-2xl font-bold">{stats.totalTrades}</div>
            <p className="text-xs text-muted-foreground">
              {stats.tradedCoins.length} different coins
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
            <div className={`text-2xl font-bold ${stats.expectancy >= 0 ? "text-profit" : "text-loss"}`}>
              {stats.expectancy >= 0 ? "+" : ""}{formatValue(stats.expectancy)}
            </div>
            <p className="text-xs text-muted-foreground">Expected $ per trade</p>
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
                +{formatValue(stats.avgWin)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Largest Win</span>
              <span className="font-semibold text-profit">
                +{formatValue(stats.largestWin)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Winning Trades</span>
              <span className="font-semibold">{stats.winningTrades}</span>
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
                -{formatValue(stats.avgLoss)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Largest Loss</span>
              <span className="font-semibold text-loss">
                {formatValue(Math.abs(stats.largestLoss))}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Losing Trades</span>
              <span className="font-semibold">{stats.losingTrades}</span>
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
          <CardDescription>Assets you&apos;ve traded in this period</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {stats.tradedCoins.map((coin) => (
              <Badge key={coin} variant="outline" className="flex items-center gap-1.5 pr-2.5">
                <CryptoIcon symbol={coin} size="sm" className="h-4 w-4" />
                {coin}
              </Badge>
            ))}
            {stats.tradedCoins.length === 0 && (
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
          <BlofinWeeklyCalendar dailyStats={stats.dailyStats} />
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
          <BlofinCalendar dailyStats={stats.dailyStats} />
        )}
      </div>
    </div>
  );
}
