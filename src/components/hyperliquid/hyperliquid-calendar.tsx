"use client";

import { useState, useMemo } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, calendarDateToString } from "@/lib/utils";
import { useHyperliquid } from "@/contexts/hyperliquid-context";

interface DailyStat {
  date: string;
  pnl: number;
  trades: number;
}

interface HyperliquidCalendarProps {
  dailyStats: DailyStat[];
}

export function HyperliquidCalendar({ dailyStats }: HyperliquidCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const { formatValue } = useHyperliquid();

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const statsByDate = useMemo(() => {
    const map = new Map<string, DailyStat>();
    dailyStats.forEach((stat) => {
      map.set(stat.date, stat);
    });
    return map;
  }, [dailyStats]);

  const getDayStats = (date: Date) => {
    // Use local date string to match the displayed calendar date
    const dateKey = calendarDateToString(date);
    return statsByDate.get(dateKey) || null;
  };

  const selectedDayStat = selectedDate
    ? statsByDate.get(calendarDateToString(selectedDate))
    : null;

  const monthStats = useMemo(() => {
    const monthData = dailyStats.filter((stat) => {
      const statDate = new Date(stat.date);
      return isSameMonth(statDate, currentDate);
    });

    const totalPnl = monthData.reduce((sum, s) => sum + s.pnl, 0);
    const totalTrades = monthData.reduce((sum, s) => sum + s.trades, 0);
    const winDays = monthData.filter((s) => s.pnl > 0).length;
    const lossDays = monthData.filter((s) => s.pnl < 0).length;
    const winRate = monthData.length > 0 ? (winDays / monthData.length) * 100 : 0;

    return {
      totalPnl,
      totalTrades,
      winDays,
      lossDays,
      winRate,
      tradingDays: monthData.length,
    };
  }, [dailyStats, currentDate]);

  return (
    <div className="space-y-4">
      {/* Month Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div
              className={cn(
                "text-2xl font-bold",
                monthStats.totalPnl >= 0 ? "text-profit" : "text-loss"
              )}
            >
              {monthStats.totalPnl >= 0 ? "+" : ""}{formatValue(monthStats.totalPnl)}
            </div>
            <p className="text-xs text-muted-foreground">Monthly P&L</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{monthStats.totalTrades}</div>
            <p className="text-xs text-muted-foreground">Trades This Month</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {monthStats.winRate.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Win Day Rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-profit">
                {monthStats.winDays}
              </span>
              <span className="text-muted-foreground">/</span>
              <span className="text-xl font-bold text-loss">
                {monthStats.lossDays}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">Green / Red Days</p>
          </CardContent>
        </Card>
      </div>

      {/* Calendar */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle>{format(currentDate, "MMMM yyyy")}</CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentDate(subMonths(currentDate, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              onClick={() => setCurrentDate(new Date())}
            >
              Today
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentDate(addMonths(currentDate, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Day headers */}
          <div className="grid grid-cols-7 mb-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div
                key={day}
                className="p-2 text-center text-sm font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const stats = getDayStats(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isToday = isSameDay(day, new Date());

              return (
                <button
                  key={day.toISOString()}
                  onClick={() => {
                    if (stats) {
                      setSelectedDate(day);
                      setIsSheetOpen(true);
                    }
                  }}
                  className={cn(
                    "relative min-h-[80px] p-2 rounded-lg border transition-colors text-left",
                    isCurrentMonth
                      ? "bg-card hover:bg-muted/50"
                      : "bg-muted/20 opacity-50",
                    isToday && "ring-2 ring-primary",
                    stats && "cursor-pointer"
                  )}
                >
                  <span
                    className={cn(
                      "text-sm",
                      isToday && "font-bold text-primary"
                    )}
                  >
                    {format(day, "d")}
                  </span>

                  {stats && (
                    <div className="mt-1 space-y-1">
                      <div
                        className={cn(
                          "text-xs font-semibold",
                          stats.pnl >= 0 ? "text-profit" : "text-loss"
                        )}
                      >
                        {stats.pnl >= 0 ? "+" : ""}{formatValue(stats.pnl)}
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1 py-0"
                        >
                          {stats.trades} trade{stats.trades > 1 ? "s" : ""}
                        </Badge>
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Day Detail Sheet */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy")}
            </SheetTitle>
          </SheetHeader>

          <ScrollArea className="h-[calc(100vh-100px)] pr-4">
            <div className="space-y-4 pt-4">
              {selectedDayStat && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 pb-4 border-b">
                    <div>
                      <p className="text-sm text-muted-foreground">P&L</p>
                      <p
                        className={cn(
                          "text-2xl font-bold",
                          selectedDayStat.pnl >= 0 ? "text-profit" : "text-loss"
                        )}
                      >
                        {selectedDayStat.pnl >= 0 ? "+" : ""}
                        {formatValue(selectedDayStat.pnl)}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Trades</p>
                      <p className="text-2xl font-bold">{selectedDayStat.trades}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground mb-2">Summary</p>
                    <p className="text-sm">
                      {selectedDayStat.pnl >= 0 ? "Profitable" : "Losing"} day with{" "}
                      {selectedDayStat.trades} trade{selectedDayStat.trades > 1 ? "s" : ""}.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
}
