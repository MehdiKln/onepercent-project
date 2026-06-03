"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { Download, Loader2, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ImportableTrade } from "@/app/api/trades/import-list/route";

interface ImportTradeDialogProps {
  onImport: (trade: ImportableTrade) => void;
}

export function ImportTradeDialog({ onImport }: ImportTradeDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [trades, setTrades] = useState<{
    hyperliquid: ImportableTrade[];
    blofin: ImportableTrade[];
  }>({ hyperliquid: [], blofin: [] });

  useEffect(() => {
    if (!open) return;
    setLoading(true);

    // Send Blofin credentials from localStorage so server can fetch
    const blofinCreds = {
      apiKey: localStorage.getItem("blofin-api-key") || "",
      apiSecret: localStorage.getItem("blofin-api-secret") || "",
      passphrase: localStorage.getItem("blofin-passphrase") || "",
    };

    fetch("/api/trades/import-list", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blofinCreds }),
    })
      .then((r) => r.json())
      .then((data) => {
        data.hyperliquid.sort((a: ImportableTrade, b: ImportableTrade) => b.exitTime - a.exitTime);
        data.blofin.sort((a: ImportableTrade, b: ImportableTrade) => b.exitTime - a.exitTime);
        setTrades(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [open]);

  function handleSelect(trade: ImportableTrade) {
    onImport(trade);
    setOpen(false);
  }

  const defaultTab = trades.hyperliquid.length > 0 ? "hyperliquid" : "blofin";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="mr-2 h-4 w-4" />
          Import Trade
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Import Trade from Exchange</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <span className="ml-2 text-muted-foreground">Fetching trades...</span>
          </div>
        ) : (
          <Tabs defaultValue={defaultTab} className="flex-1 overflow-hidden flex flex-col">
            <TabsList>
              <TabsTrigger value="hyperliquid">Hyperliquid</TabsTrigger>
              <TabsTrigger value="blofin">Blofin</TabsTrigger>
            </TabsList>

            <TabsContent value="hyperliquid" className="mt-3 flex-1 overflow-y-auto">
              <TradeList trades={trades.hyperliquid} onSelect={handleSelect} />
            </TabsContent>

            <TabsContent value="blofin" className="mt-3 flex-1 overflow-y-auto">
              <TradeList trades={trades.blofin} onSelect={handleSelect} />
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TradeList({
  trades,
  onSelect,
}: {
  trades: ImportableTrade[];
  onSelect: (t: ImportableTrade) => void;
}) {
  if (trades.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        No trades found on this exchange.
      </p>
    );
  }

  return (
    <div className="space-y-1">
      {trades.map((trade) => {
        const isProfit = trade.pnl >= 0;
        const dateStr = format(new Date(trade.exitTime), "MMM d, yyyy HH:mm");

        return (
          <button
            key={trade.externalId}
            type="button"
            onClick={() => onSelect(trade)}
            className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-muted/50 transition-colors flex items-center gap-3 group"
          >
            {/* Direction icon */}
            <div
              className={cn(
                "flex-shrink-0 p-1.5 rounded-md",
                trade.direction === "Long"
                  ? "bg-profit/10 text-profit"
                  : "bg-loss/10 text-loss"
              )}
            >
              {trade.direction === "Long" ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
            </div>

            {/* Coin + direction + date */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium">{trade.coin}</span>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs",
                    trade.direction === "Long"
                      ? "border-profit/50 text-profit"
                      : "border-loss/50 text-loss"
                  )}
                >
                  {trade.direction}
                </Badge>
                <span className="text-xs text-muted-foreground">{trade.size.toFixed(4)}</span>
              </div>
              <p className="text-xs text-muted-foreground">{dateStr}</p>
            </div>

            {/* PnL */}
            <div className="text-right flex-shrink-0">
              <p
                className={cn(
                  "font-medium text-sm",
                  isProfit ? "text-profit" : "text-loss"
                )}
              >
                {isProfit ? "+" : ""}
                ${trade.pnl.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground">
                ${trade.entryPrice.toFixed(2)} → ${trade.exitPrice.toFixed(2)}
              </p>
            </div>

            {/* Hover indicator */}
            <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <Download className="h-4 w-4 text-muted-foreground" />
            </div>
          </button>
        );
      })}
    </div>
  );
}
