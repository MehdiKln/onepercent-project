import prisma from "@/lib/prisma";
import { TradingCalendar } from "@/components/calendar/trading-calendar";

async function getTradesForCalendar() {
  const trades = await prisma.trade.findMany({
    where: { portfolio: "manual" },
    include: { setup: true },
    orderBy: { date: "desc" },
  });

  return trades.map((t) => ({
    ...t,
    emotions: JSON.parse(t.emotions) as string[],
  }));
}

export default async function CalendarPage() {
  const trades = await getTradesForCalendar();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
        <p className="text-muted-foreground">
          View your trading activity by date
        </p>
      </div>

      <TradingCalendar trades={trades} />
    </div>
  );
}
