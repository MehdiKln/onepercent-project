"use client";

import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format } from "date-fns";
import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Target,
  TrendingUp,
  TrendingDown,
  Award,
  BarChart3,
  Percent,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useDisplayMode } from "@/contexts/display-mode-context";
import { DisplayModeToggle } from "@/components/journal/display-mode-toggle";
import { formatPercent } from "@/lib/calculations";

interface Trade {
  id: string;
  ticker: string;
  date: Date;
  dayOfWeek: string;
  direction: string;
  session: string;
  setupId: string | null;
  pnlPercent: number | null;
  pnlDollar: number | null;
  realizedRR: number | null;
  result: string | null;
  emotions: string[];
  portfolio?: string;
  setup?: { id: string; name: string } | null;
}

interface Setup {
  id: string;
  name: string;
}

interface StatsData {
  totalTrades: number;
  totalRR: number;
  totalPnl: number;
  totalPnlDollar: number;
  winRate: number;
  avgWinRR: number;
  avgLossRR: number;
  avgWinPnl: number;
  avgLossPnl: number;
  avgWinDollar: number;
  avgLossDollar: number;
  profitFactor: number;
  profitFactorPnl: number;
  profitFactorDollar: number;
  expectancy: number;
  expectancyPnl: number;
  expectancyDollar: number;
  avgMAE: number;
  avgMFE: number;
  avgMAEPercent: number;
  avgMFEPercent: number;
  avgMAEDollar: number;
  avgMFEDollar: number;
  avgMFECaptureRate: number;
  avgPointsLeftOnTable: number;
  avgStopEfficiency: number;
  winsWithMFECount: number;
  tradesWithStopAndMAECount: number;
  tradesWithMAECount: number;
  tradesWithMFECount: number;
  bestTrade: number;
  worstTrade: number;
  bestTradePnl: number;
  worstTradePnl: number;
}

interface StatisticsDashboardProps {
  trades: Trade[];
  setups: Setup[];
  stats: StatsData;
}

const COLORS = {
  profit: "#22c55e",
  loss: "#ef4444",
  neutral: "#6b7280",
  primary: "#3b82f6",
  chart: ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"],
};

export function StatisticsDashboard({
  trades,
  setups,
  stats,
}: StatisticsDashboardProps) {
  const { displayMode } = useDisplayMode();

  const formatDollar = (v: number) => {
    const sign = v >= 0 ? "+" : "-";
    return `${sign}$${Math.abs(v).toFixed(2)}`;
  };

  const fmtDisplay = (rr: number, pnl: number, dollar: number) => {
    if (displayMode === "pnlDollar") return formatDollar(dollar);
    if (displayMode === "pnl") return formatPercent(pnl);
    const sign = rr >= 0 ? "+" : "";
    return `${sign}${rr.toFixed(2)}R`;
  };

  const tickFmt = (v: number) => {
    if (displayMode === "pnlDollar") return `$${v.toFixed(0)}`;
    if (displayMode === "pnl") return `${v.toFixed(1)}%`;
    return `${v}R`;
  };

  const tooltipFmt = (v: number) => {
    if (displayMode === "pnlDollar") return formatDollar(v);
    if (displayMode === "pnl") return `${v.toFixed(2)}%`;
    return `${v.toFixed(2)}R`;
  };

  const displayLabel = displayMode === "pnlDollar" ? "P&L $" : displayMode === "pnl" ? "P&L" : "R";
  const dataKey = displayMode === "pnlDollar" ? "pnlDollar" : displayMode === "pnl" ? "pnl" : "rr";
  const cumulativeKey = displayMode === "pnlDollar" ? "cumulativePnlDollar" : displayMode === "pnl" ? "cumulativePnl" : "cumulativeRR";

  const getValueColor = (value: number) => {
    return value >= 0 ? "text-profit" : "text-loss";
  };

  // Calculate cumulative values over time
  const cumulativeData = useMemo(() => {
    let cumulativeRR = 0;
    let cumulativePnl = 0;
    let cumulativePnlDollar = 0;
    return trades
      .filter((t) => t.realizedRR !== null || t.pnlPercent !== null)
      .map((t) => {
        cumulativeRR += t.realizedRR || 0;
        cumulativePnl += t.pnlPercent || 0;
        cumulativePnlDollar += t.pnlDollar || 0;
        return {
          date: format(new Date(t.date), "MMM d"),
          rr: t.realizedRR,
          pnl: t.pnlPercent,
          pnlDollar: t.pnlDollar,
          cumulativeRR,
          cumulativePnl,
          cumulativePnlDollar,
        };
      });
  }, [trades]);

  // Data by Day of Week
  const dataByDayOfWeek = useMemo(() => {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const dayStats: Record<string, { rr: number; pnl: number; pnlDollar: number; trades: number; wins: number }> = {};

    days.forEach((day) => {
      dayStats[day] = { rr: 0, pnl: 0, pnlDollar: 0, trades: 0, wins: 0 };
    });

    trades.forEach((t) => {
      if (t.dayOfWeek && dayStats[t.dayOfWeek]) {
        dayStats[t.dayOfWeek].rr += t.realizedRR || 0;
        dayStats[t.dayOfWeek].pnl += t.pnlPercent || 0;
        dayStats[t.dayOfWeek].pnlDollar += t.pnlDollar || 0;
        dayStats[t.dayOfWeek].trades++;
        if (t.result === "Win") dayStats[t.dayOfWeek].wins++;
      }
    });

    return days.map((day) => ({
      day: day.slice(0, 3),
      rr: dayStats[day].rr,
      pnl: dayStats[day].pnl,
      pnlDollar: dayStats[day].pnlDollar,
      winRate: dayStats[day].trades > 0
        ? (dayStats[day].wins / dayStats[day].trades) * 100
        : 0,
      trades: dayStats[day].trades,
    }));
  }, [trades]);

  // Data by Session
  const dataBySession = useMemo(() => {
    const sessions = ["RTH", "ETH Asia", "ETH London", "Week-ends"];
    const sessionStats: Record<string, { rr: number; pnl: number; pnlDollar: number; trades: number; wins: number }> = {};

    sessions.forEach((s) => {
      sessionStats[s] = { rr: 0, pnl: 0, pnlDollar: 0, trades: 0, wins: 0 };
    });

    trades.forEach((t) => {
      if (sessionStats[t.session]) {
        sessionStats[t.session].rr += t.realizedRR || 0;
        sessionStats[t.session].pnl += t.pnlPercent || 0;
        sessionStats[t.session].pnlDollar += t.pnlDollar || 0;
        sessionStats[t.session].trades++;
        if (t.result === "Win") sessionStats[t.session].wins++;
      }
    });

    return sessions.map((session) => ({
      session,
      rr: sessionStats[session].rr,
      pnl: sessionStats[session].pnl,
      pnlDollar: sessionStats[session].pnlDollar,
      winRate: sessionStats[session].trades > 0
        ? (sessionStats[session].wins / sessionStats[session].trades) * 100
        : 0,
      trades: sessionStats[session].trades,
    }));
  }, [trades]);

  // Win Rate by Setup
  const winRateBySetup = useMemo(() => {
    const setupStats: Record<string, { wins: number; total: number; rr: number; pnl: number; pnlDollar: number; trades: Trade[] }> = {};

    trades.forEach((t) => {
      const setupName = t.setup?.name || "No Setup";
      if (!setupStats[setupName]) {
        setupStats[setupName] = { wins: 0, total: 0, rr: 0, pnl: 0, pnlDollar: 0, trades: [] };
      }
      setupStats[setupName].total++;
      setupStats[setupName].rr += t.realizedRR || 0;
      setupStats[setupName].pnl += t.pnlPercent || 0;
      setupStats[setupName].pnlDollar += t.pnlDollar || 0;
      setupStats[setupName].trades.push(t);
      if (t.result === "Win") setupStats[setupName].wins++;
    });

    return Object.entries(setupStats)
      .map(([name, data]) => ({
        name: name.length > 20 ? name.slice(0, 20) + "..." : name,
        fullName: name,
        winRate: data.total > 0 ? (data.wins / data.total) * 100 : 0,
        tradesCount: data.total,
        rr: data.rr,
        pnl: data.pnl,
        pnlDollar: data.pnlDollar,
        trades: data.trades.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
      }))
      .sort((a, b) => b.tradesCount - a.tradesCount);
  }, [trades]);

  // State for expanded setups
  const [expandedSetups, setExpandedSetups] = useState<string[]>([]);

  const toggleSetup = (setupName: string) => {
    setExpandedSetups((prev) =>
      prev.includes(setupName)
        ? prev.filter((s) => s !== setupName)
        : [...prev, setupName]
    );
  };

  // Direction stats
  const directionStats = useMemo(() => {
    const long = trades.filter((t) => t.direction === "Long");
    const short = trades.filter((t) => t.direction === "Short");

    return [
      {
        name: "Long",
        value: long.length,
        rr: long.reduce((sum, t) => sum + (t.realizedRR || 0), 0),
        pnl: long.reduce((sum, t) => sum + (t.pnlPercent || 0), 0),
        pnlDollar: long.reduce((sum, t) => sum + (t.pnlDollar || 0), 0),
        winRate: long.filter((t) => t.result === "Win").length / (long.length || 1) * 100,
      },
      {
        name: "Short",
        value: short.length,
        rr: short.reduce((sum, t) => sum + (t.realizedRR || 0), 0),
        pnl: short.reduce((sum, t) => sum + (t.pnlPercent || 0), 0),
        pnlDollar: short.reduce((sum, t) => sum + (t.pnlDollar || 0), 0),
        winRate: short.filter((t) => t.result === "Win").length / (short.length || 1) * 100,
      },
    ];
  }, [trades]);

  // Emotion analysis
  const emotionStats = useMemo(() => {
    const emotionWins: Record<string, { wins: number; total: number }> = {};

    trades.forEach((t) => {
      t.emotions.forEach((emotion) => {
        if (!emotionWins[emotion]) {
          emotionWins[emotion] = { wins: 0, total: 0 };
        }
        emotionWins[emotion].total++;
        if (t.result === "Win") emotionWins[emotion].wins++;
      });
    });

    return Object.entries(emotionWins)
      .map(([emotion, data]) => ({
        emotion,
        winRate: data.total > 0 ? (data.wins / data.total) * 100 : 0,
        count: data.total,
      }))
      .sort((a, b) => b.count - a.count);
  }, [trades]);

  // Monthly data
  const monthlyData = useMemo(() => {
    const monthStats: Record<string, { rr: number; pnl: number; pnlDollar: number }> = {};

    trades.forEach((t) => {
      const month = format(new Date(t.date), "MMM yyyy");
      if (!monthStats[month]) monthStats[month] = { rr: 0, pnl: 0, pnlDollar: 0 };
      monthStats[month].rr += t.realizedRR || 0;
      monthStats[month].pnl += t.pnlPercent || 0;
      monthStats[month].pnlDollar += t.pnlDollar || 0;
    });

    return Object.entries(monthStats).map(([month, data]) => ({
      month,
      rr: data.rr,
      pnl: data.pnl,
      pnlDollar: data.pnlDollar,
    }));
  }, [trades]);

  if (trades.length === 0) {
    return (
      <Card className="py-12">
        <CardContent className="flex flex-col items-center justify-center text-center">
          <BarChart3 className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold">No trades to analyze</h3>
          <p className="text-muted-foreground">
            Add some trades to see your statistics
          </p>
        </CardContent>
      </Card>
    );
  }

  const totalValue = displayMode === "pnlDollar" ? stats.totalPnlDollar : displayMode === "pnl" ? stats.totalPnl : stats.totalRR;
  const avgWin = displayMode === "pnlDollar" ? stats.avgWinDollar : displayMode === "pnl" ? stats.avgWinPnl : stats.avgWinRR;
  const avgLoss = displayMode === "pnlDollar" ? stats.avgLossDollar : displayMode === "pnl" ? stats.avgLossPnl : stats.avgLossRR;
  const profitFactor = displayMode === "pnlDollar" ? stats.profitFactorDollar : displayMode === "pnl" ? stats.profitFactorPnl : stats.profitFactor;
  const expectancy = displayMode === "pnlDollar" ? stats.expectancyDollar : displayMode === "pnl" ? stats.expectancyPnl : stats.expectancy;

  return (
    <div className="space-y-6">
      {/* Toggle */}
      <div className="flex justify-end">
        <DisplayModeToggle />
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total {displayLabel}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getValueColor(totalValue)}`}>
              {fmtDisplay(stats.totalRR, stats.totalPnl, stats.totalPnlDollar)}
            </div>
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Profit Factor
            </CardTitle>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {profitFactor === Infinity
                ? "∞"
                : profitFactor.toFixed(2)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg Win
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-profit" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-profit">
              {fmtDisplay(stats.avgWinRR, stats.avgWinPnl, stats.avgWinDollar)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg Loss
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-loss" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-loss">
              -{displayMode === "pnlDollar" ? `$${stats.avgLossDollar.toFixed(2)}` : displayMode === "pnl" ? `${stats.avgLossPnl.toFixed(2)}%` : `${stats.avgLossRR.toFixed(2)}R`}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Trades
            </CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalTrades}</div>
          </CardContent>
        </Card>
      </div>

      {/* Advanced Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Expectancy
            </CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${getValueColor(expectancy)}`}
            >
              {fmtDisplay(stats.expectancy, stats.expectancyPnl, stats.expectancyDollar)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Expected {displayLabel} per trade
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg MAE
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-loss" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-loss">
              -{displayMode === "pnlDollar"
                ? `$${stats.avgMAEDollar.toFixed(2)}`
                : displayMode === "pnl"
                  ? `${stats.avgMAEPercent.toFixed(2)}%`
                  : `${stats.avgMAE.toFixed(2)}R`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.tradesWithMAECount} trades with MAE data
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg MFE
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-profit" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-profit">
              +{displayMode === "pnlDollar"
                ? `$${stats.avgMFEDollar.toFixed(2)}`
                : displayMode === "pnl"
                  ? `${stats.avgMFEPercent.toFixed(2)}%`
                  : `${stats.avgMFE.toFixed(2)}R`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.tradesWithMFECount} trades with MFE data
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Exit Quality & Stop Efficiency */}
      {(stats.winsWithMFECount > 0 || stats.tradesWithStopAndMAECount > 0) && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Avg MFE Captured</CardTitle>
              <TrendingUp className="h-4 w-4 text-profit" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-profit">
                {stats.avgMFECaptureRate.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Of max favorable move captured at exit ({stats.winsWithMFECount} wins)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Avg Left on Table</CardTitle>
              <TrendingDown className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-muted-foreground">
                ${stats.avgPointsLeftOnTable.toFixed(2)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Avg pts not captured on winning trades
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Avg Stop Used</CardTitle>
              <Target className="h-4 w-4 text-yellow-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-400">
                {stats.avgStopEfficiency.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                MAE as % of stop — lower = stop could be tighter ({stats.tradesWithStopAndMAECount} trades)
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="time">Time Analysis</TabsTrigger>
          <TabsTrigger value="emotions">Emotions</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Cumulative Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Cumulative {displayLabel}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={cumulativeData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2a2a30" />
                    <XAxis dataKey="date" stroke="#6b7280" fontSize={12} />
                    <YAxis stroke="#6b7280" fontSize={12} tickFormatter={tickFmt} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f0f12",
                        border: "1px solid #2a2a30",
                        borderRadius: "8px",
                      }}
                      formatter={(value: number | undefined) => [tooltipFmt(value ?? 0), displayLabel]}
                    />
                    <Line
                      type="monotone"
                      dataKey={cumulativeKey}
                      stroke={COLORS.primary}
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Direction Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Long vs Short</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-center">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={directionStats}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        <Cell fill={COLORS.profit} />
                        <Cell fill={COLORS.loss} />
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f0f12",
                          border: "1px solid #2a2a30",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number | undefined, name: string | undefined, props) => [
                          `${value ?? 0} trades (${props.payload.winRate.toFixed(1)}% WR)`,
                          name ?? "",
                        ]}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  {directionStats.map((d) => {
                    const value = displayMode === "pnlDollar" ? d.pnlDollar : displayMode === "pnl" ? d.pnl : d.rr;
                    return (
                      <div key={d.name} className="text-center">
                        <p className="text-sm text-muted-foreground">
                          {d.name} {displayLabel}
                        </p>
                        <p className={`text-lg font-bold ${getValueColor(value)}`}>
                          {fmtDisplay(d.rr, d.pnl, d.pnlDollar)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Monthly Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Monthly {displayLabel}</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a2a30" />
                  <XAxis dataKey="month" stroke="#6b7280" fontSize={12} />
                  <YAxis stroke="#6b7280" fontSize={12} tickFormatter={tickFmt} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f0f12",
                      border: "1px solid #2a2a30",
                      borderRadius: "8px",
                    }}
                    formatter={(value: number | undefined) => [tooltipFmt(value ?? 0), displayLabel]}
                  />
                  <Bar dataKey={dataKey}>
                    {monthlyData.map((entry, index) => {
                      const value = displayMode === "pnlDollar" ? entry.pnlDollar : displayMode === "pnl" ? entry.pnl : entry.rr;
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={value >= 0 ? COLORS.profit : COLORS.loss}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="time" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* By Day of Week */}
            <Card>
              <CardHeader>
                <CardTitle>{displayLabel} by Day of Week</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={dataByDayOfWeek}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2a2a30" />
                    <XAxis dataKey="day" stroke="#6b7280" fontSize={12} />
                    <YAxis stroke="#6b7280" fontSize={12} tickFormatter={tickFmt} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f0f12",
                        border: "1px solid #2a2a30",
                        borderRadius: "8px",
                      }}
                      formatter={(value: number | undefined, name: string | undefined) => [
                        name === "rr" || name === "pnl" || name === "pnlDollar"
                          ? tooltipFmt(value ?? 0)
                          : `${(value ?? 0).toFixed(1)}%`,
                        name === "rr" || name === "pnl" || name === "pnlDollar" ? displayLabel : "Win Rate",
                      ]}
                    />
                    <Bar dataKey={dataKey}>
                      {dataByDayOfWeek.map((entry, index) => {
                        const value = displayMode === "pnlDollar" ? entry.pnlDollar : displayMode === "pnl" ? entry.pnl : entry.rr;
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={value >= 0 ? COLORS.profit : COLORS.loss}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* By Session */}
            <Card>
              <CardHeader>
                <CardTitle>{displayLabel} by Session</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={dataBySession} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#2a2a30" />
                    <XAxis type="number" stroke="#6b7280" fontSize={12} tickFormatter={tickFmt} />
                    <YAxis dataKey="session" type="category" stroke="#6b7280" fontSize={12} width={80} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f0f12",
                        border: "1px solid #2a2a30",
                        borderRadius: "8px",
                      }}
                      formatter={(value: number | undefined) => [tooltipFmt(value ?? 0), displayLabel]}
                    />
                    <Bar dataKey={dataKey}>
                      {dataBySession.map((entry, index) => {
                        const value = displayMode === "pnlDollar" ? entry.pnlDollar : displayMode === "pnl" ? entry.pnl : entry.rr;
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={value >= 0 ? COLORS.profit : COLORS.loss}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Win Rate Tables */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Win Rate by Day</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {dataByDayOfWeek.map((d) => (
                    <div
                      key={d.day}
                      className="flex items-center justify-between p-2 rounded bg-muted/30"
                    >
                      <span>{d.day}</span>
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground">
                          {d.trades} trades
                        </span>
                        <Badge
                          variant={d.winRate >= 50 ? "default" : "secondary"}
                          className={d.winRate >= 50 ? "bg-profit" : ""}
                        >
                          {d.winRate.toFixed(1)}%
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Win Rate by Session</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {dataBySession.map((s) => (
                    <div
                      key={s.session}
                      className="flex items-center justify-between p-2 rounded bg-muted/30"
                    >
                      <span>{s.session}</span>
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground">
                          {s.trades} trades
                        </span>
                        <Badge
                          variant={s.winRate >= 50 ? "default" : "secondary"}
                          className={s.winRate >= 50 ? "bg-profit" : ""}
                        >
                          {s.winRate.toFixed(1)}%
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="__removed_setups__" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance by Setup</CardTitle>
            </CardHeader>
            <CardContent>
              {winRateBySetup.length > 0 ? (
                <div className="space-y-3">
                  {winRateBySetup.map((setup, index) => {
                    const value = displayMode === "pnlDollar" ? setup.pnlDollar : displayMode === "pnl" ? setup.pnl : setup.rr;
                    return (
                      <Collapsible
                        key={setup.fullName}
                        open={expandedSetups.includes(setup.fullName)}
                        onOpenChange={() => toggleSetup(setup.fullName)}
                      >
                        <CollapsibleTrigger className="w-full">
                          <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold">
                              {index + 1}
                            </div>
                            <div className="flex-1 text-left">
                              <p className="font-medium">{setup.fullName}</p>
                              <p className="text-sm text-muted-foreground">
                                {setup.tradesCount} trades
                              </p>
                            </div>
                            <div className="text-right mr-2">
                              <p
                                className={`font-semibold ${getValueColor(value)}`}
                              >
                                {fmtDisplay(setup.rr, setup.pnl, setup.pnlDollar)}
                              </p>
                              <Badge
                                variant={setup.winRate >= 50 ? "default" : "secondary"}
                                className={setup.winRate >= 50 ? "bg-profit" : ""}
                              >
                                {setup.winRate.toFixed(1)}% WR
                              </Badge>
                            </div>
                            <ChevronDown
                              className={cn(
                                "h-5 w-5 text-muted-foreground transition-transform",
                                expandedSetups.includes(setup.fullName) && "rotate-180"
                              )}
                            />
                          </div>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="mt-2 ml-12 space-y-2">
                            {setup.trades.map((trade) => {
                              const tradeValue = displayMode === "pnlDollar" ? trade.pnlDollar : displayMode === "pnl" ? trade.pnlPercent : trade.realizedRR;
                              return (
                                <Link
                                  key={trade.id}
                                  href={`/trades/${trade.id}`}
                                  className="flex items-center justify-between p-2 rounded-lg bg-muted/20 hover:bg-muted/40 transition-colors"
                                >
                                  <div className="flex items-center gap-3">
                                    <CryptoIcon symbol={trade.ticker} size="sm" className="h-6 w-6" />
                                    <div>
                                      <div className="flex items-center gap-1">
                                        <p className="font-medium text-sm">{trade.ticker}</p>
                                        {trade.direction === "Long" ? (
                                          <TrendingUp className="h-3 w-3 text-profit" />
                                        ) : (
                                          <TrendingDown className="h-3 w-3 text-loss" />
                                        )}
                                      </div>
                                      <p className="text-xs text-muted-foreground">
                                        {format(new Date(trade.date), "MMM d, yyyy")}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span
                                      className={cn(
                                        "font-semibold text-sm",
                                        (tradeValue || 0) >= 0
                                          ? "text-profit"
                                          : "text-loss"
                                      )}
                                    >
                                      {tradeValue !== null
                                        ? fmtDisplay(trade.realizedRR || 0, trade.pnlPercent || 0, trade.pnlDollar || 0)
                                        : "-"}
                                    </span>
                                    {trade.result && (
                                      <Badge
                                        variant="secondary"
                                        className={cn(
                                          "text-xs",
                                          trade.result === "Win" && "bg-profit/20 text-profit",
                                          trade.result === "Loss" && "bg-loss/20 text-loss",
                                          trade.result === "Ongoing" && "bg-blue-500/20 text-blue-500"
                                        )}
                                      >
                                        {trade.result}
                                      </Badge>
                                    )}
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No setup data available
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="emotions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Win Rate by Emotion</CardTitle>
            </CardHeader>
            <CardContent>
              {emotionStats.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {emotionStats.map((e) => (
                    <div
                      key={e.emotion}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                    >
                      <div>
                        <p className="font-medium">{e.emotion}</p>
                        <p className="text-sm text-muted-foreground">
                          {e.count} occurrences
                        </p>
                      </div>
                      <Badge
                        variant={e.winRate >= 50 ? "default" : "secondary"}
                        className={e.winRate >= 50 ? "bg-profit" : "bg-loss"}
                      >
                        {e.winRate.toFixed(1)}% WR
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No emotion data available. Add emotions to your trades to see analysis.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
