import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

function computeSurprise(actual: number | null, forecast: number | null) {
  if (actual === null || forecast === null) return { surprise: null, surpriseMag: null };
  const delta = actual - forecast;
  const surpriseMag = forecast !== 0 ? (delta / Math.abs(forecast)) * 100 : null;
  let surprise: string;
  if (actual > forecast) surprise = "hot";
  else if (actual < forecast) surprise = "cold";
  else surprise = "inline";
  return { surprise, surpriseMag };
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { actual, forecast } = body;

  const { surprise, surpriseMag } = computeSurprise(
    actual ?? null,
    forecast ?? null
  );

  const event = await prisma.macroEvent.update({
    where: { id },
    data: {
      date: new Date(body.date),
      eventName: body.eventName,
      category: body.category,
      actual: actual ?? null,
      forecast: forecast ?? null,
      previous: body.previous ?? null,
      unit: body.unit ?? null,
      surprise: body.surprise ?? surprise,
      surpriseMag: body.surpriseMag ?? surpriseMag,
      btcPreMove: body.btcPreMove ?? null,
      spxPreMove: body.spxPreMove ?? null,
      btcT5m: body.btcT5m ?? null,
      btcT15m: body.btcT15m ?? null,
      btcT30m: body.btcT30m ?? null,
      btcT1h: body.btcT1h ?? null,
      btcT4h: body.btcT4h ?? null,
      btcT24h: body.btcT24h ?? null,
      btcT48h: body.btcT48h ?? null,
      spxT5m: body.spxT5m ?? null,
      spxT15m: body.spxT15m ?? null,
      spxT30m: body.spxT30m ?? null,
      spxT1h: body.spxT1h ?? null,
      spxT4h: body.spxT4h ?? null,
      spxT24h: body.spxT24h ?? null,
      spxT48h: body.spxT48h ?? null,
      notes: body.notes ?? null,
    },
  });

  return NextResponse.json({ event });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.macroEvent.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
