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
  ArrowUpFromLine,
} from "lucide-react";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { BlofinPrivacyToggle } from "@/components/blofin/privacy-toggle";
import {
  BlofinEquityCurve,
  BlofinClosedPosition,
  BlofinTransfer,
  PortfolioSnapshotPoint,
} from "@/components/blofin/blofin-equity-curve";
import { useBlofin } from "@/contexts/blofin-context";

interface RawPositionHistory {
  historyId: string;
  updateTime: string;
  realizedPnl: string;
  fee: string;
}

interface BlofinAccountData {
  equity: number;
  available: number;
  frozen: number;
  totalUpl: number;
  totalMarginUsed: number;
  totalUnrealizedPnl: number;
  openPositionsCount: number;
  positions: {
    coin: string;
    instId: string;
    side: string;
    size: number;
    entryPrice: number;
    markPrice: number;
    liquidationPrice: number;
    leverage: number;
    margin: number;
    unrealizedPnl: number;
    uplRatio: number;
    notionalUsd: number;
  }[];
}

interface TransfersData {
  deposits: { currency: string; chain: string; amount: string; state: string; ts: string }[];
  withdrawals: { currency: string; chain: string; amount: string; fee: string; state: string; ts: string }[];
  totalDeposits: number;
  totalWithdrawals: number;
  netDeposits: number;
}

export default function BlofinPortfolioPage() {
  const [accountData, setAccountData] = useState<BlofinAccountData | null>(null);
  const [transfersData, setTransfersData] = useState<TransfersData | null>(null);
  const [rawPositions, setRawPositions] = useState<RawPositionHistory[]>([]);
  const [snapshots, setSnapshots] = useState<PortfolioSnapshotPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingTransfers, setIsLoadingTransfers] = useState(false);
  const [isLoadingCurve, setIsLoadingCurve] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const { formatValue, getCredentials } = useBlofin();

  const fetchAccountData = async () => {
    setIsLoading(true);
    try {
      const creds = getCredentials();
      let response: Response;

      if (creds) {
        response = await fetch("/api/blofin/account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(creds),
        });
      } else {
        response = await fetch("/api/blofin/account");
      }

      if (response.ok) {
        const data = await response.json();
        setAccountData(data);
        setLastRefresh(new Date());
      }
    } catch (error) {
      console.error("Error fetching Blofin account:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTransfers = async () => {
    setIsLoadingTransfers(true);
    try {
      const creds = getCredentials();
      let response: Response;

      if (creds) {
        response = await fetch("/api/blofin/transfers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(creds),
        });
      } else {
        response = await fetch("/api/blofin/transfers");
      }

      if (response.ok) {
        const data = await response.json();
        setTransfersData(data);
      }
    } catch (error) {
      console.error("Error fetching Blofin transfers:", error);
    } finally {
      setIsLoadingTransfers(false);
    }
  };

  const fetchEquityCurveData = async () => {
    setIsLoadingCurve(true);
    try {
      const creds = getCredentials();
      const credInit: RequestInit = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: creds ? JSON.stringify(creds) : "{}",
      };

      const [posRes, snapshotsRes] = await Promise.all([
        fetch("/api/blofin/positions-history", credInit),
        fetch("/api/snapshots?exchange=blofin"),
      ]);

      if (posRes.ok) {
        const data = await posRes.json();
        setRawPositions(Array.isArray(data) ? data : []);
      }
      if (snapshotsRes.ok) {
        const data: { ts: string; accountValue: number; unrealizedPnl: number }[] = await snapshotsRes.json();
        setSnapshots(
          data.map((s) => ({
            ts: new Date(s.ts).getTime(),
            accountValue: s.accountValue,
            unrealizedPnl: s.unrealizedPnl,
          }))
        );
      }
    } catch (error) {
      console.error("Error fetching Blofin equity curve data:", error);
    } finally {
      setIsLoadingCurve(false);
    }
  };

  const handleRefresh = () => {
    fetchAccountData();
    fetchTransfers();
    fetchEquityCurveData();
  };

  useEffect(() => {
    fetchAccountData();
    fetchTransfers();
    fetchEquityCurveData();
    const interval = setInterval(fetchAccountData, 30000);
    return () => clearInterval(interval);
  }, []);

  const closedPositions = useMemo<BlofinClosedPosition[]>(() => {
    return rawPositions
      .map((p) => ({
        historyId: p.historyId,
        ts: parseInt(p.updateTime),
        pnl: parseFloat(p.realizedPnl || "0"),
        fee: parseFloat(p.fee || "0"),
      }))
      .filter((p) => !isNaN(p.ts));
  }, [rawPositions]);

  const curveTransfers = useMemo<BlofinTransfer[]>(() => {
    if (!transfersData) return [];
    const dep = transfersData.deposits
      .filter((d) => d.state === "2" && d.currency === "USDT")
      .map((d) => ({ ts: parseInt(d.ts), amount: parseFloat(d.amount || "0") }));
    const wd = transfersData.withdrawals
      .filter((w) => w.state === "2" && w.currency === "USDT")
      .map((w) => ({ ts: parseInt(w.ts), amount: -parseFloat(w.amount || "0") }));
    return [...dep, ...wd].filter((t) => !isNaN(t.ts) && !isNaN(t.amount));
  }, [transfersData]);

  const equity = accountData?.equity || 0;
  const totalMarginUsed = accountData?.totalMarginUsed || 0;
  const available = accountData?.available || 0;
  const totalUnrealizedPnl = accountData?.totalUnrealizedPnl || 0;
  const openPositionsCount = accountData?.openPositionsCount || 0;

  const totalDeposits = transfersData?.totalDeposits || 0;
  const totalWithdrawals = transfersData?.totalWithdrawals || 0;
  const netDeposits = transfersData?.netDeposits || 0;
  // Real P&L = current equity - net deposited funds
  const realizedPnlTotal = netDeposits > 0 ? equity - netDeposits : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Blofin Portfolio</h1>
          <p className="text-muted-foreground">
            Real-time overview of your Blofin account
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastRefresh && (
            <span className="text-xs text-muted-foreground mr-2">
              Last update: {lastRefresh.toLocaleTimeString()}
            </span>
          )}
          <BlofinPrivacyToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <a
            href="https://www.blofin.com/trade"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm">
              <ExternalLink className="h-4 w-4 mr-2" />
              Open Blofin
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
              {formatValue(equity)}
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
            <CardTitle className="text-sm font-medium">Net Deposited</CardTitle>
            <ArrowDownToLine className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatValue(netDeposits)}
            </div>
            <p className={`text-xs font-medium ${realizedPnlTotal !== null ? (realizedPnlTotal >= 0 ? 'text-profit' : 'text-loss') : 'text-muted-foreground'}`}>
              {realizedPnlTotal !== null
                ? `P&L total: ${realizedPnlTotal >= 0 ? '+' : ''}${formatValue(realizedPnlTotal)}`
                : 'Loading...'}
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
              {formatValue(available)}
            </div>
            <p className="text-xs text-muted-foreground">
              {equity > 0 ? ((totalMarginUsed / equity) * 100).toFixed(1) : 0}% margin used
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Equity Curve */}
      <BlofinEquityCurve
        positions={closedPositions}
        transfers={curveTransfers}
        openPositions={accountData?.positions || []}
        totalUnrealizedPnl={totalUnrealizedPnl}
        currentEquity={equity}
        snapshots={snapshots}
        isLoading={isLoadingCurve}
      />

      {/* Positions + Deposits Tabs */}
      <Card>
        <CardHeader className="pb-0">
          <Tabs defaultValue="positions">
            <div className="flex items-center justify-between">
              <TabsList>
                <TabsTrigger value="positions">
                  <Activity className="h-4 w-4 mr-2" />
                  Open Positions
                  {openPositionsCount > 0 && (
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {openPositionsCount}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="transfers">
                  <ArrowDownToLine className="h-4 w-4 mr-2" />
                  Deposits & Withdrawals
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="positions" className="mt-4">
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
                  {accountData?.positions?.map((pos) => {
                    const isLong = pos.side === "long";

                    return (
                      <div
                        key={pos.instId}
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
                            </div>
                            <span className="text-sm text-muted-foreground">
                              Size: {Math.abs(pos.size).toFixed(4)} @ ${pos.entryPrice.toFixed(2)}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`font-semibold ${pos.unrealizedPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
                            {pos.unrealizedPnl >= 0 ? '+' : ''}{formatValue(pos.unrealizedPnl)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            ROE: {(pos.uplRatio * 100).toFixed(2)}%
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="transfers" className="mt-4">
              {isLoadingTransfers ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : !transfersData ? (
                <div className="text-center py-8 text-muted-foreground">
                  No transfer data available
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
                      <p className="text-xs text-muted-foreground">Net Deposited</p>
                      <p className={`text-lg font-semibold ${netDeposits >= 0 ? 'text-profit' : 'text-loss'}`}>
                        {netDeposits >= 0 ? '+' : ''}{formatValue(netDeposits)}
                      </p>
                    </div>
                  </div>

                  {/* Transfers list */}
                  {transfersData.deposits.length === 0 && transfersData.withdrawals.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No deposits or withdrawals found
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {[
                        ...transfersData.deposits.map((d) => ({ ...d, type: "deposit" as const })),
                        ...transfersData.withdrawals.map((w) => ({ ...w, type: "withdrawal" as const })),
                      ]
                        .sort((a, b) => parseInt(b.ts) - parseInt(a.ts))
                        .map((item, i) => {
                          const isDeposit = item.type === "deposit";
                          const amount = parseFloat(item.amount || "0");

                          return (
                            <div
                              key={`${item.type}-${i}`}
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
                                  <div className="flex items-center gap-2">
                                    <p className="font-medium">{isDeposit ? 'Deposit' : 'Withdrawal'}</p>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    {item.currency} · {item.chain} · {format(new Date(parseInt(item.ts)), "MMM d, yyyy HH:mm")}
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
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardHeader>
        <CardContent />
      </Card>

      {/* API Status */}
      <Card>
        <CardHeader>
          <CardTitle>API Connection</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              <span className="w-2 h-2 rounded-full bg-profit mr-1.5"></span>
              Connected via API Key
            </Badge>
            <Badge variant="secondary" className="text-xs">
              Server-side Auth
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
