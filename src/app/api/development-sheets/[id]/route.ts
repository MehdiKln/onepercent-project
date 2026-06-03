import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { date, issueKey, identifyIssue, rootCause, challengeIssue, actionPlan, expectedOutcome } = body;

    const sheet = await prisma.developmentSheet.update({
      where: { id },
      data: {
        date: date ? new Date(date) : undefined,
        issueKey: issueKey || null,
        identifyIssue: identifyIssue || null,
        rootCause: rootCause || null,
        challengeIssue: challengeIssue || null,
        actionPlan: actionPlan || null,
        expectedOutcome: expectedOutcome || null,
      },
    });

    return NextResponse.json(sheet);
  } catch (error) {
    console.error("Error updating development sheet:", error);
    return NextResponse.json({ error: "Failed to update development sheet" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    await prisma.developmentSheet.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting development sheet:", error);
    return NextResponse.json({ error: "Failed to delete development sheet" }, { status: 500 });
  }
}
