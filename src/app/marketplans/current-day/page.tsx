import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";

export default async function CurrentDayPage() {
  const now = new Date();

  const current = await prisma.weeklyOutlook.findFirst({
    where: {
      weekStart: { lte: now },
      weekEnd: { gte: now },
    },
  });

  if (current) {
    redirect(`/marketplans/${current.id}?tab=daily-plans`);
  }

  const latest = await prisma.weeklyOutlook.findFirst({
    orderBy: [{ year: "desc" }, { weekNumber: "desc" }],
  });

  if (latest) {
    redirect(`/marketplans/${latest.id}?tab=daily-plans`);
  }

  redirect("/marketplans");
}
