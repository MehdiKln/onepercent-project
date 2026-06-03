import prisma from "@/lib/prisma";
import { MacroEventsView } from "@/components/macro-events/macro-events-view";

export default async function EconomicEventsPage() {
  const events = await prisma.macroEvent.findMany({
    orderBy: { date: "desc" },
  });

  // Serialize dates to strings for client component
  const serialized = events.map((e) => ({
    ...e,
    date: e.date.toISOString(),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  }));

  return <MacroEventsView initialEvents={serialized} />;
}
