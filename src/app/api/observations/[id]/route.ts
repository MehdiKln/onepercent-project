import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const observation = await prisma.observation.findUnique({
    where: { id },
    include: { category: true, images: true },
  });

  if (!observation) {
    return NextResponse.json({ error: "Observation not found" }, { status: 404 });
  }

  return NextResponse.json(observation);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = await request.json();

    const {
      categoryId,
      date,
      ticker,
      description,
      expectedOutcome,
      result,
      notesBefore,
      notesAfter,
      signalType,
      signalDetail,
      session,
      trendContext,
      tags,
      movePercent,
      outcomeDetail,
    } = body;

    const observation = await prisma.observation.update({
      where: { id },
      data: {
        categoryId,
        date: new Date(date),
        ticker: ticker || null,
        description,
        expectedOutcome,
        result: result || null,
        notesBefore: notesBefore || null,
        notesAfter: notesAfter || null,
        signalType: signalType ?? null,
        signalDetail: signalDetail ?? null,
        session: session ?? null,
        trendContext: trendContext ?? null,
        tags: tags ?? null,
        movePercent: movePercent ?? null,
        outcomeDetail: outcomeDetail ?? null,
      },
      include: { category: true, images: true },
    });

    return NextResponse.json(observation);
  } catch (error) {
    console.error("Error updating observation:", error);
    return NextResponse.json(
      { error: "Failed to update observation" },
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
    await prisma.observation.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting observation:", error);
    return NextResponse.json(
      { error: "Failed to delete observation" },
      { status: 500 }
    );
  }
}
