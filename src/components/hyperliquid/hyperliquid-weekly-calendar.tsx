"use client";

import { useState, useMemo } from "react";
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addWeeks,
  subWeeks,
  isSameDay,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, calendarDateToString } from "@/lib/utils";
import { useHyperliquid } from "@/contexts/hyperliquid-context";

interface DailyStat {
  date: string;
  pnl: number;
  trades: number;
}

interface HyperliquidWeeklyCalendarProps {
  dailyStats: DailyStat[];
}

export function HyperliquidWeeklyCalendar({ dailyStats }: HyperliquidWeeklyCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());

  const { formatValue } = useHyperliquid();

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: weekStart, end: weekEnd });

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

  const weekStats = useMemo(() => {
    const weekData = days.map(day => getDayStats(day)).filter(Boolean) as DailyStat[];

    const totalPnl = weekData.reduce((sum, s) => sum + s.pnl, 0);
    const totalTrades = weekData.reduce((sum, s) => sum + s.trades, 0);
    const winDays = weekData.filter((s) => s.pnl > 0).length;
    const lossDays = weekData.filter((s) => s.pnl < 0).length;
    const tradingDays = weekData.length;
    const winRate = tradingDays > 0 ? (winDays / tradingDays) * 100 : 0;

    return {
      totalPnl,
      totalTrades,
      winDays,
      lossDays,
      winRate,
      tradingDays,
    };
  }, [days, statsByDate]);

  return (
    <div className="space-y-4">
      {/* Week Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div
              className={cn(
                "text-2xl font-bold",
                weekStats.totalPnl >= 0 ? "text-profit" : "text-loss"
              )}
            >
              {weekStats.totalPnl >= 0 ? "+" : ""}{formatValue(weekStats.totalPnl)}
            </div>
            <p className="text-xs text-muted-foreground">Weekly P&L</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{weekStats.totalTrades}</div>
            <p className="text-xs text-muted-foreground">Trades This Week</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">
              {weekStats.winRate.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Win Day Rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-profit">
                {weekStats.winDays}
              </span>
              <span className="text-muted-foreground">/</span>
              <span className="text-xl font-bold text-loss">
                {weekStats.lossDays}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">Green / Red Days</p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Calendar */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle>
            {format(weekStart, "MMM d")} - {format(weekEnd, "MMM d, yyyy")}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentDate(subWeeks(currentDate, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              onClick={() => setCurrentDate(new Date())}
            >
              This Week
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentDate(addWeeks(currentDate, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Day grid */}
          <div className="grid grid-cols-7 gap-2">
            {days.map((day) => {
              const stats = getDayStats(day);
              const isToday = isSameDay(day, new Date());
              const dayName = format(day, "EEE");
              const dayNum = format(day, "d");

              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "relative min-h-[120px] p-3 rounded-lg border transition-colors",
                    "bg-card",
                    isToday && "ring-2 ring-primary"
                  )}
                >
                  <div className="flex flex-col items-center mb-2">
                    <span className="text-xs text-muted-foreground font-medium">
                      {dayName}
                    </span>
                    <span
                      className={cn(
                        "text-lg font-semibold",
                        isToday && "text-primary"
                      )}
                    >
                      {dayNum}
                    </span>
                  </div>

                  {stats ? (
                    <div className="space-y-2 text-center">
                      <div
                        className={cn(
                          "text-sm font-bold",
                          stats.pnl >= 0 ? "text-profit" : "text-loss"
                        )}
                      >
                        {stats.pnl >= 0 ? "+" : ""}{formatValue(stats.pnl)}
                      </div>
                      <Badge
                        variant="secondary"
                        className="text-[10px] px-1.5 py-0"
                      >
                        {stats.trades} trade{stats.trades > 1 ? "s" : ""}
                      </Badge>
                    </div>
                  ) : (
                    <div className="text-center text-xs text-muted-foreground mt-4">
                      No trades
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
