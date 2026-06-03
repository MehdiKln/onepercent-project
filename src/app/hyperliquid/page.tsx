"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  RefreshCw,
  ExternalLink,
  ArrowDownToLine,
  ArrowUpFromLine
} from "lucide-react";
import { format } from "date-fns";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { HyperliquidPrivacyToggle } from "@/components/hyperliquid/privacy-toggle";
import { HyperliquidEquityCurve, HLPortfolioSnapshot } from "@/components/hyperliquid/hyperliquid-equity-curve";
import { useHyperliquid } from "@/contexts/hyperliquid-context";

interface AccountState {
  marginSummary: {
    accountValue: string;
    totalMarginUsed: string;
    totalNtlPos: string;
    totalRawUsd: string;
  };
  withdrawable: string;
  assetPositions: {
    position: {
      coin: string;
      entryPx: string;
      leverage: { type: string; value: number };
      liquidationPx: string;
      marginUsed: string;
      positionValue: string;
      returnOnEquity: string;
      szi: string;
      unrealizedPnl: string;
    };
  }[];
}

interface Transfer {
  time: number;
  hash: string;
  delta: {
    type: string;
    usdc: string;
    nonce?: number;
    fee?: string;
  };
}

const DEFAULT_WALLET = "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5";

interface Fill {
  time: number;
  closedPnl: string;
  fee: string;
}

export default function HyperliquidPortfolioPage() {
  const [accountState, setAccountState] = useState<AccountState | null>(null);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [fills, setFills] = useState<Fill[]>([]);
  const [snapshots, setSnapshots] = useState<HLPortfolioSnapshot[]>([]);
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const { formatValue } = useHyperliquid();

  const fetchAccountState = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      // Fetch account state
      const accountResponse = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "clearinghouseState",
          user: DEFAULT_WALLET,
        }),
      });

      if (accountResponse.ok) {
        const data = await accountResponse.json();
        setAccountState(data);
        setLastRefresh(new Date());

        // Fire-and-forget snapshot capture (rate-limited server-side)
        const accountValue = parseFloat(data?.marginSummary?.accountValue || "0");
        const totalMarginUsed = parseFloat(data?.marginSummary?.totalMarginUsed || "0");
        const totalUnrealizedPnl = (data?.assetPositions || []).reduce(
          (sum: number, p: { position: { unrealizedPnl: string } }) =>
            sum + parseFloat(p.position?.unrealizedPnl || "0"),
          0
        );
        fetch("/api/snapshots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exchange: "hyperliquid",
            accountValue,
            unrealizedPnl: totalUnrealizedPnl,
            marginUsed: totalMarginUsed,
          }),
        }).catch(() => {});
      }

      // Fetch transfers (deposits & withdrawals)
      const transfersResponse = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "userNonFundingLedgerUpdates",
          user: DEFAULT_WALLET,
        }),
      });

      if (transfersResponse.ok) {
        const transfersData = await transfersResponse.json();
        // Filter only deposits and withdrawals
        const depositsWithdrawals = transfersData.filter((t: Transfer) =>
          t.delta.type === "deposit" || t.delta.type === "withdraw"
        );
        setTransfers(depositsWithdrawals);
      }

      // Fetch fills for equity curve
      const fillsResponse = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "userFills",
          user: DEFAULT_WALLET,
        }),
      });

      if (fillsResponse.ok) {
        const fillsData = await fillsResponse.json();
        setFills(fillsData);
      }

      // Fetch HL snapshots for uPNL curve
      const snapshotsResponse = await fetch("/api/snapshots?exchange=hyperliquid");
      if (snapshotsResponse.ok) {
        const snapData: { ts: string; accountValue: number; unrealizedPnl: number }[] = await snapshotsResponse.json();
        setSnapshots(
          snapData.map((s) => ({
            ts: new Date(s.ts).getTime(),
            accountValue: s.accountValue,
            unrealizedPnl: s.unrealizedPnl,
          }))
        );
      }
    } catch (error) {
      console.error("Error fetching account state:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccountState();
    const interval = setInterval(() => fetchAccountState(true), 30000);
    return () => clearInterval(interval);
  }, []);

  // Live mark prices — fast loop (3s) for real-time uPNL on open positions
  useEffect(() => {
    let cancelled = false;
    const fetchPrices = async () => {
      try {
        const res = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "allMids" }),
        });
        if (!res.ok) return;
        const mids: Record<string, string> = await res.json();
        if (cancelled) return;
        const next: Record<string, number> = {};
        for (const [coin, px] of Object.entries(mids)) {
          const v = parseFloat(px);
          if (!isNaN(v)) next[coin] = v;
        }
        setLivePrices(next);
      } catch {
        // silent
      }
    };
    fetchPrices();
    const id = setInterval(fetchPrices, 3000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // Recompute open-position uPNL from live prices
  const livePositions = useMemo(() => {
    if (!accountState?.assetPositions) return [];
    return accountState.assetPositions
      .filter((p) => parseFloat(p.position.szi) !== 0)
      .map((p) => {
        const szi = parseFloat(p.position.szi);
        const entry = parseFloat(p.position.entryPx);
        const livePx = livePrices[p.position.coin];
        const baseUpnl = parseFloat(p.position.unrealizedPnl || "0");
        if (!livePx || !entry) {
          return { coin: p.position.coin, unrealizedPnl: baseUpnl };
        }
        // szi sign indicates direction (positive = long)
        const liveUpnl = (livePx - entry) * szi;
        return { coin: p.position.coin, unrealizedPnl: liveUpnl };
      });
  }, [accountState, livePrices]);

  const liveTotalUnrealizedPnl = useMemo(() => {
    if (livePositions.length === 0) {
      return accountState?.assetPositions?.reduce(
        (sum, pos) => sum + parseFloat(pos.position.unrealizedPnl || "0"),
        0
      ) || 0;
    }
    return livePositions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
  }, [livePositions, accountState]);

  const baseAccountValue = accountState?.marginSummary?.accountValue
    ? parseFloat(accountState.marginSummary.accountValue)
    : 0;
  const totalMarginUsed = accountState?.marginSummary?.totalMarginUsed
    ? parseFloat(accountState.marginSummary.totalMarginUsed)
    : 0;
  const withdrawable = accountState?.withdrawable
    ? parseFloat(accountState.withdrawable)
    : 0;
  const baseTotalUnrealizedPnl = accountState?.assetPositions?.reduce(
    (sum, pos) => sum + parseFloat(pos.position.unrealizedPnl || "0"),
    0
  ) || 0;
  const totalUnrealizedPnl = liveTotalUnrealizedPnl;
  // Adjust account value for live floating PnL
  const accountValue = baseAccountValue + (totalUnrealizedPnl - baseTotalUnrealizedPnl);
  const openPositionsCount = accountState?.assetPositions?.filter(
    p => parseFloat(p.position.szi) !== 0
  ).length || 0;

  // Calculate total deposits and withdrawals
  const totalDeposits = transfers
    .filter(t => t.delta.type === "deposit")
    .reduce((sum, t) => sum + parseFloat(t.delta.usdc || "0"), 0);
  const totalWithdrawals = transfers
    .filter(t => t.delta.type === "withdraw")
    .reduce((sum, t) => sum + Math.abs(parseFloat(t.delta.usdc || "0")), 0);
  const netDeposits = totalDeposits - totalWithdrawals;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Hyperliquid Portfolio</h1>
          <p className="text-muted-foreground">
            Real-time overview of your Hyperliquid account
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastRefresh && (
            <span className="text-xs text-muted-foreground mr-2">
              Last update: {lastRefresh.toLocaleTimeString()}
            </span>
          )}
          <HyperliquidPrivacyToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchAccountState()}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <a
            href={`https://app.hyperliquid.xyz/trade`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm">
              <ExternalLink className="h-4 w-4 mr-2" />
              Open Hyperliquid
            </Button>
          </a>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Account Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatValue(accountValue)}
            </div>
            <p className="text-xs text-muted-foreground">
              Total account equity
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unrealized P&L</CardTitle>
            {totalUnrealizedPnl >= 0 ? (
              <TrendingUp className="h-4 w-4 text-profit" />
            ) : (
              <TrendingDown className="h-4 w-4 text-loss" />
            )}
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalUnrealizedPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
              {totalUnrealizedPnl >= 0 ? '+' : ''}{formatValue(totalUnrealizedPnl)}
            </div>
            <p className="text-xs text-muted-foreground">
              From {openPositionsCount} open position{openPositionsCount !== 1 ? 's' : ''}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Margin Used</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatValue(totalMarginUsed)}
            </div>
            <p className="text-xs text-muted-foreground">
              {accountValue > 0 ? ((totalMarginUsed / accountValue) * 100).toFixed(1) : 0}% of account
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
              {formatValue(withdrawable)}
            </div>
            <p className="text-xs text-muted-foreground">
              Withdrawable balance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Equity Curve */}
      <HyperliquidEquityCurve
        fills={fills}
        transfers={transfers}
        snapshots={snapshots}
        currentUnrealizedPnl={totalUnrealizedPnl}
        isLoading={isLoading}
      />

      {/* Positions & Transfers */}
      <Card>
        <Tabs defaultValue="positions">
          <CardHeader>
            <div className="flex items-center justify-between">
              <TabsList>
                <TabsTrigger value="positions" className="gap-2">
                  <Activity className="h-4 w-4" />
                  Open Positions
                </TabsTrigger>
                <TabsTrigger value="transfers" className="gap-2">
                  <Wallet className="h-4 w-4" />
                  Deposits & Withdrawals
                </TabsTrigger>
              </TabsList>
            </div>
          </CardHeader>
          <CardContent>
            <TabsContent value="positions" className="mt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : openPositionsCount === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No open positions
                </div>
              ) : (
                <div className="space-y-3">
                  {accountState?.assetPositions
                    ?.filter(p => parseFloat(p.position.szi) !== 0)
                    .map((pos) => {
                      const size = parseFloat(pos.position.szi);
                      const baseUpnl = parseFloat(pos.position.unrealizedPnl);
                      const entryPrice = parseFloat(pos.position.entryPx);
                      const leverage = pos.position.leverage.value;
                      const isLong = size > 0;
                      const livePx = livePrices[pos.position.coin];
                      const unrealizedPnl = livePx && entryPrice
                        ? (livePx - entryPrice) * size
                        : baseUpnl;
                      const margin = entryPrice * Math.abs(size) / Math.max(leverage, 1);
                      const liveRoe = margin > 0
                        ? unrealizedPnl / margin
                        : parseFloat(pos.position.returnOnEquity);

                      return (
                        <div
                          key={pos.position.coin}
                          className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                        >
                          <div className="flex items-center gap-4">
                            <CryptoIcon symbol={pos.position.coin} size="lg" className="h-10 w-10" />
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold">{pos.position.coin}</span>
                                <Badge variant={isLong ? "default" : "destructive"} className="text-xs">
                                  {isLong ? "LONG" : "SHORT"}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {leverage}x
                                </Badge>
                              </div>
                              <span className="text-sm text-muted-foreground">
                                Size: {Math.abs(size).toFixed(4)} @ ${entryPrice.toFixed(2)}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className={`font-semibold ${unrealizedPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
                              {unrealizedPnl >= 0 ? '+' : ''}{formatValue(unrealizedPnl)}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              ROE: {(liveRoe * 100).toFixed(2)}%
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="transfers" className="mt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : transfers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No deposits or withdrawals
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Summary */}
                  <div className="grid grid-cols-3 gap-4 p-4 rounded-lg bg-muted/30">
                    <div>
                      <p className="text-xs text-muted-foreground">Total Deposits</p>
                      <p className="text-lg font-semibold text-profit">+{formatValue(totalDeposits)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total Withdrawals</p>
                      <p className="text-lg font-semibold text-loss">-{formatValue(totalWithdrawals)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Net Deposits</p>
                      <p className={`text-lg font-semibold ${netDeposits >= 0 ? 'text-profit' : 'text-loss'}`}>
                        {netDeposits >= 0 ? '+' : ''}{formatValue(netDeposits)}
                      </p>
                    </div>
                  </div>

                  {/* Transfers List */}
                  <div className="space-y-2">
                    {transfers
                      .sort((a, b) => b.time - a.time)
                      .map((transfer) => {
                        const isDeposit = transfer.delta.type === "deposit";
                        const amount = Math.abs(parseFloat(transfer.delta.usdc || "0"));

                        return (
                          <div
                            key={transfer.hash}
                            className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                          >
                            <div className="flex items-center gap-3">
                              <div className={`p-2 rounded-full ${isDeposit ? 'bg-profit/10' : 'bg-loss/10'}`}>
                                {isDeposit ? (
                                  <ArrowDownToLine className="h-4 w-4 text-profit" />
                                ) : (
                                  <ArrowUpFromLine className="h-4 w-4 text-loss" />
                                )}
                              </div>
                              <div>
                                <p className="font-medium">{isDeposit ? 'Deposit' : 'Withdrawal'}</p>
                                <p className="text-xs text-muted-foreground">
                                  {format(new Date(transfer.time), "MMM d, yyyy HH:mm")}
                                </p>
                              </div>
                            </div>
                            <div className={`font-semibold ${isDeposit ? 'text-profit' : 'text-loss'}`}>
                              {isDeposit ? '+' : '-'}{formatValue(amount)}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      {/* Wallet Info */}
      <Card>
        <CardHeader>
          <CardTitle>Connected Wallet</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <code className="text-sm bg-muted px-2 py-1 rounded font-mono">
              {DEFAULT_WALLET}
            </code>
            <Badge variant="outline" className="text-xs">
              <span className="w-2 h-2 rounded-full bg-profit mr-1.5"></span>
              Connected
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
