"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { WeeklyOutlook } from "@/types";
import type { CalendarEvent, KeyEventsData } from "./key-events-list";

interface WeeklyOutlookCardProps {
  outlook: WeeklyOutlook;
}

function parseKeyEventsData(raw: string): KeyEventsData {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "calendarEvents" in parsed) {
      return parsed as KeyEventsData;
    }
    if (Array.isArray(parsed)) {
      return { manualEvents: parsed as string[], calendarEvents: [] };
    }
  } catch {}
  return { manualEvents: [], calendarEvents: [] };
}

function getTodayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function MiniEventsPanel({ eventsJson }: { eventsJson: string }) {
  const data = parseKeyEventsData(eventsJson);
  const events = data.calendarEvents;

  const dayOrder: string[] = [];
  const dayMap = new Map<string, CalendarEvent[]>();
  events.forEach((e) => {
    const key = e.date || `${e.dayName}|${e.monthDay}`;
    if (!dayMap.has(key)) {
      dayMap.set(key, []);
      dayOrder.push(key);
    }
    dayMap.get(key)!.push(e);
  });

  const today = getTodayString();
  const todayIdx = dayOrder.findIndex((k) => k === today || k.startsWith(today));
  const [dayIdx, setDayIdx] = useState(todayIdx >= 0 ? todayIdx : 0);

  if (dayOrder.length === 0) return null;

  const currentKey = dayOrder[dayIdx];
  const currentEvents = dayMap.get(currentKey) || [];
  const sample = currentEvents[0];
  const isToday = currentKey === today || currentKey.startsWith(today);

  const handleNav = (e: React.MouseEvent, dir: number) => {
    e.preventDefault();
    e.stopPropagation();
    setDayIdx((i) => Math.max(0, Math.min(dayOrder.length - 1, i + dir)));
  };

  return (
    <div className="border-r border-border pr-4 mr-0" onClick={(e) => e.preventDefault()}>
      {/* Day header */}
      <div className="flex items-center gap-1 mb-1">
        <button
          onClick={(e) => handleNav(e, -1)}
          disabled={dayIdx === 0}
          className="p-0.5 rounded hover:bg-muted disabled:opacity-30 transition-colors shrink-0"
        >
          <ChevronLeft className="h-3 w-3" />
        </button>
        <span className="text-xs font-semibold">
          {sample?.dayName} {sample?.monthDay}
        </span>
        {isToday && (
          <span className="text-[10px] bg-primary text-primary-foreground px-1 py-0.5 rounded leading-none">Today</span>
        )}
        <span className="text-[10px] text-muted-foreground">{dayIdx + 1}/{dayOrder.length}</span>
        <button
          onClick={(e) => handleNav(e, 1)}
          disabled={dayIdx === dayOrder.length - 1}
          className="p-0.5 rounded hover:bg-muted disabled:opacity-30 transition-colors shrink-0"
        >
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>
      {/* Events */}
      <div className="space-y-0.5">
        {currentEvents.map((e, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground w-14 shrink-0">{e.time}</span>
            <span className="text-muted-foreground w-8 shrink-0">{e.country}</span>
            <div className="w-2 h-2 rounded-sm bg-red-600 shrink-0" />
            <span className="truncate font-medium">{e.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WeeklyOutlookCard({ outlook }: WeeklyOutlookCardProps) {
  const weekStart = new Date(outlook.weekStart);
  const weekEnd = new Date(outlook.weekEnd);
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  const eventsData = parseKeyEventsData(outlook.keyEvents);
  const hasCalendarEvents = eventsData.calendarEvents.length > 0;

  return (
    <Link href={`/marketplans/${outlook.id}`}>
      <Card className="hover:bg-muted/50 transition-colors cursor-pointer overflow-hidden">
        <div className="flex items-stretch">
          {/* Cover image — full card height */}
          {outlook.coverImage && (
            <img
              src={outlook.coverImage}
              alt="Cover"
              className="w-40 h-24 object-cover shrink-0 ml-3 my-3 rounded-md"
            />
          )}
          <CardContent className="p-4 flex-1">
            <div className="flex items-center gap-3 h-full">
              {/* Left: week info — grows to fill space */}
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <h3 className="font-semibold">
                    Week {outlook.weekNumber}, {outlook.year}
                  </h3>
                  {outlook.title && (
                    <span className="text-sm font-medium text-muted-foreground truncate">· {outlook.title}</span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {fmt(weekStart)} — {fmt(weekEnd)}
                </p>
              </div>

              {/* Events column — fixed width so all cards align */}
              <div className="w-72 shrink-0">
                {hasCalendarEvents && <MiniEventsPanel eventsJson={outlook.keyEvents} />}
              </div>

              {/* Badges column — fixed width so all cards align */}
              <div className="w-44 shrink-0 flex gap-1.5 flex-wrap justify-end">
                {outlook.regime && (
                  <Badge variant="outline">{outlook.regime}</Badge>
                )}
                {outlook.riskTone && (
                  <Badge variant="secondary">{outlook.riskTone}</Badge>
                )}
                {outlook.primaryBias && (
                  <Badge
                    variant={
                      outlook.primaryBias === "Bullish"
                        ? "default"
                        : outlook.primaryBias === "Bearish"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {outlook.primaryBias}
                  </Badge>
                )}
              </div>
            </div>
          </CardContent>
        </div>
      </Card>
    </Link>
  );
}
