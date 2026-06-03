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
import { Badge } from "@/components/ui/badge";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { useBlofin } from "@/contexts/blofin-context";
import { cn } from "@/lib/utils";

export interface BlofinClosedPosition {
  historyId: string;
  ts: number; // exit time in ms
  pnl: number;
  fee: number;
}

export interface BlofinTransfer {
  ts: number; // ms
  amount: number; // signed: + deposit, - withdrawal
}

export interface BlofinOpenPositionLite {
  coin: string;
  side: string;
  size: number;
  entryPrice: number;
  markPrice: number;
  leverage: number;
  unrealizedPnl: number;
}

export interface PortfolioSnapshotPoint {
  ts: number; // ms
  accountValue: number;
  unrealizedPnl: number;
}

interface BlofinEquityCurveProps {
  positions: BlofinClosedPosition[];
  transfers: BlofinTransfer[];
  openPositions: BlofinOpenPositionLite[];
  totalUnrealizedPnl: number;
  currentEquity: number;
  snapshots: PortfolioSnapshotPoint[];
  isLoading: boolean;
}

type ChartMode = "accountValue" | "pnl";
type CurveMode = "realized" | "unrealized";

export function BlofinEquityCurve({
  positions,
  transfers,
  openPositions,
  totalUnrealizedPnl,
  currentEquity,
  snapshots,
  isLoading,
}: BlofinEquityCurveProps) {
  const [equityPeriod, setEquityPeriod] = useState<"7" | "30" | "90" | "all">("all");
  const [chartMode, setChartMode] = useState<ChartMode>("pnl");
  const [curveMode, setCurveMode] = useState<CurveMode>("realized");

  const { isPrivateMode } = useBlofin();

  // Build base curve from closed positions (net of fees) + transfers, anchored to currentEquity
  const { equityCurveBase, startingBalance } = useMemo(() => {
    if (positions.length === 0 && transfers.length === 0) {
      return { equityCurveBase: [], startingBalance: currentEquity };
    }

    const periodDays = equityPeriod === "all" ? 9999 : parseInt(equityPeriod);
    const cutoffDate = subDays(new Date(), periodDays);
    const cutoffTs = cutoffDate.getTime();

    const filteredPositions = positions
      .filter((p) => p.ts >= cutoffTs)
      .sort((a, b) => a.ts - b.ts);

    const filteredTransfers = transfers
      .filter((t) => t.ts >= cutoffTs)
      .sort((a, b) => a.ts - b.ts);

    if (filteredPositions.length === 0 && filteredTransfers.length === 0) {
      return { equityCurveBase: [], startingBalance: currentEquity };
    }

    // Period totals — Blofin's realizedPnl is already net of fees, don't subtract again
    const periodPnl = filteredPositions.reduce((sum, p) => sum + p.pnl, 0);
    const periodNetDeposits = filteredTransfers.reduce(
      (sum, t) => sum + t.amount,
      0
    );

    // Anchor: starting balance such that startingBalance + periodPnl + periodNetDeposits == currentEquity
    const startBal = currentEquity - periodPnl - periodNetDeposits;

    type Event = {
      ts: number;
      pnlDelta: number;
      depositDelta: number;
    };

    const events: Event[] = [
      ...filteredPositions.map((p) => ({
        ts: p.ts,
        pnlDelta: p.pnl,
        depositDelta: 0,
      })),
      ...filteredTransfers.map((t) => ({
        ts: t.ts,
        pnlDelta: 0,
        depositDelta: t.amount,
      })),
    ].sort((a, b) => a.ts - b.ts);

    let cumulativePnl = 0;
    let cumulativeDeposits = 0;

    const curve = events.map((e, i) => {
      cumulativePnl += e.pnlDelta;
      cumulativeDeposits += e.depositDelta;
      return {
        idx: i,
        ts: e.ts,
        date: format(new Date(e.ts), "MMM d"),
        dateTime: format(new Date(e.ts), "MMM d, HH:mm"),
        pnl: cumulativePnl,
        accountValue: startBal + cumulativePnl + cumulativeDeposits,
      };
    });

    return { equityCurveBase: curve, startingBalance: startBal };
  }, [positions, transfers, currentEquity, equityPeriod]);

  // For uPNL mode, overlay floating PnL on top of the realized event curve so the curve
  // covers the same time range as rPNL. Before the first snapshot we have no floating
  // data, so the curve matches rPNL exactly; once snapshots arrive it wiggles with the
  // recorded floating PnL.
  const equityCurve = useMemo(() => {
    if (curveMode === "realized") return equityCurveBase;

    const periodDays = equityPeriod === "all" ? 9999 : parseInt(equityPeriod);
    const cutoffTs = subDays(new Date(), periodDays).getTime();
    const filteredSnaps = snapshots
      .filter((s) => s.ts >= cutoffTs)
      .sort((a, b) => a.ts - b.ts);

    if (equityCurveBase.length === 0 && filteredSnaps.length === 0) return [];

    // startingBalance is derived from currentEquity (live, includes floating). Strip
    // floating out so the baseline reflects the pure period-start balance.
    const baselineBalance = startingBalance - totalUnrealizedPnl;

    type Pt = {
      ts: number;
      cumRealized: number;
      cumDeposits: number;
      unrealized: number;
      kind: "event" | "snap";
    };

    const points: Pt[] = [];
    for (const p of equityCurveBase) {
      const cumDeposits = p.accountValue - startingBalance - p.pnl;
      points.push({
        ts: p.ts,
        cumRealized: p.pnl,
        cumDeposits,
        unrealized: 0,
        kind: "event",
      });
    }
    for (const s of filteredSnaps) {
      points.push({
        ts: s.ts,
        cumRealized: 0,
        cumDeposits: 0,
        unrealized: s.unrealizedPnl,
        kind: "snap",
      });
    }
    points.sort((a, b) => a.ts - b.ts);

    let lastCumRealized = 0;
    let lastCumDeposits = 0;
    let lastUnrealized = 0;

    const merged = points.map((pt, i) => {
      if (pt.kind === "event") {
        lastCumRealized = pt.cumRealized;
        lastCumDeposits = pt.cumDeposits;
      } else {
        lastUnrealized = pt.unrealized;
      }
      return {
        idx: i,
        ts: pt.ts,
        date: format(new Date(pt.ts), "MMM d"),
        dateTime: format(new Date(pt.ts), "MMM d, HH:mm"),
        pnl: lastCumRealized + lastUnrealized,
        accountValue: baselineBalance + lastCumRealized + lastCumDeposits + lastUnrealized,
      };
    });

    // Anchor a "Now" point with the live floating PnL so the curve ends at the live equity
    const lastTs = merged.length > 0 ? merged[merged.length - 1].ts : 0;
    if (Date.now() - lastTs > 30_000) {
      merged.push({
        idx: merged.length,
        ts: Date.now(),
        date: format(new Date(), "MMM d"),
        dateTime: format(new Date(), "MMM d, HH:mm"),
        pnl: lastCumRealized + totalUnrealizedPnl,
        accountValue: baselineBalance + lastCumRealized + lastCumDeposits + totalUnrealizedPnl,
      });
    }

    return merged;
  }, [equityCurveBase, curveMode, totalUnrealizedPnl, snapshots, equityPeriod, startingBalance]);

  // Lookup map from idx -> date string for the X axis tick formatter
  const dateByIdx = useMemo(() => {
    const m = new Map<number, string>();
    equityCurve.forEach((p) => m.set(p.idx, p.date));
    return m;
  }, [equityCurve]);

  const periodPnl = useMemo(() => {
    if (equityCurve.length === 0) return 0;
    return equityCurve[equityCurve.length - 1].pnl;
  }, [equityCurve]);

  const periodPnlPercentage = useMemo(() => {
    if (startingBalance === 0) return 0;
    return (periodPnl / startingBalance) * 100;
  }, [periodPnl, startingBalance]);

  const isPositive = chartMode === "pnl"
    ? periodPnl >= 0
    : equityCurve.length > 0
      ? equityCurve[equityCurve.length - 1].accountValue >= startingBalance
      : true;

  const periodLabel = useMemo(() => {
    switch (equityPeriod) {
      case "7": return "7d";
      case "30": return "30d";
      case "90": return "90d";
      case "all": return "All time";
      default: return "";
    }
  }, [equityPeriod]);

  const yAxisDomain = useMemo<[number, number]>(() => {
    if (equityCurve.length === 0) return [0, 100];
    const values = equityCurve.map((d) => (chartMode === "pnl" ? d.pnl : d.accountValue));
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal;
    const padding = range * 0.02 || 10;
    return [minVal - padding, maxVal + padding];
  }, [equityCurve, chartMode]);

  const stroke = curveMode === "unrealized"
    ? "#f59e0b"
    : isPositive
      ? "#22c55e"
      : "#ef4444";
  const fillId = curveMode === "unrealized"
    ? "blofinColorAmber"
    : isPositive
      ? "blofinColorPositive"
      : "blofinColorNegative";

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Equity Curve
            </CardTitle>
            {!isLoading && equityCurve.length > 0 && (
              <div className="flex items-baseline gap-3 mt-2">
                <span className={`text-2xl font-bold ${periodPnl >= 0 ? "text-green-500" : "text-red-500"}`}>
                  {isPrivateMode ? "$****" : `${periodPnl >= 0 ? "+" : ""}$${periodPnl.toFixed(2)}`}
                </span>
                <span className={`text-sm ${periodPnlPercentage >= 0 ? "text-green-500" : "text-red-500"}`}>
                  {isPrivateMode ? "**%" : `${periodPnlPercentage >= 0 ? "+" : ""}${periodPnlPercentage.toFixed(2)}%`}
                </span>
                <span className="text-sm text-muted-foreground">{periodLabel}</span>
              </div>
            )}
          </div>
          <div className="flex rounded-lg border border-border overflow-hidden">
            <button
              onClick={() => setCurveMode("realized")}
              className={cn(
                "px-3 py-1 text-xs font-medium transition-colors",
                curveMode === "realized" ? "bg-green-500 text-white" : "hover:bg-muted"
              )}
            >
              rPNL
            </button>
            <button
              onClick={() => setCurveMode("unrealized")}
              className={cn(
                "px-3 py-1 text-xs font-medium transition-colors",
                curveMode === "unrealized" ? "bg-amber-500 text-white" : "hover:bg-muted"
              )}
            >
              uPNL
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1 p-1 bg-muted rounded-lg w-fit">
            {[
              { value: "7", label: "1W" },
              { value: "30", label: "1M" },
              { value: "90", label: "3M" },
              { value: "all", label: "All" },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setEquityPeriod(option.value as "7" | "30" | "90" | "all")}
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
          <div className="flex items-center gap-1 p-1 bg-muted rounded-lg w-fit">
            {[
              { value: "pnl", label: "PnL Chart" },
              { value: "accountValue", label: "Account Value" },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setChartMode(option.value as ChartMode)}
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
        ) : equityCurve.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No data for this period
          </div>
        ) : (
          <div className="h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={equityCurve} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="blofinColorPositive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="blofinColorNegative" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#ef4444" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="blofinColorAmber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" strokeOpacity={0.3} />
                <XAxis
                  dataKey="idx"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => dateByIdx.get(Math.round(value)) || ""}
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
                  <ReferenceLine y={startingBalance} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                )}
                <Area
                  type="linear"
                  dataKey={chartMode === "pnl" ? "pnl" : "accountValue"}
                  stroke={stroke}
                  fill={`url(#${fillId})`}
                  strokeWidth={1.5}
                  dot={false}
                  activeDot={{ r: 4, fill: stroke }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Open Positions under chart in uPNL mode */}
        {curveMode === "unrealized" && openPositions.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Open Positions</p>
            {openPositions.map((pos) => (
              <div
                key={pos.coin + pos.side}
                className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30 text-sm"
              >
                <div className="flex items-center gap-2">
                  <CryptoIcon symbol={pos.coin} size="sm" className="h-5 w-5" />
                  <span className="font-medium">{pos.coin}</span>
                  <Badge variant={pos.side === "long" ? "default" : "destructive"} className="text-[10px] px-1.5 py-0">
                    {pos.side === "long" ? "LONG" : "SHORT"} {pos.leverage}x
                  </Badge>
                </div>
                <span className={cn("font-semibold", pos.unrealizedPnl >= 0 ? "text-profit" : "text-loss")}>
                  {isPrivateMode ? "$****" : `${pos.unrealizedPnl >= 0 ? "+" : ""}$${pos.unrealizedPnl.toFixed(2)}`}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t border-border text-sm">
              <span className="text-muted-foreground font-medium">Total uPNL</span>
              <span className={cn("font-bold", totalUnrealizedPnl >= 0 ? "text-profit" : "text-loss")}>
                {isPrivateMode ? "$****" : `${totalUnrealizedPnl >= 0 ? "+" : ""}$${totalUnrealizedPnl.toFixed(2)}`}
              </span>
            </div>
          </div>
        )}
        {curveMode === "unrealized" && openPositions.length === 0 && !isLoading && (
          <p className="mt-4 text-xs text-muted-foreground text-center">
            No open positions found.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
