import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";

export default async function PreviousWeekPage() {
  const now = new Date();

  // Find current week first
  const current = await prisma.weeklyOutlook.findFirst({
    where: {
      weekStart: { lte: now },
      weekEnd: { gte: now },
    },
    orderBy: [{ year: "desc" }, { weekNumber: "desc" }],
  });

  if (current) {
    // Get the week before the current one
    const previous = await prisma.weeklyOutlook.findFirst({
      where: {
        OR: [
          { year: current.year, weekNumber: { lt: current.weekNumber } },
          { year: { lt: current.year } },
        ],
      },
      orderBy: [{ year: "desc" }, { weekNumber: "desc" }],
    });
    if (previous) redirect(`/marketplans/${previous.id}`);
  }

  // Fallback: second most recent plan
  const all = await prisma.weeklyOutlook.findMany({
    orderBy: [{ year: "desc" }, { weekNumber: "desc" }],
    take: 2,
  });

  if (all.length >= 2) redirect(`/marketplans/${all[1].id}`);
  if (all.length === 1) redirect(`/marketplans/${all[0].id}`);

  redirect("/marketplans");
}
