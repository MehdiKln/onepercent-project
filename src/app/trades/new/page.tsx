"use client";

import { useState } from "react";
import { TradeForm } from "@/components/trades/trade-form";
import { ImportTradeDialog } from "@/components/trades/import-trade-dialog";
import type { ImportableTrade } from "@/app/api/trades/import-list/route";

export default function NewTradePage() {
  const [importedData, setImportedData] = useState<ImportableTrade | null>(null);
  const [formKey, setFormKey] = useState(0);

  function handleImport(trade: ImportableTrade) {
    setImportedData(trade);
    // Force re-mount of TradeForm with new defaultValues
    setFormKey((k) => k + 1);
  }

  const initialFromImport = importedData
    ? {
        ticker: importedData.coin,
        date: new Date(importedData.entryTime),
        direction: importedData.direction as "Long" | "Short",
        entryPrice: importedData.entryPrice,
        exitPrice: importedData.exitPrice,
        positionSize: importedData.size,
        entryTime: new Date(importedData.entryTime),
        exitTime: new Date(importedData.exitTime),
        exchange: importedData.exchange,
        result: (importedData.pnl > 0
          ? "Win"
          : importedData.pnl < 0
          ? "Loss"
          : "Breakeven") as "Win" | "Loss" | "Breakeven",
        realizedRR: undefined,
        plannedRR: undefined,
        session: "RTH" as const,
        emotions: [] as string[],
        issues: [] as string[],
        issueEmotions: [] as string[],
        commentsBefore: "",
        commentsDuring: "",
        commentsAfter: "",
        pros: "",
        cons: "",
        setupId: undefined,
        stopLoss: undefined,
        takeProfit: undefined,
        positionSizeCorrect: false,
      }
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Add Trade</h1>
          <p className="text-muted-foreground">
            Log a new trade to your journal
          </p>
        </div>
        <ImportTradeDialog onImport={handleImport} />
      </div>

      <TradeForm key={formKey} initialData={initialFromImport} />
    </div>
  );
}
