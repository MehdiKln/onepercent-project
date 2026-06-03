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
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { formatPercent } from "@/lib/calculations";
import { useDisplayMode } from "@/contexts/display-mode-context";
import { DisplayModeToggle } from "@/components/journal/display-mode-toggle";

interface Trade {
  id: string;
  ticker: string;
  date: Date;
  direction: string;
  pnlPercent: number | null;
  realizedRR: number | null;
  result: string | null;
  setup?: { name: string } | null;
}

interface TradingCalendarProps {
  trades: Trade[];
  compact?: boolean;
}

export function TradingCalendar({ trades, compact = false }: TradingCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const { displayMode } = useDisplayMode();

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const tradesByDate = useMemo(() => {
    const map = new Map<string, Trade[]>();
    trades.forEach((trade) => {
      const dateKey = format(new Date(trade.date), "yyyy-MM-dd");
      if (!map.has(dateKey)) {
        map.set(dateKey, []);
      }
      map.get(dateKey)!.push(trade);
    });
    return map;
  }, [trades]);

  const getDayStats = (date: Date) => {
    const dateKey = format(date, "yyyy-MM-dd");
    const dayTrades = tradesByDate.get(dateKey) || [];

    if (dayTrades.length === 0) return null;

    const totalRR = dayTrades.reduce((sum, t) => sum + (t.realizedRR || 0), 0);
    const totalPnl = dayTrades.reduce((sum, t) => sum + (t.pnlPercent || 0), 0);
    const wins = dayTrades.filter((t) => t.result === "Win").length;
    const winRate = dayTrades.length > 0 ? (wins / dayTrades.length) * 100 : 0;

    return {
      trades: dayTrades,
      count: dayTrades.length,
      totalRR,
      totalPnl,
      winRate,
    };
  };

  const selectedDayTrades = selectedDate
    ? tradesByDate.get(format(selectedDate, "yyyy-MM-dd")) || []
    : [];

  const monthStats = useMemo(() => {
    const monthTrades = trades.filter((t) => {
      const tradeDate = new Date(t.date);
      return isSameMonth(tradeDate, currentDate);
    });

    const totalRR = monthTrades.reduce((sum, t) => sum + (t.realizedRR || 0), 0);
    const totalPnl = monthTrades.reduce((sum, t) => sum + (t.pnlPercent || 0), 0);
    const wins = monthTrades.filter((t) => t.result === "Win").length;
    const winRate =
      monthTrades.length > 0 ? (wins / monthTrades.length) * 100 : 0;

    return {
      count: monthTrades.length,
      totalRR,
      totalPnl,
      winRate,
      wins,
      losses: monthTrades.filter((t) => t.result === "Loss").length,
    };
  }, [trades, currentDate]);

  const formatDayValue = (stats: { totalRR: number; totalPnl: number }) => {
    if (displayMode === "pnl") {
      return formatPercent(stats.totalPnl);
    }
    return `${stats.totalRR >= 0 ? "+" : ""}${stats.totalRR.toFixed(2)}R`;
  };

  const formatTradeValue = (trade: Trade) => {
    if (displayMode === "pnl") {
      if (trade.pnlPercent !== null) {
        return formatPercent(trade.pnlPercent);
      }
      return "Open";
    }
    if (trade.realizedRR !== null) {
      return `${trade.realizedRR >= 0 ? "+" : ""}${trade.realizedRR.toFixed(2)}R`;
    }
    return "Open";
  };

  const getValueColor = (value: number) => {
    return value >= 0 ? "text-profit" : "text-loss";
  };

  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      {/* Month Stats */}
      {!compact && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{monthStats.count}</div>
              <p className="text-xs text-muted-foreground">Trades This Month</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div
                className={`text-2xl font-bold ${
                  displayMode === "pnl"
                    ? getValueColor(monthStats.totalPnl)
                    : getValueColor(monthStats.totalRR)
                }`}
              >
                {displayMode === "pnl"
                  ? formatPercent(monthStats.totalPnl)
                  : `${monthStats.totalRR >= 0 ? "+" : ""}${monthStats.totalRR.toFixed(2)}R`}
              </div>
              <p className="text-xs text-muted-foreground">
                Monthly {displayMode === "pnl" ? "P&L" : "R"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">
                {monthStats.winRate.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground">Win Rate</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-profit">
                  {monthStats.wins}W
                </span>
                <span className="text-muted-foreground">/</span>
                <span className="text-xl font-bold text-loss">
                  {monthStats.losses}L
                </span>
              </div>
              <p className="text-xs text-muted-foreground">Win/Loss</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Calendar */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle>{format(currentDate, "MMMM yyyy")}</CardTitle>
          <div className="flex items-center gap-2">
            <DisplayModeToggle />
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
              const dayValue = displayMode === "pnl" ? stats?.totalPnl : stats?.totalRR;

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
                          (dayValue || 0) >= 0 ? "text-profit" : "text-loss"
                        )}
                      >
                        {formatDayValue(stats)}
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1 py-0"
                        >
                          {stats.count} trade{stats.count > 1 ? "s" : ""}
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
              {/* Day Summary */}
              {selectedDate && (
                <div className="grid grid-cols-2 gap-4 pb-4 border-b">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Total {displayMode === "pnl" ? "P&L" : "R"}
                    </p>
                    <p
                      className={cn(
                        "text-lg font-bold",
                        (() => {
                          const value = displayMode === "pnl"
                            ? selectedDayTrades.reduce((sum, t) => sum + (t.pnlPercent || 0), 0)
                            : selectedDayTrades.reduce((sum, t) => sum + (t.realizedRR || 0), 0);
                          return value >= 0 ? "text-profit" : "text-loss";
                        })()
                      )}
                    >
                      {(() => {
                        if (displayMode === "pnl") {
                          const total = selectedDayTrades.reduce(
                            (sum, t) => sum + (t.pnlPercent || 0),
                            0
                          );
                          return formatPercent(total);
                        }
                        const total = selectedDayTrades.reduce(
                          (sum, t) => sum + (t.realizedRR || 0),
                          0
                        );
                        return `${total >= 0 ? "+" : ""}${total.toFixed(2)}R`;
                      })()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Trades</p>
                    <p className="text-lg font-bold">{selectedDayTrades.length}</p>
                  </div>
                </div>
              )}

              {/* Trade List */}
              <div className="space-y-3">
                {selectedDayTrades.map((trade) => {
                  const value = displayMode === "pnl" ? trade.pnlPercent : trade.realizedRR;

                  return (
                    <Link
                      key={trade.id}
                      href={`/trades/${trade.id}`}
                      className="block p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <CryptoIcon symbol={trade.ticker} size="md" className="h-8 w-8" />
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{trade.ticker}</p>
                              {trade.direction === "Long" ? (
                                <TrendingUp className="h-3 w-3 text-profit" />
                              ) : (
                                <TrendingDown className="h-3 w-3 text-loss" />
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {trade.setup?.name || "No setup"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p
                            className={cn(
                              "font-semibold",
                              (value || 0) >= 0
                                ? "text-profit"
                                : "text-loss"
                            )}
                          >
                            {formatTradeValue(trade)}
                          </p>
                          {trade.result && (
                            <Badge
                              variant="secondary"
                              className={cn(
                                "text-xs",
                                trade.result === "Win" && "bg-profit/20 text-profit",
                                trade.result === "Loss" && "bg-loss/20 text-loss",
                                trade.result === "Ongoing" && "bg-blue-500/20 text-blue-500"
                              )}
                            >
                              {trade.result}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </div>
  );
}
