import { NextRequest, NextResponse } from "next/server";
import { fetchUserFills, groupFillsIntoTrades } from "@/lib/hyperliquid";
import { fetchBlofinPositionsHistory, BlofinCredentials } from "@/lib/blofin";

export interface ImportableTrade {
  exchange: "hyperliquid" | "blofin";
  coin: string;
  direction: string;
  entryPrice: number;
  exitPrice: number;
  size: number;
  pnl: number;
  entryTime: number;
  exitTime: number;
  fees: number;
  externalId: string;
}

async function getImportList(blofinCreds?: BlofinCredentials) {
  const results: { hyperliquid: ImportableTrade[]; blofin: ImportableTrade[] } = {
    hyperliquid: [],
    blofin: [],
  };

  // Fetch Hyperliquid trades
  try {
    const fills = await fetchUserFills();
    const trades = groupFillsIntoTrades(fills);
    results.hyperliquid = trades.map((t) => ({
      exchange: "hyperliquid" as const,
      coin: t.coin,
      direction: t.direction,
      entryPrice: t.entryPrice,
      exitPrice: t.exitPrice,
      size: t.size,
      pnl: t.pnl,
      entryTime: t.entryTime,
      exitTime: t.exitTime,
      fees: t.fees,
      externalId: `hl_${t.coin}_${t.entryTime}_${t.exitTime}`,
    }));
  } catch (error) {
    console.error("Error fetching Hyperliquid trades:", error);
  }

  // Fetch Blofin trades
  try {
    const positions = await fetchBlofinPositionsHistory(blofinCreds);
    results.blofin = positions.map((pos) => {
      // Determine direction: positionSide can be "net" in one-way mode,
      // so infer from PnL and price movement when positionSide is ambiguous
      let direction: "Long" | "Short";
      if (pos.positionSide === "long") {
        direction = "Long";
      } else if (pos.positionSide === "short") {
        direction = "Short";
      } else {
        // "net" mode: infer from price movement + PnL
        const open = parseFloat(pos.openAveragePrice);
        const close = parseFloat(pos.closeAveragePrice);
        const pnl = parseFloat(pos.realizedPnl);
        // If price went up and profit, or price went down and loss => Long
        direction = (close > open) === (pnl >= 0) ? "Long" : "Short";
      }
      return {
      exchange: "blofin" as const,
      coin: pos.instId.split("-")[0],
      direction,
      entryPrice: parseFloat(pos.openAveragePrice),
      exitPrice: parseFloat(pos.closeAveragePrice),
      size: parseFloat(pos.closePositions),
      pnl: parseFloat(pos.realizedPnl),
      entryTime: parseInt(pos.createTime),
      exitTime: parseInt(pos.updateTime),
      fees: Math.abs(parseFloat(pos.fee || "0")),
      externalId: `bf_${pos.historyId}`,
    };
    });
  } catch (error) {
    console.error("Error fetching Blofin trades:", error);
  }

  return results;
}

export async function GET() {
  const results = await getImportList();
  return NextResponse.json(results);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const creds: BlofinCredentials | undefined =
    body.blofinCreds?.apiKey && body.blofinCreds?.apiSecret && body.blofinCreds?.passphrase
      ? body.blofinCreds
      : undefined;

  const results = await getImportList(creds);
  return NextResponse.json(results);
}
