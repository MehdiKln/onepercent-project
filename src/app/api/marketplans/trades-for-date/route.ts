import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const date = searchParams.get("date");

  if (!date) {
    return NextResponse.json({ error: "date parameter required" }, { status: 400 });
  }

  const dayStart = new Date(date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(date);
  dayEnd.setHours(23, 59, 59, 999);

  const trades = await prisma.trade.findMany({
    where: {
      date: { gte: dayStart, lte: dayEnd },
    },
    select: {
      id: true,
      ticker: true,
      direction: true,
      result: true,
      pnlDollar: true,
      session: true,
    },
    orderBy: { date: "asc" },
  });

  return NextResponse.json(trades);
}
