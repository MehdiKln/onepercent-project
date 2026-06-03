import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Calendar,
} from "lucide-react";
import prisma from "@/lib/prisma";
import Link from "next/link";
import { JournalTradesList } from "@/components/journal/journal-trades-list";

async function getTrades() {
  // Only fetch manual trades for the journal
  const trades = await prisma.trade.findMany({
    where: { portfolio: "manual" },
    include: { setup: true, images: true },
    orderBy: { date: "desc" },
  });

  return trades.map((t) => ({
    ...t,
    emotions: JSON.parse(t.emotions) as string[],
  }));
}

export default async function JournalPage() {
  const trades = await getTrades();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Journal</h1>
          <p className="text-muted-foreground">
            View and manage all your trades
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/journal/calendar">
            <Button variant="outline">
              <Calendar className="mr-2 h-4 w-4" />
              Calendar
            </Button>
          </Link>
          <Link href="/trades/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Trade
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{trades.length}</div>
            <p className="text-xs text-muted-foreground">Total Trades</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {trades.filter((t) => t.result === "Win").length}
            </div>
            <p className="text-xs text-muted-foreground">Winning Trades</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {trades.filter((t) => t.result === "Loss").length}
            </div>
            <p className="text-xs text-muted-foreground">Losing Trades</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {trades.filter((t) => t.result === "Ongoing").length}
            </div>
            <p className="text-xs text-muted-foreground">Open Positions</p>
          </CardContent>
        </Card>
      </div>

      {/* Trades List with Toggle */}
      <JournalTradesList trades={trades} />
    </div>
  );
}
