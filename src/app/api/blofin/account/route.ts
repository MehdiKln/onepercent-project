import { NextRequest, NextResponse } from "next/server";
import { fetchBlofinBalance, fetchBlofinPositions, BlofinCredentials } from "@/lib/blofin";
import { saveSnapshot } from "@/lib/snapshots";

async function getAccountData(creds?: BlofinCredentials) {
  const [balances, positions] = await Promise.all([
    fetchBlofinBalance(creds).catch(() => []),
    fetchBlofinPositions(creds),
  ]);

  // Get USDT balance (main trading currency)
  const balanceArray = Array.isArray(balances) ? balances : [];
  const usdtBalance = balanceArray.find((b) => b.currency === "USDT") || null;
  const equity = usdtBalance ? parseFloat(usdtBalance.equity || "0") : 0;
  const available = usdtBalance ? parseFloat(usdtBalance.available || "0") : 0;
  const frozen = usdtBalance ? parseFloat(usdtBalance.frozen || "0") : 0;
  const totalUpl = usdtBalance ? parseFloat(usdtBalance.isolatedUnrealizedPnl || "0") : 0;

  // Filter open positions (positions != 0)
  const openPositions = (positions || []).filter(
    (p) => parseFloat(p.positions) !== 0
  );

  const totalMarginUsed = openPositions.reduce(
    (sum, p) => sum + parseFloat(p.margin || "0"),
    0
  );

  const totalUnrealizedPnl = openPositions.reduce(
    (sum, p) => sum + parseFloat(p.unrealizedPnl || "0"),
    0
  );

  return {
    equity,
    available,
    frozen,
    totalUpl,
    totalMarginUsed,
    totalUnrealizedPnl,
    openPositionsCount: openPositions.length,
    positions: openPositions.map((p) => ({
      coin: p.instId.split("-")[0],
      instId: p.instId,
      side: p.positionSide,
      size: parseFloat(p.positions) || 0,
      entryPrice: parseFloat(p.averagePrice) || 0,
      markPrice: parseFloat(p.markPrice) || 0,
      liquidationPrice: parseFloat(p.liquidationPrice) || 0,
      leverage: parseFloat(p.leverage) || 0,
      margin: parseFloat(p.margin || p.initialMargin || "0") || 0,
      unrealizedPnl: parseFloat(p.unrealizedPnl) || 0,
      uplRatio: parseFloat(p.unrealizedPnlRatio) || 0,
      notionalUsd: (parseFloat(p.margin || p.initialMargin || "0") || 0) * (parseFloat(p.leverage) || 0),
    })),
  };
}

function snapshotPayload(data: Awaited<ReturnType<typeof getAccountData>>) {
  return {
    exchange: "blofin" as const,
    accountValue: data.equity,
    unrealizedPnl: data.totalUnrealizedPnl,
    marginUsed: data.totalMarginUsed,
  };
}

// GET: uses env vars or saved credentials
export async function GET() {
  try {
    const data = await getAccountData();
    void saveSnapshot(snapshotPayload(data));
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching Blofin account:", error);
    return NextResponse.json(
      { error: "Failed to fetch Blofin account data", details: String(error) },
      { status: 500 }
    );
  }
}

// POST: accepts credentials from request body
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const creds: BlofinCredentials | undefined =
      body.apiKey && body.apiSecret && body.passphrase
        ? { apiKey: body.apiKey, apiSecret: body.apiSecret, passphrase: body.passphrase }
        : undefined;

    const data = await getAccountData(creds);
    void saveSnapshot(snapshotPayload(data));
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching Blofin account:", error);
    return NextResponse.json(
      { error: "Failed to fetch Blofin account data", details: String(error) },
      { status: 500 }
    );
  }
}
