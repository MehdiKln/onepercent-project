import { NextRequest, NextResponse } from "next/server";
import { fetchBlofinDeposits, fetchBlofinWithdrawals, BlofinCredentials } from "@/lib/blofin";

async function getTransfers(creds?: BlofinCredentials) {
  const [deposits, withdrawals] = await Promise.all([
    fetchBlofinDeposits(creds),
    fetchBlofinWithdrawals(creds),
  ]);

  const totalDeposits = deposits
    .reduce((sum, d) => sum + parseFloat(d.amount || "0"), 0);

  const totalWithdrawals = withdrawals
    .reduce((sum, w) => sum + parseFloat(w.amount || "0"), 0);

  return {
    deposits,
    withdrawals,
    totalDeposits,
    totalWithdrawals,
    netDeposits: totalDeposits - totalWithdrawals,
  };
}

export async function GET() {
  try {
    const data = await getTransfers();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching Blofin transfers:", error);
    return NextResponse.json(
      { error: "Failed to fetch transfers", details: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const creds: BlofinCredentials | undefined =
      body.apiKey && body.apiSecret && body.passphrase
        ? { apiKey: body.apiKey, apiSecret: body.apiSecret, passphrase: body.passphrase }
        : undefined;

    const data = await getTransfers(creds);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching Blofin transfers:", error);
    return NextResponse.json(
      { error: "Failed to fetch transfers", details: String(error) },
      { status: 500 }
    );
  }
}
