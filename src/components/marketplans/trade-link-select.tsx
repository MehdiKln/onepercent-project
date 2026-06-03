"use client";

import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TradeOption {
  id: string;
  ticker: string;
  direction: string;
  result: string | null;
  pnlDollar: number | null;
  session: string;
}

interface TradeLinkSelectProps {
  date: string;
  value: string | null;
  onChange: (tradeId: string | null) => void;
}

export function TradeLinkSelect({ date, value, onChange }: TradeLinkSelectProps) {
  const [trades, setTrades] = useState<TradeOption[]>([]);

  useEffect(() => {
    const dateStr = new Date(date).toISOString().split("T")[0];
    fetch(`/api/marketplans/trades-for-date?date=${dateStr}`)
      .then((r) => r.json())
      .then(setTrades)
      .catch(console.error);
  }, [date]);

  if (trades.length === 0) {
    return <p className="text-xs text-muted-foreground">No trades found for this day.</p>;
  }

  return (
    <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? null : v)}>
      <SelectTrigger className="h-8 text-xs">
        <SelectValue placeholder="Link a trade..." />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No trade linked</SelectItem>
        {trades.map((trade) => (
          <SelectItem key={trade.id} value={trade.id}>
            {trade.ticker} {trade.direction} — {trade.result || "Ongoing"}{" "}
            {trade.pnlDollar !== null ? `($${trade.pnlDollar.toFixed(2)})` : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
