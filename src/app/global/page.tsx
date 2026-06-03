"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  RefreshCw,
  Eye,
  EyeOff,
} from "lucide-react";
import { format, subDays } from "date-fns";
import { groupFillsIntoTrades, type HyperliquidFill } from "@/lib/hyperliquid";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { cn } from "@/lib/utils";

interface Position {
  exchange: "hyperliquid" | "blofin";
  coin: string;
  side: string;
  size: number;
  entryPrice: number;
  unrealizedPnl: number;
  uplRatio: number;
  leverage: number;
}

interface ExchangeData {
  accountValue: number;
  totalMarginUsed: number;
  totalUnrealizedPnl: number;
  positions: Position[];
}

interface GlobalData {
  hyperliquid: ExchangeData | null;
  blofin: ExchangeData | null;
  combined: ExchangeData;
}

interface HLFill {
  coin: string;
  px: string;
  sz: string;
  side: string;
  time: number;
  closedPnl: string;
  fee: string;
  tid: number;
}

interface BfPositionHistory {
  historyId: string;
  instId: string;
  realizedPnl: string;
  fee: string;
  updateTime: string;
}

interface BfRawTransfer {
  amount: string;
  ts: string;
  state: string;
  currency: string;
}

interface HLLedgerUpdate {
  time: number;
  hash: string;
  delta: { type: string; usdc?: string };
}

export default function GlobalPage() {
  const [data, setData] = useState<GlobalData | null>(null);
  const [hlFills, setHlFills] = useState<HLFill[]>([]);
  const [hlTransfers, setHlTransfers] = useState<HLLedgerUpdate[]>([]);
  const [bfPositions, setBfPositions] = useState<BfPositionHistory[]>([]);
  const [bfDeposits, setBfDeposits] = useState<BfRawTransfer[]>([]);
  const [bfWithdrawals, setBfWithdrawals] = useState<BfRawTransfer[]>([]);
  const [hlSnapshots, setHlSnapshots] = useState<{ ts: number; accountValue: number; unrealizedPnl: number }[]>([]);
  const [bfSnapshots, setBfSnapshots] = useState<{ ts: number; accountValue: number; unrealizedPnl: number }[]>([]);
  const [livePrices, setLivePrices] = useState<{ hl: Record<string, number>; bf: Record<string, number> }>({ hl: {}, bf: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [isPrivateMode, setIsPrivateMode] = useState(false);
  const [equityPeriod, setEquityPeriod] = useState<"7" | "30" | "90" | "all" | "custom">("all");
  const [curveMode, setCurveMode] = useState<"realized" | "unrealized">("realized");
  const [chartMode, setChartMode] = useState<"accountValue" | "pnl">("pnl");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("global-private-mode");
    if (saved === "true") setIsPrivateMode(true);
  }, []);

  const formatValue = (value: number, prefix = "$") => {
    if (isPrivateMode) return `${prefix}****`;
    return `${prefix}${(value ?? 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const togglePrivateMode = () => {
    setIsPrivateMode((prev) => {
      localStorage.setItem("global-private-mode", (!prev).toString());
      return !prev;
    });
  };

  const fetchData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      // Fetch account data from both exchanges
      const blofinCreds = {
        apiKey: localStorage.getItem("blofin-api-key") || "",
        apiSecret: localStorage.getItem("blofin-api-secret") || "",
        passphrase: localStorage.getItem("blofin-passphrase") || "",
      };

      const credInit: RequestInit = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(blofinCreds),
      };

      const [accountRes, hlFillsRes, hlTransfersRes, bfPosRes, bfTransfersRes, snapshotsRes] = await Promise.all([
        fetch("/api/global/account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blofinCreds }),
        }),
        fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "userFills",
            user: "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5",
          }),
        }),
        fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "userNonFundingLedgerUpdates",
            user: "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5",
          }),
        }),
        fetch("/api/blofin/positions-history", credInit),
        fetch("/api/blofin/transfers", credInit),
        fetch("/api/snapshots"),
      ]);

      if (accountRes.ok) {
        setData(await accountRes.json());
      }
      if (hlFillsRes.ok) {
        setHlFills(await hlFillsRes.json());
      }
      if (hlTransfersRes.ok) {
        const all: HLLedgerUpdate[] = await hlTransfersRes.json();
        setHlTransfers(
          all.filter((t) => t.delta?.type === "deposit" || t.delta?.type === "withdraw")
        );
      }
      if (bfPosRes.ok) {
        const data = await bfPosRes.json();
        setBfPositions(Array.isArray(data) ? data : []);
      }
      if (bfTransfersRes.ok) {
        const t = await bfTransfersRes.json();
        setBfDeposits(t.deposits || []);
        setBfWithdrawals(t.withdrawals || []);
      }
      if (snapshotsRes.ok) {
        const all: { exchange: string; ts: string; accountValue: number; unrealizedPnl: number }[] = await snapshotsRes.json();
        const hl = all
          .filter((s) => s.exchange === "hyperliquid")
          .map((s) => ({ ts: new Date(s.ts).getTime(), accountValue: s.accountValue, unrealizedPnl: s.unrealizedPnl }));
        const bf = all
          .filter((s) => s.exchange === "blofin")
          .map((s) => ({ ts: new Date(s.ts).getTime(), accountValue: s.accountValue, unrealizedPnl: s.unrealizedPnl }));
        setHlSnapshots(hl);
        setBfSnapshots(bf);
      }

      setLastRefresh(new Date());
    } catch (error) {
      console.error("Error fetching global data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(true), 30000);
    return () => clearInterval(interval);
  }, []);

  // Live mark prices — fast loop (3s) that only updates uPNL of open positions
  useEffect(() => {
    let cancelled = false;

    const fetchPrices = async () => {
      try {
        const [hlRes, bfRes] = await Promise.all([
          fetch("https://api.hyperliquid.xyz/info", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "allMids" }),
          }),
          fetch("https://openapi.blofin.com/api/v1/market/tickers"),
        ]);

        const hlPrices: Record<string, number> = {};
        const bfPrices: Record<string, number> = {};

        if (hlRes.ok) {
          const mids: Record<string, string> = await hlRes.json();
          for (const [coin, px] of Object.entries(mids)) {
            const v = parseFloat(px);
            if (!isNaN(v)) hlPrices[coin] = v;
          }
        }
        if (bfRes.ok) {
          const data = await bfRes.json();
          const tickers: { instId: string; markPx?: string; last?: string }[] = data?.data || [];
          for (const t of tickers) {
            const coin = t.instId?.split("-")[0];
            const v = parseFloat(t.markPx || t.last || "0");
            if (coin && !isNaN(v) && v > 0) bfPrices[coin] = v;
          }
        }
        if (!cancelled) setLivePrices({ hl: hlPrices, bf: bfPrices });
      } catch {
        // silent — keep previous prices
      }
    };

    fetchPrices();
    const id = setInterval(fetchPrices, 3000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const combined = data?.combined;
  const baseAccountValue = combined?.accountValue || 0;
  const totalMarginUsed = combined?.totalMarginUsed || 0;
  const baseTotalUnrealizedPnl = combined?.totalUnrealizedPnl || 0;
  const basePositions = combined?.positions || [];

  // Recompute uPNL per position using live mark prices when available
  const positions = useMemo(() => {
    return basePositions.map((p) => {
      const livePx = p.exchange === "hyperliquid"
        ? livePrices.hl[p.coin]
        : livePrices.bf[p.coin];
      if (!livePx || !p.entryPrice || !p.size) return p;
      const sign = p.side === "long" ? 1 : -1;
      const liveUnrealizedPnl = (livePx - p.entryPrice) * Math.abs(p.size) * sign;
      const margin = p.entryPrice * Math.abs(p.size) / Math.max(p.leverage || 1, 1);
      const liveUplRatio = margin > 0 ? liveUnrealizedPnl / margin : p.uplRatio;
      return { ...p, unrealizedPnl: liveUnrealizedPnl, uplRatio: liveUplRatio };
    });
  }, [basePositions, livePrices]);

  // Live aggregates
  const totalUnrealizedPnl = useMemo(() => {
    if (positions.length === 0) return baseTotalUnrealizedPnl;
    return positions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
  }, [positions, baseTotalUnrealizedPnl]);

  // Account value adjusted for live floating PnL
  const accountValue = baseAccountValue + (totalUnrealizedPnl - baseTotalUnrealizedPnl);

  // Build event-based equity curve combining HL + Blofin positions and transfers
  const { equityCurveBase, startingBalance } = useMemo(() => {
    if (
      hlFills.length === 0 &&
      bfPositions.length === 0 &&
      hlTransfers.length === 0 &&
      bfDeposits.length === 0 &&
      bfWithdrawals.length === 0
    ) {
      return { equityCurveBase: [], startingBalance: accountValue };
    }

    let startDate: Date;
    let endDate: Date | null = null;
    if (equityPeriod === "custom") {
      startDate = customFrom ? new Date(customFrom) : new Date(0);
      endDate = customTo ? new Date(customTo + "T23:59:59") : null;
    } else {
      const periodDays = equityPeriod === "all" ? 9999 : parseInt(equityPeriod);
      startDate = subDays(new Date(), periodDays);
    }
    const startTs = startDate.getTime();
    const endTs = endDate ? endDate.getTime() : Number.POSITIVE_INFINITY;

    type Event = { ts: number; pnlDelta: number; depositDelta: number };
    const events: Event[] = [];

    // HL closed trades (net of fees)
    if (hlFills.length > 0) {
      const filteredFills = hlFills.filter((f) => f.time >= startTs && f.time <= endTs);
      const hlTrades = groupFillsIntoTrades(filteredFills as unknown as HyperliquidFill[]);
      hlTrades
        .filter((t) => t.pnl !== 0)
        .forEach((t) =>
          events.push({
            ts: t.exitTime,
            pnlDelta: t.pnl - Math.abs(t.fees),
            depositDelta: 0,
          })
        );
    }

    // HL transfers
    hlTransfers
      .filter((t) => t.time >= startTs && t.time <= endTs)
      .forEach((t) => {
        const usdc = parseFloat(t.delta?.usdc || "0");
        const signed = t.delta.type === "withdraw" ? -Math.abs(usdc) : Math.abs(usdc);
        events.push({ ts: t.time, pnlDelta: 0, depositDelta: signed });
      });

    // Blofin closed positions (net of fees)
    bfPositions.forEach((p) => {
      const ts = parseInt(p.updateTime);
      if (isNaN(ts) || ts < startTs || ts > endTs) return;
      const pnl = parseFloat(p.realizedPnl || "0");
      const fee = parseFloat(p.fee || "0");
      if (pnl === 0) return;
      events.push({ ts, pnlDelta: pnl - Math.abs(fee), depositDelta: 0 });
    });

    // Blofin transfers (state "2" = success, USDT only — avoid mixing BTC amount as USD)
    bfDeposits
      .filter((d) => d.state === "2" && d.currency === "USDT")
      .forEach((d) => {
        const ts = parseInt(d.ts);
        if (isNaN(ts) || ts < startTs || ts > endTs) return;
        events.push({ ts, pnlDelta: 0, depositDelta: parseFloat(d.amount || "0") });
      });
    bfWithdrawals
      .filter((w) => w.state === "2" && w.currency === "USDT")
      .forEach((w) => {
        const ts = parseInt(w.ts);
        if (isNaN(ts) || ts < startTs || ts > endTs) return;
        events.push({ ts, pnlDelta: 0, depositDelta: -parseFloat(w.amount || "0") });
      });

    if (events.length === 0) {
      return { equityCurveBase: [], startingBalance: accountValue };
    }

    events.sort((a, b) => a.ts - b.ts);

    const periodPnl = events.reduce((s, e) => s + e.pnlDelta, 0);
    const periodNetDeposits = events.reduce((s, e) => s + e.depositDelta, 0);
    const startBal = accountValue - periodPnl - periodNetDeposits;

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
  }, [hlFills, hlTransfers, bfPositions, bfDeposits, bfWithdrawals, accountValue, equityPeriod, customFrom, customTo]);

  // Combine HL + BF snapshots into a unified time series (step-function: latest known per exchange)
  const combinedSnapshots = useMemo(() => {
    if (hlSnapshots.length === 0 && bfSnapshots.length === 0) return [];
    const hl = [...hlSnapshots].sort((a, b) => a.ts - b.ts);
    const bf = [...bfSnapshots].sort((a, b) => a.ts - b.ts);
    const allTs = Array.from(new Set([...hl.map((s) => s.ts), ...bf.map((s) => s.ts)])).sort((a, b) => a - b);
    let hi = 0,
      bi = 0;
    let lastHL = { accountValue: 0, unrealizedPnl: 0 };
    let lastBF = { accountValue: 0, unrealizedPnl: 0 };
    return allTs.map((ts) => {
      while (hi < hl.length && hl[hi].ts <= ts) {
        lastHL = hl[hi];
        hi++;
      }
      while (bi < bf.length && bf[bi].ts <= ts) {
        lastBF = bf[bi];
        bi++;
      }
      return {
        ts,
        accountValue: lastHL.accountValue + lastBF.accountValue,
        unrealizedPnl: lastHL.unrealizedPnl + lastBF.unrealizedPnl,
      };
    });
  }, [hlSnapshots, bfSnapshots]);

  const equityCurve = useMemo(() => {
    if (curveMode === "realized") return equityCurveBase;

    // uPNL mode: take the realized event curve as the base (so the curve covers the
    // same time range as rPNL) and overlay floating PnL from snapshots wherever we
    // have them. Before the first snapshot, floating = 0 → matches rPNL exactly.
    // After the first snapshot, the curve wiggles with the recorded floating.
    let startTs: number;
    let endTs: number = Number.POSITIVE_INFINITY;
    if (equityPeriod === "custom") {
      startTs = customFrom ? new Date(customFrom).getTime() : 0;
      endTs = customTo ? new Date(customTo + "T23:59:59").getTime() : Number.POSITIVE_INFINITY;
    } else {
      const periodDays = equityPeriod === "all" ? 9999 : parseInt(equityPeriod);
      startTs = subDays(new Date(), periodDays).getTime();
    }

    const filteredSnaps = combinedSnapshots.filter((s) => s.ts >= startTs && s.ts <= endTs);

    if (equityCurveBase.length === 0 && filteredSnaps.length === 0) return [];

    // startingBalance is back-computed from live equity (includes current floating).
    // The actual period-start "pure balance" excludes that floating.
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
      // cumDeposits = accountValue - startingBalance - pnl (inverse of how it was built)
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

    // Anchor a "Now" point so the curve ends at the live broker value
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
  }, [equityCurveBase, curveMode, totalUnrealizedPnl, combinedSnapshots, equityPeriod, customFrom, customTo, startingBalance]);

  // Lookup map for X axis tick formatter (idx -> date label)
  const dateByIdx = useMemo(() => {
    const m = new Map<number, string>();
    equityCurve.forEach((p) => m.set(p.idx, p.date));
    return m;
  }, [equityCurve]);

  const periodPnl = equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].pnl : 0;
  const periodPnlPercentage = startingBalance !== 0 ? (periodPnl / startingBalance) * 100 : 0;
  const isPositive = chartMode === "pnl"
    ? periodPnl >= 0
    : equityCurve.length > 0
      ? equityCurve[equityCurve.length - 1].accountValue >= startingBalance
      : true;

  const yAxisDomain = useMemo<[number, number]>(() => {
    if (equityCurve.length === 0) return [0, 100];
    const values = equityCurve.map((d) => (chartMode === "pnl" ? d.pnl : d.accountValue));
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal;
    const padding = range * 0.02 || 10;
    return [minVal - padding, maxVal + padding];
  }, [equityCurve, chartMode]);

  const periodLabel = (() => {
    switch (equityPeriod) {
      case "7": return "7d";
      case "30": return "30d";
      case "90": return "90d";
      case "all": return "All time";
      case "custom": return customFrom && customTo ? `${customFrom} → ${customTo}` : "Custom";
    }
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Global Portfolio</h1>
          <p className="text-muted-foreground">
            Combined overview across all exchanges
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastRefresh && (
            <span className="text-xs text-muted-foreground mr-2">
              Last update: {lastRefresh.toLocaleTimeString()}
            </span>
          )}
          <Button variant="outline" size="icon" onClick={togglePrivateMode}>
            {isPrivateMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchData()}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Account Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatValue(accountValue)}</div>
            <div className="flex gap-3 mt-1">
              {data?.hyperliquid && (
                <span className="text-xs text-muted-foreground">
                  HL: {formatValue(data.hyperliquid.accountValue)}
                </span>
              )}
              {data?.blofin && (
                <span className="text-xs text-muted-foreground">
                  BF: {formatValue(data.blofin.accountValue)}
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Floating P&L</CardTitle>
            {totalUnrealizedPnl >= 0 ? (
              <TrendingUp className="h-4 w-4 text-profit" />
            ) : (
              <TrendingDown className="h-4 w-4 text-loss" />
            )}
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalUnrealizedPnl >= 0 ? "text-profit" : "text-loss"}`}>
              {totalUnrealizedPnl >= 0 ? "+" : ""}{formatValue(totalUnrealizedPnl)}
            </div>
            <p className="text-xs text-muted-foreground">
              From {positions.length} open position{positions.length !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Margin Used</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatValue(totalMarginUsed)}</div>
            <p className="text-xs text-muted-foreground">
              {accountValue > 0 ? ((totalMarginUsed / accountValue) * 100).toFixed(1) : 0}% of total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatValue(accountValue - totalMarginUsed)}
            </div>
            <p className="text-xs text-muted-foreground">
              Combined available balance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Equity Curve */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Combined Equity Curve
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
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-muted rounded-lg w-fit">
              {[
                { value: "7", label: "1W" },
                { value: "30", label: "1M" },
                { value: "90", label: "3M" },
                { value: "all", label: "All" },
                { value: "custom", label: "Custom" },
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setEquityPeriod(option.value as typeof equityPeriod)}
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
            {equityPeriod === "custom" && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-8 px-2 text-sm rounded-md border border-border bg-background"
                />
                <span className="text-muted-foreground text-sm">→</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-8 px-2 text-sm rounded-md border border-border bg-background"
                />
              </div>
            )}
            <div className="flex items-center gap-1 p-1 bg-muted rounded-lg w-fit ml-auto">
              {[
                { value: "pnl", label: "PnL Chart" },
                { value: "accountValue", label: "Account Value" },
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setChartMode(option.value as "accountValue" | "pnl")}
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
              No synced trades yet. Sync trades from Hyperliquid or Blofin first.
            </div>
          ) : (
            <div className="h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={equityCurve} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="globalPositive" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22c55e" stopOpacity={0.6} />
                      <stop offset="100%" stopColor="#22c55e" stopOpacity={0.1} />
                    </linearGradient>
                    <linearGradient id="globalNegative" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ef4444" stopOpacity={0.6} />
                      <stop offset="100%" stopColor="#ef4444" stopOpacity={0.1} />
                    </linearGradient>
                    <linearGradient id="globalAmber" x1="0" y1="0" x2="0" y2="1">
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
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    domain={yAxisDomain}
                    tickFormatter={(value) => isPrivateMode ? "$****" : `$${value.toFixed(0)}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                    formatter={(value: number | undefined) => [
                      isPrivateMode ? "$****" : value !== undefined ? `$${value.toFixed(2)}` : "$0.00",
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
                    stroke={curveMode === "unrealized" ? "#f59e0b" : isPositive ? "#22c55e" : "#ef4444"}
                    fill={curveMode === "unrealized" ? "url(#globalAmber)" : isPositive ? "url(#globalPositive)" : "url(#globalNegative)"}
                    strokeWidth={1.5}
                    dot={false}
                    activeDot={{ r: 4, fill: curveMode === "unrealized" ? "#f59e0b" : isPositive ? "#22c55e" : "#ef4444" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Open Positions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            All Open Positions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : positions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No open positions across exchanges
            </div>
          ) : (
            <div className="space-y-3">
              {positions.map((pos) => {
                const isLong = pos.side === "long";
                return (
                  <div
                    key={`${pos.exchange}-${pos.coin}-${pos.side}`}
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center gap-4">
                      <CryptoIcon symbol={pos.coin} size="lg" className="h-10 w-10" />
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{pos.coin}</span>
                          <Badge variant={isLong ? "default" : "destructive"} className="text-xs">
                            {isLong ? "LONG" : "SHORT"}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {pos.leverage}x
                          </Badge>
                          <Badge
                            variant="secondary"
                            className={cn(
                              "text-[10px] px-1.5",
                              pos.exchange === "hyperliquid" ? "bg-blue-500/10 text-blue-400" : "bg-orange-500/10 text-orange-400"
                            )}
                          >
                            {pos.exchange === "hyperliquid" ? "HL" : "BF"}
                          </Badge>
                        </div>
                        <span className="text-sm text-muted-foreground">
                          Size: {Math.abs(pos.size).toFixed(4)} @ ${pos.entryPrice.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-semibold ${pos.unrealizedPnl >= 0 ? "text-profit" : "text-loss"}`}>
                        {pos.unrealizedPnl >= 0 ? "+" : ""}{formatValue(pos.unrealizedPnl)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        ROE: {(pos.uplRatio * 100).toFixed(2)}%
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Total */}
              <div className="flex justify-between items-center pt-3 border-t border-border">
                <span className="font-medium text-muted-foreground">Total Floating P&L</span>
                <span className={cn("text-lg font-bold", totalUnrealizedPnl >= 0 ? "text-profit" : "text-loss")}>
                  {totalUnrealizedPnl >= 0 ? "+" : ""}{formatValue(totalUnrealizedPnl)}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Exchange Breakdown */}
      <div className="grid gap-4 md:grid-cols-2">
        {data?.hyperliquid && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <img src="/hyperliquid.png" alt="HL" className="h-5 w-5" />
                Hyperliquid
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">Account Value</span>
                <span className="font-medium">{formatValue(data.hyperliquid.accountValue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">Floating P&L</span>
                <span className={cn("font-medium", data.hyperliquid.totalUnrealizedPnl >= 0 ? "text-profit" : "text-loss")}>
                  {data.hyperliquid.totalUnrealizedPnl >= 0 ? "+" : ""}{formatValue(data.hyperliquid.totalUnrealizedPnl)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">Positions</span>
                <span className="font-medium">{data.hyperliquid.positions.length}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {data?.blofin && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <img src="/blofin.png" alt="BF" className="h-5 w-5" />
                Blofin
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">Account Value</span>
                <span className="font-medium">{formatValue(data.blofin.accountValue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">Floating P&L</span>
                <span className={cn("font-medium", data.blofin.totalUnrealizedPnl >= 0 ? "text-profit" : "text-loss")}>
                  {data.blofin.totalUnrealizedPnl >= 0 ? "+" : ""}{formatValue(data.blofin.totalUnrealizedPnl)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground text-sm">Positions</span>
                <span className="font-medium">{data.blofin.positions.length}</span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
