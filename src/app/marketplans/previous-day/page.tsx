import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function PreviousDayPage() {
  const now = new Date();

  // Yesterday
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const previousDayName = DAY_NAMES[yesterday.getUTCDay()];

  // Find the weekly plan that contains yesterday
  const plan = await prisma.weeklyOutlook.findFirst({
    where: {
      weekStart: { lte: yesterday },
      weekEnd: { gte: yesterday },
    },
  });

  if (plan) {
    redirect(`/marketplans/${plan.id}?tab=daily-plans&day=${previousDayName}`);
  }

  // Fallback: most recent plan, open on that day
  const latest = await prisma.weeklyOutlook.findFirst({
    orderBy: [{ year: "desc" }, { weekNumber: "desc" }],
  });

  if (latest) {
    redirect(`/marketplans/${latest.id}?tab=daily-plans&day=${previousDayName}`);
  }

  redirect("/marketplans");
}
