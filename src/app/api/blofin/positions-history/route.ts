import { NextRequest, NextResponse } from "next/server";
import { fetchBlofinPositionsHistory, BlofinCredentials } from "@/lib/blofin";

async function handler(creds?: BlofinCredentials) {
  const positions = await fetchBlofinPositionsHistory(creds);
  return positions || [];
}

export async function GET() {
  try {
    const data = await handler();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching Blofin positions history:", error);
    return NextResponse.json(
      { error: "Failed to fetch positions history", details: String(error) },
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

    const data = await handler(creds);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error fetching Blofin positions history:", error);
    return NextResponse.json(
      { error: "Failed to fetch positions history", details: String(error) },
      { status: 500 }
    );
  }
}
