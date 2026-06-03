import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const outlook = await prisma.weeklyOutlook.findUnique({
    where: { id },
    include: { dailyPlans: { orderBy: { date: "asc" } } },
  });

  if (!outlook) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(outlook);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = await request.json();

    // Remove fields that shouldn't be updated directly
    const { id: _, dailyPlans: __, createdAt: ___, updatedAt: ____, ...data } = body;

    // Stringify JSON fields if they're objects
    if (data.keyEvents && typeof data.keyEvents !== "string") {
      data.keyEvents = JSON.stringify(data.keyEvents);
    }
    if (data.watchlistUpdate && typeof data.watchlistUpdate !== "string") {
      data.watchlistUpdate = JSON.stringify(data.watchlistUpdate);
    }
    if (data.setupsWatching && typeof data.setupsWatching !== "string") {
      data.setupsWatching = JSON.stringify(data.setupsWatching);
    }
    if (data.levelMappings && typeof data.levelMappings !== "string") {
      data.levelMappings = JSON.stringify(data.levelMappings);
    }
    if (data.checkMappings && typeof data.checkMappings !== "string") {
      data.checkMappings = JSON.stringify(data.checkMappings);
    }
    if (data.checkOscillators && typeof data.checkOscillators !== "string") {
      data.checkOscillators = JSON.stringify(data.checkOscillators);
    }
    if (data.tradeContext && typeof data.tradeContext !== "string") {
      data.tradeContext = JSON.stringify(data.tradeContext);
    }
    const outlook = await prisma.weeklyOutlook.update({
      where: { id },
      data,
      include: { dailyPlans: { orderBy: { date: "asc" } } },
    });

    return NextResponse.json(outlook);
  } catch (error) {
    console.error("Error updating weekly outlook:", error);
    return NextResponse.json(
      { error: "Failed to update weekly outlook" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    await prisma.weeklyOutlook.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting weekly outlook:", error);
    return NextResponse.json(
      { error: "Failed to delete weekly outlook" },
      { status: 500 }
    );
  }
}
