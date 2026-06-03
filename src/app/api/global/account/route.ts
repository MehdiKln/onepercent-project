import { NextRequest, NextResponse } from "next/server";
import { fetchBlofinBalance, fetchBlofinPositions, BlofinCredentials } from "@/lib/blofin";
import { saveSnapshot } from "@/lib/snapshots";

const HYPERLIQUID_API_URL = "https://api.hyperliquid.xyz/info";
const DEFAULT_WALLET = "0xfb1017EB4E8929d42F16b7D3928428B4B845A8B5";

async function getHyperliquidData() {
  try {
    const response = await fetch(HYPERLIQUID_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "clearinghouseState",
        user: DEFAULT_WALLET,
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();

    const accountValue = parseFloat(data.marginSummary?.accountValue || "0");
    const totalMarginUsed = parseFloat(data.marginSummary?.totalMarginUsed || "0");

    const positions = (data.assetPositions || [])
      .filter((p: { position: { szi: string } }) => parseFloat(p.position.szi) !== 0)
      .map((p: { position: { coin: string; szi: string; entryPx: string; unrealizedPnl: string; returnOnEquity: string; leverage: { value: number } } }) => ({
        exchange: "hyperliquid" as const,
        coin: p.position.coin,
        side: parseFloat(p.position.szi) > 0 ? "long" : "short",
        size: Math.abs(parseFloat(p.position.szi)),
        entryPrice: parseFloat(p.position.entryPx),
        unrealizedPnl: parseFloat(p.position.unrealizedPnl),
        uplRatio: parseFloat(p.position.returnOnEquity),
        leverage: p.position.leverage.value,
      }));

    const totalUnrealizedPnl = positions.reduce((sum: number, p: { unrealizedPnl: number }) => sum + p.unrealizedPnl, 0);

    return {
      accountValue,
      totalMarginUsed,
      totalUnrealizedPnl,
      positions,
    };
  } catch (error) {
    console.error("Error fetching Hyperliquid data:", error);
    return null;
  }
}

async function getBlofinData(creds?: BlofinCredentials) {
  try {
    const [balances, positions] = await Promise.all([
      fetchBlofinBalance(creds).catch(() => []),
      fetchBlofinPositions(creds),
    ]);

    const balanceArray = Array.isArray(balances) ? balances : [];
    const usdtBalance = balanceArray.find((b) => b.currency === "USDT") || null;

    const equity = usdtBalance ? parseFloat(usdtBalance.equityUsd || usdtBalance.equity || "0") : 0;

    const openPositions = positions.filter(
      (p) => parseFloat(p.positions) !== 0
    );

    const mappedPositions = openPositions.map((p) => ({
      exchange: "blofin" as const,
      coin: p.instId.split("-")[0],
      side: p.positionSide === "short" ? "short" : "long",
      size: parseFloat(p.positions) || 0,
      entryPrice: parseFloat(p.averagePrice) || 0,
      unrealizedPnl: parseFloat(p.unrealizedPnl) || 0,
      uplRatio: parseFloat(p.unrealizedPnlRatio) || 0,
      leverage: parseFloat(p.leverage) || 0,
    }));

    const totalUnrealizedPnl = mappedPositions.reduce((sum, p) => sum + p.unrealizedPnl, 0);
    const totalMarginUsed = openPositions.reduce(
      (sum, p) => sum + (parseFloat(p.margin || p.initialMargin || "0") || 0),
      0
    );

    return {
      accountValue: equity,
      totalMarginUsed,
      totalUnrealizedPnl,
      positions: mappedPositions,
    };
  } catch (error) {
    console.error("Error fetching Blofin data:", error);
    return null;
  }
}

function fireSnapshots(
  hl: Awaited<ReturnType<typeof getHyperliquidData>>,
  bf: Awaited<ReturnType<typeof getBlofinData>>
) {
  if (hl) {
    void saveSnapshot({
      exchange: "hyperliquid",
      accountValue: hl.accountValue,
      unrealizedPnl: hl.totalUnrealizedPnl,
      marginUsed: hl.totalMarginUsed,
    });
  }
  if (bf) {
    void saveSnapshot({
      exchange: "blofin",
      accountValue: bf.accountValue,
      unrealizedPnl: bf.totalUnrealizedPnl,
      marginUsed: bf.totalMarginUsed,
    });
  }
}

export async function GET() {
  const [hl, bf] = await Promise.all([getHyperliquidData(), getBlofinData()]);
  fireSnapshots(hl, bf);

  return NextResponse.json({
    hyperliquid: hl,
    blofin: bf,
    combined: {
      accountValue: (hl?.accountValue || 0) + (bf?.accountValue || 0),
      totalMarginUsed: (hl?.totalMarginUsed || 0) + (bf?.totalMarginUsed || 0),
      totalUnrealizedPnl: (hl?.totalUnrealizedPnl || 0) + (bf?.totalUnrealizedPnl || 0),
      positions: [...(hl?.positions || []), ...(bf?.positions || [])],
    },
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const creds: BlofinCredentials | undefined =
    body.blofinCreds?.apiKey && body.blofinCreds?.apiSecret && body.blofinCreds?.passphrase
      ? body.blofinCreds
      : undefined;

  const [hl, bf] = await Promise.all([getHyperliquidData(), getBlofinData(creds)]);
  fireSnapshots(hl, bf);

  return NextResponse.json({
    hyperliquid: hl,
    blofin: bf,
    combined: {
      accountValue: (hl?.accountValue || 0) + (bf?.accountValue || 0),
      totalMarginUsed: (hl?.totalMarginUsed || 0) + (bf?.totalMarginUsed || 0),
      totalUnrealizedPnl: (hl?.totalUnrealizedPnl || 0) + (bf?.totalUnrealizedPnl || 0),
      positions: [...(hl?.positions || []), ...(bf?.positions || [])],
    },
  });
}
