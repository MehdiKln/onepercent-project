import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  const setups = await prisma.setup.findMany({
    orderBy: { name: "asc" },
  });

  return NextResponse.json(setups);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Setup name is required" },
        { status: 400 }
      );
    }

    const existingSetup = await prisma.setup.findUnique({
      where: { name },
    });

    if (existingSetup) {
      return NextResponse.json(
        { error: "A setup with this name already exists" },
        { status: 400 }
      );
    }

    const setup = await prisma.setup.create({
      data: {
        name,
        description: description || null,
      },
    });

    return NextResponse.json(setup, { status: 201 });
  } catch (error) {
    console.error("Error creating setup:", error);
    return NextResponse.json(
      { error: "Failed to create setup" },
      { status: 500 }
    );
  }
}
