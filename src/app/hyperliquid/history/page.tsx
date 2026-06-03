"use client";

import { useState, useEffect } from "react";
import {
  History,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Filter,
  Calendar
} from "lucide-react";
import { format } from "date-fns";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useHyperliquid } from "@/contexts/hyperliquid-context";

interface Fill {
  coin: string;
  px: string;
  sz: string;
  side: string;
  time: number;
  dir: string;
  closedPnl: string;
  hash: string;
  oid: number;
  fee: string;
  tid: number;
}

const DEFAULT_WALLET = "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5";

export default function HyperliquidHistoryPage() {
  const [fills, setFills] = useState<Fill[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterCoin, setFilterCoin] = useState<string>("all");
  const [filterSide, setFilterSide] = useState<string>("all");

  const { formatValue } = useHyperliquid();

  const fetchFills = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "userFills",
          user: DEFAULT_WALLET,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setFills(data);
      }
    } catch (error) {
      console.error("Error fetching fills:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFills();
  }, []);

  // Get unique coins for filter
  const uniqueCoins = [...new Set(fills.map(f => f.coin))].sort();

  // Apply filters
  const filteredFills = fills.filter(fill => {
    if (filterCoin !== "all" && fill.coin !== filterCoin) return false;
    if (filterSide !== "all" && fill.side !== filterSide) return false;
    return true;
  });

  // Sort by time descending
  const sortedFills = [...filteredFills].sort((a, b) => b.time - a.time);

  // Calculate stats
  const totalPnl = fills.reduce((sum, f) => sum + parseFloat(f.closedPnl || "0"), 0);
  const totalFees = fills.reduce((sum, f) => sum + parseFloat(f.fee || "0"), 0);
  const winningTrades = fills.filter(f => parseFloat(f.closedPnl || "0") > 0).length;
  const losingTrades = fills.filter(f => parseFloat(f.closedPnl || "0") < 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Trade History</h1>
          <p className="text-muted-foreground">
            View your Hyperliquid trade fills
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HyperliquidPrivacyToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={fetchFills}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Fills</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fills.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Realized P&L</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalPnl >= 0 ? 'text-profit' : 'text-loss'}`}>
              {totalPnl >= 0 ? '+' : ''}{formatValue(totalPnl)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Fees</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-loss">
              -{formatValue(Math.abs(totalFees))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Win/Loss</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              <span className="text-profit">{winningTrades}</span>
              <span className="text-muted-foreground mx-1">/</span>
              <span className="text-loss">{losingTrades}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="w-48">
              <Select value={filterCoin} onValueChange={setFilterCoin}>
                <SelectTrigger>
                  <SelectValue placeholder="All coins" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All coins</SelectItem>
                  {uniqueCoins.map(coin => (
                    <SelectItem key={coin} value={coin}>{coin}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <Select value={filterSide} onValueChange={setFilterSide}>
                <SelectTrigger>
                  <SelectValue placeholder="All sides" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sides</SelectItem>
                  <SelectItem value="B">Buy</SelectItem>
                  <SelectItem value="A">Sell</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(filterCoin !== "all" || filterSide !== "all") && (
              <Button
                variant="ghost"
                onClick={() => {
                  setFilterCoin("all");
                  setFilterSide("all");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Fills Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Recent Fills
          </CardTitle>
          <CardDescription>
            Showing {sortedFills.length} of {fills.length} fills
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : sortedFills.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No fills found
            </div>
          ) : (
            <div className="max-h-[600px] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Asset</TableHead>
                    <TableHead>Side</TableHead>
                    <TableHead className="text-right">Size</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">P&L</TableHead>
                    <TableHead className="text-right">Fee</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedFills.slice(0, 100).map((fill) => {
                    const pnl = parseFloat(fill.closedPnl || "0");
                    const fee = parseFloat(fill.fee || "0");
                    const isBuy = fill.side === "B";

                    return (
                      <TableRow key={fill.tid}>
                        <TableCell className="text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(fill.time), "MMM d, HH:mm:ss")}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <CryptoIcon symbol={fill.coin} size="sm" />
                            <span className="font-medium">{fill.coin}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={isBuy ? "default" : "destructive"} className="text-xs">
                            {isBuy ? "BUY" : "SELL"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {parseFloat(fill.sz).toFixed(4)}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          ${parseFloat(fill.px).toFixed(2)}
                        </TableCell>
                        <TableCell className={`text-right font-mono ${pnl > 0 ? 'text-profit' : pnl < 0 ? 'text-loss' : ''}`}>
                          {pnl !== 0 && (
                            <div className="flex items-center justify-end gap-1">
                              {pnl > 0 ? (
                                <TrendingUp className="h-3 w-3" />
                              ) : (
                                <TrendingDown className="h-3 w-3" />
                              )}
                              {pnl > 0 ? '+' : ''}{formatValue(pnl)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono text-muted-foreground">
                          {formatValue(Math.abs(fee))}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {sortedFills.length > 100 && (
                <div className="text-center py-4 text-sm text-muted-foreground">
                  Showing first 100 fills. Total: {sortedFills.length}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
