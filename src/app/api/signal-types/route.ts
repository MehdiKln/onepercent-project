import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const categorySlug = request.nextUrl.searchParams.get("categorySlug");

  if (!categorySlug) {
    return NextResponse.json({ error: "categorySlug required" }, { status: 400 });
  }

  const signalTypes = await prisma.customSignalType.findMany({
    where: { categorySlug },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(signalTypes);
}

export async function POST(request: NextRequest) {
  try {
    const { categorySlug, name } = await request.json();

    if (!categorySlug || !name?.trim()) {
      return NextResponse.json({ error: "categorySlug and name required" }, { status: 400 });
    }

    const signalType = await prisma.customSignalType.create({
      data: { categorySlug, name: name.trim() },
    });

    return NextResponse.json(signalType, { status: 201 });
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "Signal type already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create signal type" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  try {
    await prisma.customSignalType.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete signal type" }, { status: 500 });
  }
}
