"use client";

import Link from "next/link";
import { format } from "date-fns";
import { TrendingUp, Plus } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { useDisplayMode } from "@/contexts/display-mode-context";
import { formatPercent } from "@/lib/calculations";
import { DisplayModeToggle } from "@/components/journal/display-mode-toggle";

interface Trade {
  id: string;
  ticker: string;
  date: Date;
  dayOfWeek: string;
  direction: string;
  pnlPercent: number | null;
  realizedRR: number | null;
  result: string | null;
  setup?: { name: string } | null;
}

interface JournalTradesListProps {
  trades: Trade[];
}

export function JournalTradesList({ trades }: JournalTradesListProps) {
  const { displayMode } = useDisplayMode();

  const formatValue = (trade: Trade) => {
    if (displayMode === "pnl") {
      if (trade.pnlPercent !== null) {
        return {
          value: formatPercent(trade.pnlPercent),
          isPositive: trade.pnlPercent >= 0,
        };
      }
      return null;
    } else {
      if (trade.realizedRR !== null) {
        return {
          value: `${trade.realizedRR > 0 ? "+" : ""}${trade.realizedRR.toFixed(2)}R`,
          isPositive: trade.realizedRR >= 0,
        };
      }
      return null;
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>All Trades</CardTitle>
        <DisplayModeToggle />
      </CardHeader>
      <CardContent>
        {trades.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <TrendingUp className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold">No trades yet</h3>
            <p className="text-muted-foreground mb-4">
              Start tracking your trades to see them here
            </p>
            <Link href="/trades/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Your First Trade
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 px-4 py-2 text-sm font-medium text-muted-foreground border-b">
              <div className="col-span-2">Date</div>
              <div className="col-span-2">Ticker</div>
              <div className="col-span-2">Setup</div>
              <div className="col-span-1">Direction</div>
              <div className="col-span-3 text-right">
                {displayMode === "pnl" ? "P&L %" : "R:R"}
              </div>
              <div className="col-span-2 text-right">Result</div>
            </div>

            {/* Table Rows */}
            {trades.map((trade) => {
              const formatted = formatValue(trade);

              return (
                <Link
                  key={trade.id}
                  href={`/trades/${trade.id}`}
                  className="grid grid-cols-12 gap-4 px-4 py-3 rounded-lg hover:bg-muted/50 transition-colors items-center"
                >
                  <div className="col-span-2">
                    <div className="font-medium">
                      {format(new Date(trade.date), "MMM d, yyyy")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {trade.dayOfWeek}
                    </div>
                  </div>

                  <div className="col-span-2">
                    <div className="flex items-center gap-2">
                      <CryptoIcon symbol={trade.ticker} size="md" />
                      <span className="font-medium">{trade.ticker}</span>
                    </div>
                  </div>

                  <div className="col-span-2">
                    <span className="text-sm">
                      {trade.setup?.name || "-"}
                    </span>
                  </div>

                  <div className="col-span-1">
                    <Badge
                      variant="outline"
                      className={
                        trade.direction === "Long"
                          ? "border-profit/50 text-profit"
                          : "border-loss/50 text-loss"
                      }
                    >
                      {trade.direction}
                    </Badge>
                  </div>

                  <div className="col-span-3 text-right">
                    {formatted ? (
                      <div
                        className={`font-semibold ${
                          formatted.isPositive ? "text-profit" : "text-loss"
                        }`}
                      >
                        {formatted.value}
                      </div>
                    ) : trade.result === "Ongoing" ? (
                      <Badge variant="secondary" className="bg-blue-500/20 text-blue-500">
                        Ongoing
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Open</Badge>
                    )}
                  </div>

                  <div className="col-span-2 text-right">
                    {trade.result ? (
                      <Badge
                        variant={trade.result === "Win" ? "default" : "secondary"}
                        className={
                          trade.result === "Win"
                            ? "bg-profit text-white"
                            : trade.result === "Loss"
                            ? "bg-loss text-white"
                            : trade.result === "Ongoing"
                            ? "bg-blue-500 text-white"
                            : ""
                        }
                      >
                        {trade.result}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Pending</Badge>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
