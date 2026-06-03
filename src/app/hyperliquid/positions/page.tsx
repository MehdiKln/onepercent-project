"use client";

import { useState, useEffect } from "react";
import {
  LineChart,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  AlertTriangle,
  Target,
  Percent
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { HyperliquidPrivacyToggle } from "@/components/hyperliquid/privacy-toggle";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useHyperliquid } from "@/contexts/hyperliquid-context";

interface Position {
  coin: string;
  entryPx: string;
  leverage: { type: string; value: number };
  liquidationPx: string;
  marginUsed: string;
  positionValue: string;
  returnOnEquity: string;
  szi: string;
  unrealizedPnl: string;
  cumFunding: {
    allTime: string;
    sinceOpen: string;
  };
}

interface AccountState {
  marginSummary: {
    accountValue: string;
    totalMarginUsed: string;
  };
  assetPositions: { position: Position }[];
}

const DEFAULT_WALLET = "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5";

export default function HyperliquidPositionsPage() {
  const [accountState, setAccountState] = useState<AccountState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const { formatValue } = useHyperliquid();

  const fetchPositions = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "clearinghouseState",
          user: DEFAULT_WALLET,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setAccountState(data);
        setLastRefresh(new Date());
      }
    } catch (error) {
      console.error("Error fetching positions:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPositions();
    const interval = setInterval(fetchPositions, 15000);
    return () => clearInterval(interval);
  }, []);

  const openPositions = accountState?.assetPositions?.filter(
    p => parseFloat(p.position.szi) !== 0
  ) || [];

  const totalUnrealizedPnl = openPositions.reduce(
    (sum, p) => sum + parseFloat(p.position.unrealizedPnl || "0"),
    0
  );
  const totalMarginUsed = openPositions.reduce(
    (sum, p) => sum + parseFloat(p.position.marginUsed || "0"),
    0
  );
  const totalPositionValue = openPositions.reduce(
    (sum, p) => sum + Math.abs(parseFloat(p.position.positionValue || "0")),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Open Positions</h1>
          <p className="text-muted-foreground">
            Manage your active Hyperliquid positions
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastRefresh && (
            <span className="text-xs text-muted-foreground mr-2">
              Auto-refresh every 15s
            </span>
          )}
          <HyperliquidPrivacyToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={fetchPositions}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Open Positions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{openPositions.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total P&L</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalUnrealizedPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
              {totalUnrealizedPnl >= 0 ? '+' : ''}{formatValue(totalUnrealizedPnl)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Margin Used</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatValue(totalMarginUsed)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Position Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatValue(totalPositionValue)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Positions Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LineChart className="h-5 w-5" />
            Position Details
          </CardTitle>
          <CardDescription>
            Real-time position data with liquidation levels
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && openPositions.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : openPositions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No open positions
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Side</TableHead>
                  <TableHead className="text-right">Size</TableHead>
                  <TableHead className="text-right">Entry Price</TableHead>
                  <TableHead className="text-right">Liq. Price</TableHead>
                  <TableHead className="text-right">Leverage</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                  <TableHead className="text-right">Unrealized P&L</TableHead>
                  <TableHead className="text-right">ROE</TableHead>
                  <TableHead className="text-right">Funding</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {openPositions.map((p) => {
                  const pos = p.position;
                  const size = parseFloat(pos.szi);
                  const isLong = size > 0;
                  const unrealizedPnl = parseFloat(pos.unrealizedPnl);
                  const roe = parseFloat(pos.returnOnEquity) * 100;
                  const fundingSinceOpen = parseFloat(pos.cumFunding?.sinceOpen || "0");

                  return (
                    <TableRow key={pos.coin}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <CryptoIcon symbol={pos.coin} size="sm" />
                          <span className="font-medium">{pos.coin}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={isLong ? "default" : "destructive"}>
                          {isLong ? "LONG" : "SHORT"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {Math.abs(size).toFixed(4)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        ${parseFloat(pos.entryPx).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <AlertTriangle className="h-3 w-3 text-yellow-500" />
                          <span className="font-mono">${parseFloat(pos.liquidationPx).toFixed(2)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline">{pos.leverage.value}x</Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {formatValue(parseFloat(pos.marginUsed))}
                      </TableCell>
                      <TableCell className={`text-right font-mono font-semibold ${unrealizedPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
                        {unrealizedPnl >= 0 ? '+' : ''}{formatValue(unrealizedPnl)}
                      </TableCell>
                      <TableCell className={`text-right font-mono ${roe >= 0 ? 'text-profit' : 'text-loss'}`}>
                        {roe >= 0 ? '+' : ''}{roe.toFixed(2)}%
                      </TableCell>
                      <TableCell className={`text-right font-mono ${fundingSinceOpen >= 0 ? 'text-profit' : 'text-loss'}`}>
                        {fundingSinceOpen >= 0 ? '+' : ''}{formatValue(fundingSinceOpen)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Position Analysis */}
      {openPositions.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Risk Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {openPositions.map((p) => {
                const pos = p.position;
                const size = parseFloat(pos.szi);
                const isLong = size > 0;
                const entryPrice = parseFloat(pos.entryPx);
                const liqPrice = parseFloat(pos.liquidationPx);
                const distanceToLiq = isLong
                  ? ((entryPrice - liqPrice) / entryPrice) * 100
                  : ((liqPrice - entryPrice) / entryPrice) * 100;

                return (
                  <div key={pos.coin} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-2">
                      <CryptoIcon symbol={pos.coin} size="sm" />
                      <div>
                        <span className="font-medium">{pos.coin}</span>
                        <p className="text-xs text-muted-foreground">
                          Liq: ${liqPrice.toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge
                        variant={distanceToLiq > 20 ? "default" : distanceToLiq > 10 ? "secondary" : "destructive"}
                      >
                        {distanceToLiq.toFixed(1)}% from liq
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Percent className="h-5 w-5" />
                Performance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {openPositions.map((p) => {
                const pos = p.position;
                const unrealizedPnl = parseFloat(pos.unrealizedPnl);
                const roe = parseFloat(pos.returnOnEquity) * 100;

                return (
                  <div key={pos.coin} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-2">
                      <CryptoIcon symbol={pos.coin} size="sm" />
                      <span className="font-medium">{pos.coin}</span>
                      {unrealizedPnl >= 0 ? (
                        <TrendingUp className="h-4 w-4 text-profit" />
                      ) : (
                        <TrendingDown className="h-4 w-4 text-loss" />
                      )}
                    </div>
                    <div className="text-right">
                      <div className={`font-semibold ${unrealizedPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
                        {unrealizedPnl >= 0 ? '+' : ''}{formatValue(unrealizedPnl)}
                      </div>
                      <div className={`text-xs ${roe >= 0 ? 'text-profit' : 'text-loss'}`}>
                        ROE: {roe >= 0 ? '+' : ''}{roe.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
