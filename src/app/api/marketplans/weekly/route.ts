import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  createDefaultWatchlistUpdate,
  createDefaultLevelMapping,
  DAYS_OF_WEEK,
} from "@/lib/playbook-defaults";

function getWeekBounds(date: Date): { weekStart: Date; weekEnd: Date; weekNumber: number; year: number } {
  const d = new Date(date);
  // Get Monday of this week
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const weekStart = new Date(d.setDate(diff));
  weekStart.setHours(0, 0, 0, 0);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  // ISO week number
  const jan1 = new Date(weekStart.getFullYear(), 0, 1);
  const days = Math.floor((weekStart.getTime() - jan1.getTime()) / 86400000);
  const weekNumber = Math.ceil((days + jan1.getDay() + 1) / 7);

  return { weekStart, weekEnd, weekNumber, year: weekStart.getFullYear() };
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const year = searchParams.get("year");
  const month = searchParams.get("month");

  const where: Record<string, unknown> = {};
  if (year) where.year = parseInt(year);

  if (month) {
    const m = parseInt(month);
    const y = year ? parseInt(year) : new Date().getFullYear();
    const monthStart = new Date(y, m - 1, 1);
    const monthEnd = new Date(y, m, 0, 23, 59, 59, 999);
    where.weekStart = { lte: monthEnd };
    where.weekEnd = { gte: monthStart };
    delete where.year;
  }

  const outlooks = await prisma.weeklyOutlook.findMany({
    where,
    include: { dailyPlans: { orderBy: { date: "asc" } } },
    orderBy: [{ year: "desc" }, { weekNumber: "desc" }],
  });

  return NextResponse.json(outlooks);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { date } = body;

    const { weekStart, weekEnd, weekNumber, year } = getWeekBounds(new Date(date));

    // Check if already exists
    const existing = await prisma.weeklyOutlook.findUnique({
      where: { year_weekNumber: { year, weekNumber } },
    });

    if (existing) {
      return NextResponse.json(
        { error: "A weekly outlook already exists for this week" },
        { status: 409 }
      );
    }

    const outlook = await prisma.weeklyOutlook.create({
      data: {
        year,
        weekNumber,
        weekStart,
        weekEnd,
        keyEvents: "[]",
        watchlistUpdate: JSON.stringify(createDefaultWatchlistUpdate()),
        setupsWatching: "[]",
        levelMappings: JSON.stringify([createDefaultLevelMapping("BTC")]),
        dailyPlans: {
          create: DAYS_OF_WEEK.map((day, i) => {
            const planDate = new Date(weekStart);
            planDate.setDate(weekStart.getDate() + i);
            return {
              date: planDate,
              dayOfWeek: day,
            };
          }),
        },
      },
      include: { dailyPlans: { orderBy: { date: "asc" } } },
    });

    return NextResponse.json(outlook, { status: 201 });
  } catch (error) {
    console.error("Error creating weekly outlook:", error);
    return NextResponse.json(
      { error: "Failed to create weekly outlook" },
      { status: 500 }
    );
  }
}
