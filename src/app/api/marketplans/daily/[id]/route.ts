import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = await request.json();
    const { plan, title, executedTrade, linkedTradeId, endOfDayNotes, gameGrade } = body;

    const dailyPlan = await prisma.dailyPlan.update({
      where: { id },
      data: {
        plan: plan ?? undefined,
        title: title !== undefined ? title : undefined,
        executedTrade: executedTrade ?? undefined,
        linkedTradeId: linkedTradeId ?? undefined,
        endOfDayNotes: endOfDayNotes ?? undefined,
        gameGrade: gameGrade !== undefined ? gameGrade : undefined,
      },
    });

    return NextResponse.json(dailyPlan);
  } catch (error) {
    console.error("Error updating daily plan:", error);
    return NextResponse.json(
      { error: "Failed to update daily plan" },
      { status: 500 }
    );
  }
}
