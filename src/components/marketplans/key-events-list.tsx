"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X, Download, RefreshCw, Loader2, FileText, Zap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { RichTextarea } from "@/components/ui/rich-textarea";

export interface CalendarEvent {
  title: string;
  country: string;
  date: string;
  time: string;
  impact: string;
  forecast: string;
  previous: string;
  actual: string;
  dayName: string;
  monthDay: string;
}

export interface KeyEventsData {
  manualEvents: string[];
  calendarEvents: CalendarEvent[];
}

// Indicators where higher = bad for USD (inverted color logic)
const INVERTED_INDICATORS = [
  "unemployment",
  "jobless",
  "initial claims",
];

function parseNumeric(val: string): number | null {
  if (!val) return null;
  const cleaned = val.replace(/[%KMB,]/gi, "").trim();
  const num = parseFloat(cleaned);
  if (isNaN(num)) return null;
  // Handle K/M/B suffixes
  const upper = val.toUpperCase();
  if (upper.includes("B")) return num * 1_000_000_000;
  if (upper.includes("M")) return num * 1_000_000;
  if (upper.includes("K")) return num * 1_000;
  return num;
}

function getActualColor(event: CalendarEvent): string {
  const actual = parseNumeric(event.actual);
  const forecast = parseNumeric(event.forecast);
  if (actual === null || forecast === null) return "";

  const isInverted = INVERTED_INDICATORS.some((kw) =>
    event.title.toLowerCase().includes(kw)
  );

  if (actual === forecast) return "";
  const isBetter = isInverted ? actual < forecast : actual > forecast;
  return isBetter ? "text-green-500" : "text-red-500";
}

function parseKeyEventsData(raw: string): KeyEventsData {
  try {
    const parsed = JSON.parse(raw);
    // New format
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "calendarEvents" in parsed) {
      return parsed as KeyEventsData;
    }
    // Old format: string[]
    if (Array.isArray(parsed)) {
      return { manualEvents: parsed as string[], calendarEvents: [] };
    }
  } catch {}
  return { manualEvents: [], calendarEvents: [] };
}

interface KeyEventsListProps {
  eventsJson: string;
  onChange: (json: string) => void;
  readOnly?: boolean;
  weekStart?: string;
  insights?: string | null;
  onInsightsChange?: (html: string) => void;
  scenarios?: string | null;
  onScenariosChange?: (html: string) => void;
  weekId?: string;
}

function getTodayLocalString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function KeyEventsList({ eventsJson, onChange, readOnly, weekStart, insights, onInsightsChange, scenarios, onScenariosChange, weekId }: KeyEventsListProps) {
  const data = parseKeyEventsData(eventsJson);
  const todayString = getTodayLocalString();
  const [loading, setLoading] = useState(false);
  const [syncingActuals, setSyncingActuals] = useState(false);

  const save = (updates: Partial<KeyEventsData>) => {
    onChange(JSON.stringify({ ...data, ...updates }));
  };

  // Manual events
  const addEvent = () => save({ manualEvents: [...data.manualEvents, ""] });
  const removeEvent = (i: number) => save({ manualEvents: data.manualEvents.filter((_, idx) => idx !== i) });
  const updateEvent = (i: number, value: string) => {
    const newEvents = [...data.manualEvents];
    newEvents[i] = value;
    save({ manualEvents: newEvents });
  };

  // Calendar
  const fetchCalendar = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (weekStart) params.set("weekStart", weekStart);
      const res = await fetch(`/api/marketplans/forex-calendar?${params}`);
      if (!res.ok) throw new Error("Failed");
      const result = await res.json();
      const fetched = (result.events as CalendarEvent[]).map((e) => ({
        ...e,
        actual: "",
      }));
      // Merge: keep existing actual values if same event exists
      const merged = fetched.map((e) => {
        const existing = data.calendarEvents.find(
          (c) => c.title === e.title && c.date === e.date
        );
        return existing ? { ...e, actual: existing.actual } : e;
      });
      save({ calendarEvents: merged });
    } catch {
      alert("Failed to fetch events from Forex Factory.");
    } finally {
      setLoading(false);
    }
  };

  const syncActuals = async () => {
    if (!data.calendarEvents.length) return;
    setSyncingActuals(true);
    try {
      const res = await fetch("/api/marketplans/refresh-actuals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: data.calendarEvents }),
      });
      if (!res.ok) throw new Error("Failed");
      const result = await res.json();
      save({ calendarEvents: result.events });
    } catch {
      alert("Failed to sync actuals from TradingView.");
    } finally {
      setSyncingActuals(false);
    }
  };

  const updateActual = (i: number, actual: string) => {
    const newCal = [...data.calendarEvents];
    newCal[i] = { ...newCal[i], actual };
    save({ calendarEvents: newCal });
  };

  const clearCalendar = () => save({ calendarEvents: [] });

  // Group calendar events by day
  const groupedByDay: { dayLabel: string; events: { event: CalendarEvent; globalIndex: number }[] }[] = [];
  const dayMap = new Map<string, { event: CalendarEvent; globalIndex: number }[]>();
  data.calendarEvents.forEach((e, idx) => {
    const key = `${e.dayName}|${e.monthDay}`;
    if (!dayMap.has(key)) dayMap.set(key, []);
    dayMap.get(key)!.push({ event: e, globalIndex: idx });
  });
  for (const [dayLabel, evts] of dayMap) {
    groupedByDay.push({ dayLabel, events: evts });
  }

  const hasCalendar = data.calendarEvents.length > 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium">Key Events This Week</label>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 text-xs px-2.5">
                <FileText className="mr-1 h-3 w-3" />
                Insights
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[90vw] sm:max-w-[50vw] w-full max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Insights — Key Events This Week</DialogTitle>
              </DialogHeader>
              <RichTextarea
                value={insights || ""}
                onChange={(html) => onInsightsChange?.(html)}
                placeholder="Develop your analysis of the key events and their potential market impact..."
                uploadContext={`weekly-${weekId}-keyevents`}
                readOnly={readOnly}
              />
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 text-xs px-2.5">
                <FileText className="mr-1 h-3 w-3" />
                Scenarios
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[90vw] sm:max-w-[70vw] w-full max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Scenarios — Key Events This Week</DialogTitle>
              </DialogHeader>
              <RichTextarea
                value={scenarios || ""}
                onChange={(html) => onScenariosChange?.(html)}
                placeholder="Describe your scenarios (Risk-On / Risk-Off / Mixed) for each key event..."
                uploadContext={`weekly-${weekId}-scenarios`}
                readOnly={readOnly}
              />
            </DialogContent>
          </Dialog>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2">
            {hasCalendar && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={syncActuals}
                  disabled={syncingActuals || loading}
                  title="Pull actual values from TradingView"
                >
                  {syncingActuals ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <Zap className="mr-1 h-3 w-3" />
                  )}
                  Sync Actuals
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={fetchCalendar}
                  disabled={loading || syncingActuals}
                >
                  {loading ? (
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-1 h-3 w-3" />
                  )}
                  Refresh
                </Button>
              </>
            )}
            {!hasCalendar && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchCalendar}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <Download className="mr-1 h-3 w-3" />
                )}
                USD Red Folder
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={addEvent}>
              <Plus className="mr-1 h-3 w-3" /> Add
            </Button>
          </div>
        )}
      </div>

      {/* Forex Factory style calendar table */}
      {hasCalendar && (
        <div className="border border-border rounded-md overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/60 border-b border-border text-xs font-bold uppercase tracking-wide text-left">
                <th className="px-3 py-2 w-20">Date</th>
                <th className="px-2 py-2 w-16">Time</th>
                <th className="px-2 py-2 w-12">Ccy</th>
                <th className="px-2 py-2 w-12">Impact</th>
                <th className="px-2 py-2">Event</th>
                <th className="px-2 py-2 w-20 text-right">Actual</th>
                <th className="px-2 py-2 w-20 text-right">Forecast</th>
                <th className="px-2 py-2 w-20 text-right">Previous</th>
              </tr>
            </thead>
            <tbody>
              {groupedByDay.map(({ dayLabel, events: dayEvents }) => {
                const [dayName, monthDay] = dayLabel.split("|");
                const eventDate = dayEvents[0]?.event.date ?? "";
                const eventLocalDate = eventDate ? (() => { const d = new Date(eventDate); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; })() : "";
                const isToday = eventLocalDate === todayString;
                return dayEvents.map(({ event: e, globalIndex }, i) => (
                  <tr
                    key={`${dayLabel}-${i}`}
                    className={`border-b border-border last:border-b-0 transition-colors ${isToday ? "bg-muted/40" : "hover:bg-muted/30"}`}
                  >
                    <td className="px-3 py-2 text-xs font-semibold align-top">
                      {i === 0 ? (
                        <>
                          <div>{dayName}</div>
                          <div className="text-muted-foreground font-normal">{monthDay}</div>
                        </>
                      ) : null}
                    </td>
                    <td className="px-2 py-2 text-xs">{e.time}</td>
                    <td className="px-2 py-2 text-xs font-medium">{e.country}</td>
                    <td className="px-2 py-2">
                      <div className="w-4 h-4 rounded-sm bg-red-600" title="High Impact" />
                    </td>
                    <td className="px-2 py-2">
                      <span className="font-medium">{e.title}</span>
                    </td>
                    <td className="px-2 py-2 text-right">
                      {!readOnly ? (
                        <Input
                          value={e.actual}
                          onChange={(ev) => updateActual(globalIndex, ev.target.value)}
                          className="h-6 w-20 text-xs text-right ml-auto border-dashed"
                          placeholder="—"
                        />
                      ) : (
                        <span className={`text-xs ${e.actual ? `font-semibold ${getActualColor(e)}` : "text-muted-foreground"}`}>
                          {e.actual || "—"}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-xs text-right">{e.forecast || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-2 py-2 text-xs text-right">{e.previous || <span className="text-muted-foreground">—</span>}</td>
                  </tr>
                ));
              })}
            </tbody>
          </table>

          {!readOnly && (
            <div className="border-t border-border px-3 py-2 flex justify-end">
              <Button type="button" variant="ghost" size="sm" onClick={clearCalendar} className="text-xs text-muted-foreground">
                <X className="mr-1 h-3 w-3" />
                Clear calendar
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Read-only: show calendar if present even without edit mode */}
      {readOnly && !hasCalendar && data.manualEvents.length === 0 && (
        <p className="text-sm text-muted-foreground">No events added yet.</p>
      )}

      {/* Manual events list */}
      {!readOnly && data.manualEvents.map((event, i) => (
        <div key={i} className="flex gap-2">
          <Input
            value={event}
            onChange={(e) => updateEvent(i, e.target.value)}
            placeholder="e.g. FOMC Wednesday 2pm, CPI Thursday 8:30am..."
          />
          <Button type="button" variant="ghost" size="icon" onClick={() => removeEvent(i)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}

      {readOnly && data.manualEvents.length > 0 && (
        <ul className="list-disc list-inside space-y-1">
          {data.manualEvents.map((event, i) => (
            <li key={i} className="text-sm">{event || <span className="text-muted-foreground italic">-</span>}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
