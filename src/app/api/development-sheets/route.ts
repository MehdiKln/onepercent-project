import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const sheets = await prisma.developmentSheet.findMany({
      orderBy: { date: "desc" },
    });
    return NextResponse.json(sheets);
  } catch (error) {
    console.error("[GET /api/development-sheets] error:", error);
    return NextResponse.json({ error: "Failed to fetch sheets", detail: String(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { date, issueKey, identifyIssue, rootCause, challengeIssue, actionPlan, expectedOutcome } = body;

    const sheet = await prisma.developmentSheet.create({
      data: {
        date: date ? new Date(date) : new Date(),
        issueKey: issueKey || null,
        identifyIssue: identifyIssue || null,
        rootCause: rootCause || null,
        challengeIssue: challengeIssue || null,
        actionPlan: actionPlan || null,
        expectedOutcome: expectedOutcome || null,
      },
    });

    return NextResponse.json(sheet, { status: 201 });
  } catch (error) {
    console.error("Error creating development sheet:", error);
    return NextResponse.json({ error: "Failed to create development sheet" }, { status: 500 });
  }
}
