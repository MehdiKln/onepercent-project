import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";

export default async function CurrentWeekPage() {
  const now = new Date();

  // Find the weekly plan whose range contains today
  const current = await prisma.weeklyOutlook.findFirst({
    where: {
      weekStart: { lte: now },
      weekEnd: { gte: now },
    },
  });

  if (current) {
    redirect(`/marketplans/${current.id}`);
  }

  // Fallback: most recent plan
  const latest = await prisma.weeklyOutlook.findFirst({
    orderBy: [{ year: "desc" }, { weekNumber: "desc" }],
  });

  if (latest) {
    redirect(`/marketplans/${latest.id}`);
  }

  redirect("/marketplans");
}
