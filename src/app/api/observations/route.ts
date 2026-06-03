import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const categoryId = searchParams.get("categoryId");
  const categorySlug = searchParams.get("categorySlug");

  const where: Record<string, unknown> = {};

  if (categoryId) {
    where.categoryId = categoryId;
  }

  if (categorySlug) {
    const category = await prisma.category.findUnique({
      where: { slug: categorySlug },
    });
    if (category) {
      where.categoryId = category.id;
    }
  }

  const observations = await prisma.observation.findMany({
    where,
    include: { category: true, images: true },
    orderBy: { date: "desc" },
  });

  return NextResponse.json(observations);
}

export async function POST(request: NextRequest) {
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

    const observation = await prisma.observation.create({
      data: {
        categoryId,
        date: new Date(date),
        ticker: ticker || null,
        description,
        expectedOutcome,
        result: result || null,
        notesBefore: notesBefore || null,
        notesAfter: notesAfter || null,
        signalType: signalType || null,
        signalDetail: signalDetail || null,
        session: session || null,
        trendContext: trendContext || null,
        tags: tags || null,
        movePercent: movePercent ?? null,
        outcomeDetail: outcomeDetail || null,
      },
      include: { category: true, images: true },
    });

    return NextResponse.json(observation, { status: 201 });
  } catch (error) {
    console.error("Error creating observation:", error);
    return NextResponse.json(
      { error: "Failed to create observation" },
      { status: 500 }
    );
  }
}
