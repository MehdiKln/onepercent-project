import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const limit = parseInt(searchParams.get("limit") ?? "50");

  const briefs = await prisma.dailyBrief.findMany({
    orderBy: [{ briefDate: "desc" }, { createdAt: "desc" }],
    take: limit,
  });

  return NextResponse.json(briefs);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { title, content, source, briefDate } = body;

  if (!content || typeof content !== "string") {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }

  const brief = await prisma.dailyBrief.create({
    data: {
      title: title || null,
      content,
      source: source || "manual",
      briefDate: briefDate ? new Date(briefDate) : new Date(),
    },
  });

  return NextResponse.json(brief);
}
