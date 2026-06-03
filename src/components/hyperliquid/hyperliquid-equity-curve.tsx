"use client";

import { useState, useMemo } from "react";
import { format, subDays } from "date-fns";
import { TrendingUp, RefreshCw } from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHyperliquid } from "@/contexts/hyperliquid-context";

interface Fill {
  time: number;
  closedPnl: string;
  fee: string;
}

interface Transfer {
  time: number;
  delta: {
    type: string;
    usdc: string;
  };
}

export interface HLPortfolioSnapshot {
  ts: number; // ms
  accountValue: number;
  unrealizedPnl: number;
}

interface HyperliquidEquityCurveProps {
  fills: Fill[];
  transfers: Transfer[];
  snapshots?: HLPortfolioSnapshot[];
  currentUnrealizedPnl?: number;
  isLoading: boolean;
}

export function HyperliquidEquityCurve({
  fills,
  transfers,
  snapshots = [],
  currentUnrealizedPnl = 0,
  isLoading,
}: HyperliquidEquityCurveProps) {
  const [chartMode, setChartMode] = useState<"pnl" | "accountValue">("pnl");
  const [equityPeriod, setEquityPeriod] = useState<"1" | "7" | "30" | "all">("30");
  const [curveMode, setCurveMode] = useState<"realized" | "unrealized">("realized");

  const { formatValue, accountValue: currentAccountValue, isPrivateMode } = useHyperliquid();

  // Calculate equity curve from fills and transfers
  const { equityCurve, equityStartingBalance, uniqueDays } = useMemo(() => {
    if (fills.length === 0) return { equityCurve: [], equityStartingBalance: currentAccountValue, uniqueDays: [] };

    // Filter by equity period
    const periodDays = equityPeriod === "all" ? 9999 : parseInt(equityPeriod);
    const cutoffDate = subDays(new Date(), periodDays);

    // Filter fills for this period
    const filteredFills = fills
      .filter(f => new Date(f.time) >= cutoffDate)
      .sort((a, b) => a.time - b.time);

    // Filter transfers for this period
    const filteredTransfers = transfers
      .filter(t => new Date(t.time) >= cutoffDate)
      .sort((a, b) => a.time - b.time);

    if (filteredFills.length === 0 && filteredTransfers.length === 0) {
      return { equityCurve: [], equityStartingBalance: currentAccountValue, uniqueDays: [] };
    }

    // Calculate total P&L for this period
    const periodTotalPnl = filteredFills.reduce((sum, fill) => {
      const pnl = parseFloat(fill.closedPnl || "0");
      const fee = Math.abs(parseFloat(fill.fee || "0"));
      return sum + pnl - fee;
    }, 0);

    // Calculate net deposits for this period
    const periodNetDeposits = filteredTransfers.reduce((sum, t) => {
      const amount = parseFloat(t.delta.usdc || "0");
      return sum + amount;
    }, 0);

    // Starting balance = current account value - P&L - net deposits during this period
    const startingBalance = currentAccountValue - periodTotalPnl - periodNetDeposits;

    // Combine fills and transfers into events
    type Event = {
      time: number;
      type: 'fill' | 'transfer';
      pnlDelta: number;
      depositDelta: number;
    };

    const events: Event[] = [
      ...filteredFills.map(f => ({
        time: f.time,
        type: 'fill' as const,
        pnlDelta: parseFloat(f.closedPnl || "0") - Math.abs(parseFloat(f.fee || "0")),
        depositDelta: 0,
      })),
      ...filteredTransfers.map(t => ({
        time: t.time,
        type: 'transfer' as const,
        pnlDelta: 0,
        depositDelta: parseFloat(t.delta.usdc || "0"),
      })),
    ].sort((a, b) => a.time - b.time);

    // Get unique days and create day index mapping
    const daySet = new Set<string>();
    events.forEach(e => daySet.add(format(new Date(e.time), "yyyy-MM-dd")));
    const sortedDays = Array.from(daySet).sort();
    const dayIndexMap = new Map(sortedDays.map((d, i) => [d, i]));

    // Group events by day to calculate position within day
    const eventsPerDay = new Map<string, number>();
    events.forEach(e => {
      const dayKey = format(new Date(e.time), "yyyy-MM-dd");
      eventsPerDay.set(dayKey, (eventsPerDay.get(dayKey) || 0) + 1);
    });

    const dayEventIndex = new Map<string, number>();

    let cumulativePnl = 0;
    let cumulativeDeposits = 0;

    const curve = events.map((event) => {
      cumulativePnl += event.pnlDelta;
      cumulativeDeposits += event.depositDelta;

      const dayKey = format(new Date(event.time), "yyyy-MM-dd");
      const dayLabel = format(new Date(event.time), "MMM d");
      const dayIndex = dayIndexMap.get(dayKey) || 0;

      // Calculate position within day (0 to 1)
      const currentEventIndex = dayEventIndex.get(dayKey) || 0;
      const totalEventsInDay = eventsPerDay.get(dayKey) || 1;
      const positionInDay = totalEventsInDay > 1 ? currentEventIndex / (totalEventsInDay - 1) : 0.5;
      dayEventIndex.set(dayKey, currentEventIndex + 1);

      // X position: day index + position within day (scaled to 0.8 to leave gaps between days)
      const xPos = dayIndex + positionInDay * 0.8;

      return {
        xPos,
        date: dayLabel,
        dateTime: format(new Date(event.time), "MMM d, HH:mm:ss"),
        pnl: cumulativePnl,
        accountValue: startingBalance + cumulativePnl + cumulativeDeposits,
      };
    });

    return {
      equityCurve: curve,
      equityStartingBalance: startingBalance,
      uniqueDays: sortedDays.map(d => format(new Date(d), "MMM d"))
    };
  }, [fills, transfers, currentAccountValue, equityPeriod]);

  // uPNL curve: overlay floating PnL from snapshots on top of the realized event
  // timeline so the curve covers the same time range as rPNL. Before the first
  // snapshot, floating = 0 and the curve matches rPNL; after it, it wiggles with
  // the recorded floating PnL.
  const { snapshotCurve, snapshotUniqueDays } = useMemo(() => {
    const periodDays = equityPeriod === "all" ? 9999 : parseInt(equityPeriod);
    const cutoffTs = subDays(new Date(), periodDays).getTime();

    const filteredFills = fills.filter((f) => f.time >= cutoffTs);
    const filteredTransfers = transfers.filter((t) => t.time >= cutoffTs);
    const filteredSnaps = snapshots.filter((s) => s.ts >= cutoffTs);

    if (filteredFills.length === 0 && filteredTransfers.length === 0 && filteredSnaps.length === 0) {
      return { snapshotCurve: [] as typeof equityCurve, snapshotUniqueDays: [] as string[] };
    }

    // equityStartingBalance is back-computed from live equity (includes floating).
    // Strip floating out so baseline reflects the actual period-start balance.
    const baselineBalance = equityStartingBalance - currentUnrealizedPnl;

    type Pt = {
      ts: number;
      pnlDelta: number;
      depositDelta: number;
      unrealized: number;
      kind: "fill" | "transfer" | "snap";
    };

    const points: Pt[] = [];
    for (const f of filteredFills) {
      points.push({
        ts: f.time,
        pnlDelta: parseFloat(f.closedPnl || "0") - Math.abs(parseFloat(f.fee || "0")),
        depositDelta: 0,
        unrealized: 0,
        kind: "fill",
      });
    }
    for (const t of filteredTransfers) {
      points.push({
        ts: t.time,
        pnlDelta: 0,
        depositDelta: parseFloat(t.delta.usdc || "0"),
        unrealized: 0,
        kind: "transfer",
      });
    }
    for (const s of filteredSnaps) {
      points.push({
        ts: s.ts,
        pnlDelta: 0,
        depositDelta: 0,
        unrealized: s.unrealizedPnl,
        kind: "snap",
      });
    }
    points.sort((a, b) => a.ts - b.ts);

    const daySet = new Set<string>();
    points.forEach((p) => daySet.add(format(new Date(p.ts), "yyyy-MM-dd")));
    const sortedDays = Array.from(daySet).sort();
    const dayIndexMap = new Map(sortedDays.map((d, i) => [d, i]));

    const eventsPerDay = new Map<string, number>();
    points.forEach((p) => {
      const k = format(new Date(p.ts), "yyyy-MM-dd");
      eventsPerDay.set(k, (eventsPerDay.get(k) || 0) + 1);
    });
    const dayEventIndex = new Map<string, number>();

    let cumRealized = 0;
    let cumDeposits = 0;
    let lastUnrealized = 0;

    const curve = points.map((pt) => {
      if (pt.kind === "snap") {
        lastUnrealized = pt.unrealized;
      } else {
        cumRealized += pt.pnlDelta;
        cumDeposits += pt.depositDelta;
      }

      const dayKey = format(new Date(pt.ts), "yyyy-MM-dd");
      const dayLabel = format(new Date(pt.ts), "MMM d");
      const dayIndex = dayIndexMap.get(dayKey) || 0;
      const currentEventIndex = dayEventIndex.get(dayKey) || 0;
      const totalEventsInDay = eventsPerDay.get(dayKey) || 1;
      const positionInDay = totalEventsInDay > 1 ? currentEventIndex / (totalEventsInDay - 1) : 0.5;
      dayEventIndex.set(dayKey, currentEventIndex + 1);

      const xPos = dayIndex + positionInDay * 0.8;

      return {
        xPos,
        date: dayLabel,
        dateTime: format(new Date(pt.ts), "MMM d, HH:mm:ss"),
        pnl: cumRealized + lastUnrealized,
        accountValue: baselineBalance + cumRealized + cumDeposits + lastUnrealized,
      };
    });

    // Anchor a "Now" point with live floating so the curve ends at the live equity
    if (curve.length > 0) {
      const nowKey = format(new Date(), "yyyy-MM-dd");
      if (!dayIndexMap.has(nowKey)) {
        dayIndexMap.set(nowKey, sortedDays.length);
        sortedDays.push(nowKey);
      }
      curve.push({
        xPos: (dayIndexMap.get(nowKey) || 0) + 0.9,
        date: format(new Date(), "MMM d"),
        dateTime: format(new Date(), "MMM d, HH:mm:ss"),
        pnl: cumRealized + currentUnrealizedPnl,
        accountValue: baselineBalance + cumRealized + cumDeposits + currentUnrealizedPnl,
      });
    }

    return {
      snapshotCurve: curve,
      snapshotUniqueDays: sortedDays.map((d) => format(new Date(d), "MMM d")),
    };
  }, [fills, transfers, snapshots, equityPeriod, equityStartingBalance, currentUnrealizedPnl]);

  const displayedCurve = curveMode === "unrealized" ? snapshotCurve : equityCurve;
  const displayedUniqueDays = curveMode === "unrealized" ? snapshotUniqueDays : uniqueDays;

  // Get the current value based on chart mode
  const currentChartValue = useMemo(() => {
    if (displayedCurve.length === 0) return 0;
    const lastPoint = displayedCurve[displayedCurve.length - 1];
    return chartMode === "pnl" ? lastPoint.pnl : lastPoint.accountValue;
  }, [displayedCurve, chartMode]);

  // Determine if curve is positive (for P&L: > 0, for account value: > starting balance)
  const isPositive = chartMode === "pnl"
    ? currentChartValue >= 0
    : currentChartValue >= equityStartingBalance;

  // Calculate period PNL and percentage
  const periodPnl = useMemo(() => {
    if (displayedCurve.length === 0) return 0;
    return displayedCurve[displayedCurve.length - 1].pnl;
  }, [displayedCurve]);

  const periodPnlPercentage = useMemo(() => {
    if (equityStartingBalance === 0) return 0;
    return (periodPnl / equityStartingBalance) * 100;
  }, [periodPnl, equityStartingBalance]);

  // Get period label for display
  const periodLabel = useMemo(() => {
    switch (equityPeriod) {
      case "1": return "24h";
      case "7": return "7d";
      case "30": return "30d";
      case "all": return "All time";
      default: return "";
    }
  }, [equityPeriod]);

  // Get X-axis ticks (one per day, centered)
  const xAxisTicks = useMemo(() => {
    return displayedUniqueDays.map((_, i) => i + 0.4); // Center of each day section
  }, [displayedUniqueDays]);

  // Calculate Y-axis domain for tighter chart display
  const yAxisDomain = useMemo(() => {
    if (displayedCurve.length === 0) return [0, 100];

    const values = displayedCurve.map(d => chartMode === "pnl" ? d.pnl : d.accountValue);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal;
    const padding = range * 0.02 || 10; // Only 2% padding for tighter display

    return [minVal - padding, maxVal + padding];
  }, [displayedCurve, chartMode]);

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Equity Curve
            </CardTitle>
            {!isLoading && displayedCurve.length > 0 && (
              <div className="flex items-baseline gap-3 mt-2">
                <span className={`text-2xl font-bold ${periodPnl >= 0 ? "text-green-500" : "text-red-500"}`}>
                  {isPrivateMode ? "$****" : `${periodPnl >= 0 ? "+" : ""}$${periodPnl.toFixed(2)}`}
                </span>
                <span className={`text-sm ${periodPnlPercentage >= 0 ? "text-green-500" : "text-red-500"}`}>
                  {isPrivateMode ? "**%" : `${periodPnlPercentage >= 0 ? "+" : ""}${periodPnlPercentage.toFixed(2)}%`}
                </span>
                <span className="text-sm text-muted-foreground">
                  {periodLabel}
                </span>
              </div>
            )}
          </div>
          {/* rPNL / uPNL toggle */}
          <div className="flex rounded-lg border border-border overflow-hidden">
            <button
              onClick={() => setCurveMode("realized")}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                curveMode === "realized" ? "bg-green-500 text-white" : "hover:bg-muted"
              }`}
            >
              rPNL
            </button>
            <button
              onClick={() => setCurveMode("unrealized")}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                curveMode === "unrealized" ? "bg-amber-500 text-white" : "hover:bg-muted"
              }`}
            >
              uPNL
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          {/* Timeframe buttons */}
          <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
            {[
              { value: "1", label: "24h" },
              { value: "7", label: "1W" },
              { value: "30", label: "1M" },
              { value: "all", label: "All" },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setEquityPeriod(option.value as "1" | "7" | "30" | "all")}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  equityPeriod === option.value
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {/* Chart mode buttons */}
          <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
            {[
              { value: "pnl", label: "PnL Chart" },
              { value: "accountValue", label: "Account Value" },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setChartMode(option.value as "pnl" | "accountValue")}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  chartMode === option.value
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : displayedCurve.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {curveMode === "unrealized"
              ? "No snapshots yet — keep this page or Global open and snapshots will accumulate (1/min)."
              : "No data for this period"}
          </div>
        ) : (
          <div className="h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={displayedCurve}
                margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorPositive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="colorNegative" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#ef4444" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="colorAmber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" strokeOpacity={0.3} />
                <XAxis
                  dataKey="xPos"
                  type="number"
                  domain={[0, displayedUniqueDays.length]}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  ticks={xAxisTicks}
                  tickFormatter={(value) => {
                    const index = Math.round(value - 0.4);
                    return displayedUniqueDays[index] || "";
                  }}
                  className="text-muted-foreground"
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  domain={yAxisDomain}
                  tickFormatter={(value) => isPrivateMode ? "$****" : `$${value.toFixed(0)}`}
                  className="text-muted-foreground"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                  formatter={(value: number | undefined) => [
                    isPrivateMode ? "$****" : (value !== undefined ? `$${value.toFixed(2)}` : "$0.00"),
                    chartMode === "pnl" ? "Cumulative P&L" : "Account Value",
                  ]}
                  labelFormatter={(label, payload) => {
                    if (payload && payload[0]?.payload?.dateTime) {
                      return payload[0].payload.dateTime;
                    }
                    return label;
                  }}
                />
                {chartMode === "pnl" && (
                  <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                )}
                {chartMode === "accountValue" && (
                  <ReferenceLine y={equityStartingBalance} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                )}
                <Area
                  type="linear"
                  dataKey={chartMode === "pnl" ? "pnl" : "accountValue"}
                  stroke={curveMode === "unrealized" ? "#f59e0b" : (isPositive ? "#22c55e" : "#ef4444")}
                  fill={curveMode === "unrealized" ? "url(#colorAmber)" : (isPositive ? "url(#colorPositive)" : "url(#colorNegative)")}
                  strokeWidth={1.5}
                  dot={false}
                  activeDot={{ r: 4, fill: curveMode === "unrealized" ? "#f59e0b" : (isPositive ? "#22c55e" : "#ef4444") }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
