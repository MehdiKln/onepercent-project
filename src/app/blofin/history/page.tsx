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
import { BlofinPrivacyToggle } from "@/components/blofin/privacy-toggle";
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
import { useBlofin } from "@/contexts/blofin-context";

interface Trade {
  id: string;
  ticker: string;
  direction: string;
  entryPrice: number;
  exitPrice: number;
  positionSize: number;
  pnlDollar: number;
  funding: number | null;
  date: string;
  entryTime: string | null;
  exitTime: string | null;
  duration: number | null;
  result: string;
}

export default function BlofinHistoryPage() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterCoin, setFilterCoin] = useState<string>("all");
  const [filterSide, setFilterSide] = useState<string>("all");

  const { formatValue } = useBlofin();

  const fetchTrades = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/trades?portfolio=blofin");
      if (response.ok) {
        const data = await response.json();
        setTrades(data);
      }
    } catch (error) {
      console.error("Error fetching trades:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTrades();
  }, []);

  // Get unique coins for filter
  const uniqueCoins = [...new Set(trades.map(t => t.ticker))].sort();

  // Apply filters
  const filteredTrades = trades.filter(trade => {
    if (filterCoin !== "all" && trade.ticker !== filterCoin) return false;
    if (filterSide !== "all" && trade.direction !== filterSide) return false;
    return true;
  });

  // Sort by date descending
  const sortedTrades = [...filteredTrades].sort((a, b) =>
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  // Calculate stats
  const totalPnl = trades.reduce((sum, t) => sum + t.pnlDollar, 0);
  const totalFees = trades.reduce((sum, t) => sum + Math.abs(t.funding || 0), 0);
  const winningTrades = trades.filter(t => t.pnlDollar > 0).length;
  const losingTrades = trades.filter(t => t.pnlDollar < 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Trade History</h1>
          <p className="text-muted-foreground">
            View your Blofin trade history
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BlofinPrivacyToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={fetchTrades}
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
            <CardTitle className="text-sm font-medium">Total Trades</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{trades.length}</div>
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
              -{formatValue(totalFees)}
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
                  <SelectItem value="Long">Long</SelectItem>
                  <SelectItem value="Short">Short</SelectItem>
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

      {/* Trades Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Closed Trades
          </CardTitle>
          <CardDescription>
            Showing {sortedTrades.length} of {trades.length} trades
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : sortedTrades.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No trades found. Sync your Blofin trades first.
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
                    <TableHead className="text-right">Entry</TableHead>
                    <TableHead className="text-right">Exit</TableHead>
                    <TableHead className="text-right">P&L</TableHead>
                    <TableHead className="text-right">Duration</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedTrades.slice(0, 100).map((trade) => {
                    const isLong = trade.direction === "Long";

                    return (
                      <TableRow key={trade.id}>
                        <TableCell className="text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(trade.date), "MMM d, HH:mm")}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <CryptoIcon symbol={trade.ticker} size="sm" />
                            <span className="font-medium">{trade.ticker}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={isLong ? "default" : "destructive"} className="text-xs">
                            {trade.direction.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {trade.positionSize.toFixed(4)}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          ${trade.entryPrice.toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          ${trade.exitPrice.toFixed(2)}
                        </TableCell>
                        <TableCell className={`text-right font-mono ${trade.pnlDollar > 0 ? 'text-profit' : trade.pnlDollar < 0 ? 'text-loss' : ''}`}>
                          <div className="flex items-center justify-end gap-1">
                            {trade.pnlDollar > 0 ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : trade.pnlDollar < 0 ? (
                              <TrendingDown className="h-3 w-3" />
                            ) : null}
                            {trade.pnlDollar > 0 ? '+' : ''}{formatValue(trade.pnlDollar)}
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {trade.duration
                            ? trade.duration < 60
                              ? `${trade.duration}m`
                              : `${Math.floor(trade.duration / 60)}h ${trade.duration % 60}m`
                            : '-'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {sortedTrades.length > 100 && (
                <div className="text-center py-4 text-sm text-muted-foreground">
                  Showing first 100 trades. Total: {sortedTrades.length}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
