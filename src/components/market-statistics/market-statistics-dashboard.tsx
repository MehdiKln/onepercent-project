"use client";

import { useState, useEffect, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const RANGES = [
  { value: "30d", label: "30 Days" },
  { value: "90d", label: "90 Days" },
  { value: "180d", label: "180 Days" },
  { value: "1y", label: "1 Year" },
  { value: "2y", label: "2 Years" },
  { value: "3y", label: "3 Years" },
  { value: "5y", label: "5 Years" },
  { value: "10y", label: "10 Years" },
  { value: "all", label: "All Time" },
  { value: "custom", label: "Custom" },
];

const ASSETS = [
  { value: "BTC", label: "Bitcoin (BTC)" },
];

const TABS = ["Weekday Analysis", "Monthly Analysis", "Seasonality", "Heatmap", "Volume Heatmap", "Volume Tracker"];

const DAYS_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS_ORDER = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface WeekdayRow {
  day: string;
  avgReturn: number;
  winRate: number;
  count: number;
  stdDev: number;
}

interface MonthlyRow {
  month: string;
  avgReturn: number;
  medianReturn: number;
  winRate: number;
  count: number;
  stdDev: number;
}

interface HeatmapCell {
  day: string;
  month: string;
  avgReturn: number;
  count: number;
}

interface SeasonalitySeries {
  label: string;
  yearCount: number;
  monthlyData: MonthlyRow[];
}

interface YearlyCell {
  year: number;
  month: number; // 1-12
  return: number;
}

interface QuarterlyCell {
  year: number;
  quarter: number; // 1-4
  return: number;
}

interface HourlyHeatmapCell {
  hour: number;
  day: string;
  avgReturn: number;
  count: number;
}

interface SessionBreakdownCell {
  session: string;
  day: string;
  avgReturn: number;
  count: number;
}

interface VolumeHeatmapCell {
  hour: number;
  day: string;
  avgVolume: number;
  count: number;
}

interface SessionVolumeSummary {
  session: string;
  avgPerHour: number;
  peakHour: number;
  peakVolume: number;
  pctOfDailyAvg: number;
  hourCount: number;
}

interface HourlyData {
  asset: string;
  range: string;
  mode: string;
  totalHours: number;
  hourlyHeatmap: HourlyHeatmapCell[];
  sessionBreakdown: SessionBreakdownCell[];
}

interface VolumeData {
  asset: string;
  range: string;
  mode: string;
  totalDays: number;
  exchanges: string[];
  availableExchanges: string[];
  volumeHeatmap: VolumeHeatmapCell[];
  sessionVolumeSummary: SessionVolumeSummary[];
}

const EXCHANGE_OPTIONS: { key: string; label: string; color: string }[] = [
  { key: "binance-futures", label: "Binance Futures", color: "hsl(45, 90%, 50%)" },
  { key: "binance-spot", label: "Binance Spot", color: "hsl(45, 70%, 60%)" },
  { key: "bybit", label: "Bybit", color: "hsl(25, 85%, 55%)" },
  { key: "coinbase", label: "Coinbase", color: "hsl(217, 80%, 60%)" },
  { key: "hyperliquid", label: "Hyperliquid", color: "hsl(186, 80%, 45%)" },
];

interface StatsData {
  asset: string;
  range: string;
  totalDays: number;
  weekdayData: WeekdayRow[];
  monthlyData: MonthlyRow[];
  yearlyGrid: YearlyCell[];
  quarterlyGrid: QuarterlyCell[];
  seasonality: SeasonalitySeries[];
  heatmap: HeatmapCell[];
  weekdayInsights: string[];
  monthlyInsights: string[];
}

function colorForReturn(val: number, max: number): string {
  if (val === 0) return "hsl(var(--muted))";
  const intensity = Math.min(1, Math.abs(val) / Math.max(max, 0.01));
  if (val > 0) {
    const l = 45 - intensity * 20;
    return `hsl(142, 71%, ${l}%)`;
  } else {
    const l = 45 - intensity * 20;
    return `hsl(0, 72%, ${l}%)`;
  }
}

// Ranked coloring: bottom `cutoff` % = dark neutral, rest ramps to vivid
function colorForReturnRanked(val: number, sortedAbsValues: number[], cutoff = 0.5): string {
  if (val === 0 || sortedAbsValues.length === 0) return "hsl(var(--muted)/0.3)";
  const absVal = Math.abs(val);
  let rank = sortedAbsValues.findIndex((v) => v >= absVal);
  if (rank === -1) rank = sortedAbsValues.length;
  const pct = rank / sortedAbsValues.length;

  if (pct < cutoff) {
    return "hsl(220, 10%, 18%)";
  }

  const t = (pct - cutoff) / (1 - cutoff);

  if (val > 0) {
    const s = 30 + t * 65;          // 30% → 95%
    const l = 22 + t * 22;          // 22% → 44%
    return `hsl(142, ${s}%, ${l}%)`;
  } else {
    const s = 30 + t * 65;
    const l = 22 + t * 22;
    return `hsl(0, ${s}%, ${l}%)`;
  }
}

function fmt(v: number) {
  return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function cellColor(v: number): string {
  if (Math.abs(v) < 0.05) return "hsl(var(--muted))";
  const intensity = Math.min(1, Math.abs(v) / 50);
  if (v > 0) return `hsl(142, 71%, ${45 - intensity * 22}%)`;
  return `hsl(0, 72%, ${45 - intensity * 22}%)`;
}

function YearlyGridTable({
  yearlyGrid,
  monthlyData,
}: {
  yearlyGrid: YearlyCell[];
  monthlyData: MonthlyRow[];
}) {
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // Build lookup: year → month → return
  const lookup = new Map<string, number>();
  for (const cell of yearlyGrid) {
    lookup.set(`${cell.year}-${cell.month}`, cell.return);
  }

  // Sorted years descending
  const years = Array.from(new Set(yearlyGrid.map((c) => c.year))).sort((a, b) => b - a);

  // Collect all values for ranked coloring
  const allMonthlyVals = [
    ...yearlyGrid.map((c) => Math.abs(c.return)),
    ...monthlyData.map((r) => Math.abs(r.avgReturn)),
    ...monthlyData.map((r) => Math.abs(r.medianReturn)),
  ].filter((v) => v > 0).sort((a, b) => a - b);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Monthly Returns by Year</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2.5 px-3 font-semibold text-muted-foreground w-14">Year</th>
                {MONTHS.map((m) => (
                  <th key={m} className="text-center py-2.5 px-1 font-semibold text-muted-foreground min-w-[76px]">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {years.map((year) => (
                <tr key={year} className="border-b border-border/30">
                  <td className="py-2 px-3 font-semibold text-muted-foreground">{year}</td>
                  {MONTHS.map((_, mi) => {
                    const v = lookup.get(`${year}-${mi + 1}`);
                    if (v === undefined) {
                      return <td key={mi} className="py-2 px-1 text-center text-muted-foreground/30">—</td>;
                    }
                    return (
                      <td key={mi} className="py-2 px-1">
                        <div
                          className="rounded px-2 py-1.5 text-center font-semibold tabular-nums"
                          style={{ backgroundColor: colorForReturnRanked(v, allMonthlyVals, 0.25), color: "white" }}
                        >
                          {fmt(v)}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {/* Average row */}
              <tr className="border-t-2 border-border">
                <td className="py-2 px-3 font-bold">Avg</td>
                {monthlyData.map((row, mi) => (
                  <td key={mi} className="py-2 px-1">
                    <div
                      className="rounded px-2 py-1.5 text-center font-bold tabular-nums"
                      style={{ backgroundColor: colorForReturnRanked(row.avgReturn, allMonthlyVals, 0.25), color: "white" }}
                    >
                      {fmt(row.avgReturn)}
                    </div>
                  </td>
                ))}
              </tr>
              {/* Median row */}
              <tr className="border-t border-border/50">
                <td className="py-2 px-3 font-bold">Med</td>
                {monthlyData.map((row, mi) => (
                  <td key={mi} className="py-2 px-1">
                    <div
                      className="rounded px-2 py-1.5 text-center font-semibold tabular-nums"
                      style={{ backgroundColor: colorForReturnRanked(row.medianReturn, allMonthlyVals, 0.25), color: "white" }}
                    >
                      {fmt(row.medianReturn)}
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function QuarterlyGridTable({ quarterlyGrid }: { quarterlyGrid: QuarterlyCell[] }) {
  const QUARTERS = ["Q1", "Q2", "Q3", "Q4"];
  const lookup = new Map<string, number>();
  for (const cell of quarterlyGrid) {
    lookup.set(`${cell.year}-${cell.quarter}`, cell.return);
  }
  const years = Array.from(new Set(quarterlyGrid.map((c) => c.year))).sort((a, b) => b - a);

  // Compute average per quarter
  const qAvg = QUARTERS.map((_, qi) => {
    const vals = quarterlyGrid.filter((c) => c.quarter === qi + 1).map((c) => c.return);
    return vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Quarterly Returns by Year</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2.5 px-3 font-semibold text-muted-foreground w-14">Year</th>
                {QUARTERS.map((q) => (
                  <th key={q} className="text-center py-2.5 px-1 font-semibold text-muted-foreground min-w-[100px]">{q}</th>
                ))}
                <th className="text-center py-2.5 px-1 font-semibold text-muted-foreground min-w-[100px]">Annual</th>
              </tr>
            </thead>
            <tbody>
              {years.map((year) => {
                // Annual = compound of all quarters
                const yearReturns = QUARTERS.map((_, qi) => lookup.get(`${year}-${qi + 1}`)).filter((v) => v !== undefined) as number[];
                const annual = yearReturns.length > 0
                  ? (yearReturns.reduce((acc, r) => acc * (1 + r / 100), 1) - 1) * 100
                  : undefined;
                return (
                  <tr key={year} className="border-b border-border/30">
                    <td className="py-2 px-3 font-semibold text-muted-foreground">{year}</td>
                    {QUARTERS.map((_, qi) => {
                      const v = lookup.get(`${year}-${qi + 1}`);
                      if (v === undefined) return <td key={qi} className="py-2 px-1 text-center text-muted-foreground/30">—</td>;
                      return (
                        <td key={qi} className="py-2 px-1">
                          <div className="rounded px-2 py-1.5 text-center font-semibold tabular-nums" style={{ backgroundColor: cellColor(v), color: "white" }}>
                            {fmt(v)}
                          </div>
                        </td>
                      );
                    })}
                    <td className="py-2 px-1">
                      {annual !== undefined ? (
                        <div className="rounded px-2 py-1.5 text-center font-semibold tabular-nums" style={{ backgroundColor: cellColor(annual), color: "white" }}>
                          {fmt(annual)}
                        </div>
                      ) : (
                        <span className="text-muted-foreground/30">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-border">
                <td className="py-2 px-3 font-bold">Avg</td>
                {qAvg.map((v, qi) => (
                  <td key={qi} className="py-2 px-1">
                    <div className="rounded px-2 py-1.5 text-center font-bold tabular-nums" style={{ backgroundColor: cellColor(v), color: "white" }}>
                      {fmt(v)}
                    </div>
                  </td>
                ))}
                <td className="py-2 px-1">
                  <div className="rounded px-2 py-1.5 text-center font-bold tabular-nums" style={{ backgroundColor: cellColor(qAvg.reduce((s, v) => s + v, 0) / 4), color: "white" }}>
                    {fmt(qAvg.reduce((s, v) => s + v, 0) / 4)}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

// UTC+2 offset for Paris (CEST)
const PARIS_OFFSET = 2;
function toParisHour(utcHour: number): number {
  return (utcHour + PARIS_OFFSET) % 24;
}
function fmtParisHour(utcHour: number): string {
  return `${String(toParisHour(utcHour)).padStart(2, "0")}:00`;
}

// For UTC hours 22-23 (Paris 00-01), the Paris day is one day AHEAD of the UTC day.
// So when rendering a Paris day row, we need the PREVIOUS UTC day for those hours.
const DAYS_LIST = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function utcDayForParisRow(parisDay: string, utcHour: number): string {
  if (utcHour + PARIS_OFFSET >= 24) {
    // This UTC hour rolls into the next day in Paris time
    // So the UTC day is one day before the Paris day
    const idx = DAYS_LIST.indexOf(parisDay);
    return DAYS_LIST[(idx + 6) % 7]; // previous day
  }
  return parisDay;
}

function HourlyHeatmapTable({ hourlyHeatmap }: { hourlyHeatmap: HourlyHeatmapCell[] }) {
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  // Paris order: UTC 22,23,0,...,21
  const HOURS_PARIS_ORDER = [22, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

  const SESSION_HOURS: { session: string; hours: number[] }[] = [
    { session: "Late", hours: [22, 23] },
    { session: "Asia", hours: [0, 1, 2, 3, 4, 5, 6] },
    { session: "London", hours: [7, 8, 9, 10, 11] },
    { session: "NY", hours: [12, 13, 14, 15, 16, 17, 18, 19] },
    { session: "Late", hours: [20, 21] },
  ];

  const lookup = new Map<string, HourlyHeatmapCell>();
  for (const cell of hourlyHeatmap) {
    lookup.set(`${cell.hour}-${cell.day}`, cell);
  }

  // Only use actual day×hour cells (exclude Avg) for ranking
  const dayCells = hourlyHeatmap.filter((c) => c.day !== "Avg");
  const sortedAbs = dayCells.map((c) => Math.abs(c.avgReturn)).filter((v) => v > 0).sort((a, b) => a - b);
  const maxReturn = sortedAbs.length > 0 ? sortedAbs[sortedAbs.length - 1] : 0.1;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Hourly Performance Heatmap (Paris UTC+2)</CardTitle>
        <p className="text-xs text-muted-foreground mt-0.5">Average hourly return by hour of day and day of week</p>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="text-[10px] border-collapse w-full">
            <thead>
              <tr>
                <th className="py-1 px-1 text-left text-muted-foreground font-normal w-10" />
                {SESSION_HOURS.map((sg) => (
                  sg.hours.map((h, hi) => {
                    const cfg = SESSION_CONFIG[sg.session];
                    return (
                      <th
                        key={`${sg.session}-${h}`}
                        className={cn(
                          "py-1.5 px-0.5 text-center font-semibold min-w-[46px]",
                          hi === 0 && "border-l-2"
                        )}
                        style={{
                          color: cfg.color,
                          borderLeftColor: hi === 0 ? cfg.color : undefined,
                        }}
                      >
                        {String(toParisHour(h)).padStart(2, "0")}
                      </th>
                    );
                  })
                ))}
                <th className="py-1.5 px-1 text-center font-semibold text-primary min-w-[52px]">Avg</th>
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day) => (
                <tr key={day} className="border-b border-border/20">
                  <td className="py-0.5 px-1 font-semibold text-muted-foreground">{day}</td>
                  {HOURS_PARIS_ORDER.map((h) => {
                    const utcDay = utcDayForParisRow(day, h);
                    const cell = lookup.get(`${h}-${utcDay}`);
                    const val = cell?.avgReturn ?? 0;
                    const cnt = cell?.count ?? 0;
                    return (
                      <td key={h} className="px-0.5 py-0.5">
                        <div
                          className="rounded flex items-center justify-center h-8 cursor-default"
                          style={{ backgroundColor: cnt > 0 ? colorForReturnRanked(val, sortedAbs) : "transparent" }}
                          title={`${fmtParisHour(h)} ${day}: ${val >= 0 ? "+" : ""}${val.toFixed(3)}% (${cnt} samples)`}
                        >
                          {cnt > 0 ? (
                            <span className="text-white font-semibold text-[9px]">
                              {val >= 0 ? "+" : ""}{val.toFixed(2)}%
                            </span>
                          ) : (
                            <span className="text-muted-foreground/30 text-[9px]">—</span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  {/* Day avg */}
                  {(() => {
                    const dayReturns = HOURS_PARIS_ORDER.map((h) => {
                      const utcDay = utcDayForParisRow(day, h);
                      return lookup.get(`${h}-${utcDay}`)?.avgReturn ?? 0;
                    });
                    const avg = dayReturns.reduce((s, v) => s + v, 0) / dayReturns.length;
                    return (
                      <td className="px-0.5 py-0.5">
                        <div
                          className="rounded flex items-center justify-center h-8"
                          style={{ backgroundColor: colorForReturnRanked(avg, sortedAbs) }}
                        >
                          <span className="text-primary text-[9px] font-bold">
                            {avg >= 0 ? "+" : ""}{avg.toFixed(2)}%
                          </span>
                        </div>
                      </td>
                    );
                  })()}
                </tr>
              ))}
              {/* Avg row */}
              <tr className="border-t-2 border-border">
                <td className="py-0.5 px-1 font-bold text-primary text-[10px]">Avg</td>
                {HOURS_PARIS_ORDER.map((h) => {
                  const cell = lookup.get(`${h}-Avg`);
                  const val = cell?.avgReturn ?? 0;
                  return (
                    <td key={h} className="px-0.5 py-0.5">
                      <div
                        className="rounded flex items-center justify-center h-8"
                        style={{ backgroundColor: colorForReturnRanked(val, sortedAbs) }}
                      >
                        <span className="text-primary text-[9px] font-bold">
                          {val >= 0 ? "+" : ""}{val.toFixed(2)}%
                        </span>
                      </div>
                    </td>
                  );
                })}
                {/* Overall avg */}
                {(() => {
                  const allAvg = HOURS_PARIS_ORDER.map((h) => lookup.get(`${h}-Avg`)?.avgReturn ?? 0);
                  const avg = allAvg.reduce((s, v) => s + v, 0) / allAvg.length;
                  return (
                    <td className="px-0.5 py-0.5">
                      <div
                        className="rounded flex items-center justify-center h-8"
                        style={{ backgroundColor: colorForReturnRanked(avg, sortedAbs) }}
                      >
                        <span className="text-primary text-[9px] font-bold">
                          {avg >= 0 ? "+" : ""}{avg.toFixed(2)}%
                        </span>
                      </div>
                    </td>
                  );
                })()}
              </tr>
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function SessionBreakdownTable({ sessionBreakdown }: { sessionBreakdown: SessionBreakdownCell[] }) {
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const SESSIONS = ["Asia", "London", "NY", "Late"];
  const SESSION_COLORS: Record<string, string> = {
    Asia: "hsl(38, 92%, 52%)",
    London: "hsl(217, 91%, 62%)",
    NY: "hsl(346, 77%, 58%)",
    Late: "hsl(270, 70%, 60%)",
  };

  const lookup = new Map<string, SessionBreakdownCell>();
  for (const cell of sessionBreakdown) {
    lookup.set(`${cell.session}-${cell.day}`, cell);
  }

  const sortedAbsSession = sessionBreakdown.map((c) => Math.abs(c.avgReturn)).filter((v) => v > 0).sort((a, b) => a - b);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Session Performance Breakdown</CardTitle>
        <p className="text-xs text-muted-foreground mt-0.5">Average cumulated return per session by day of week</p>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2.5 px-3 font-semibold text-muted-foreground w-28">Session</th>
                {DAYS.map((d) => (
                  <th key={d} className="text-center py-2.5 px-1 font-semibold text-muted-foreground min-w-[76px]">{d}</th>
                ))}
                <th className="text-center py-2.5 px-1 font-semibold text-muted-foreground min-w-[76px]">Avg</th>
              </tr>
            </thead>
            <tbody>
              {SESSIONS.map((session) => (
                <tr key={session} className="border-b border-border/30">
                  <td className="py-2 px-3">
                    <span className="font-semibold" style={{ color: SESSION_COLORS[session] }}>{session}</span>
                  </td>
                  {DAYS.map((day) => {
                    const cell = lookup.get(`${session}-${day}`);
                    const val = cell?.avgReturn ?? 0;
                    const cnt = cell?.count ?? 0;
                    return (
                      <td key={day} className="py-2 px-1">
                        {cnt > 0 ? (
                          <div
                            className="rounded px-2 py-1.5 text-center font-semibold tabular-nums"
                            style={{ backgroundColor: colorForReturnRanked(val, sortedAbsSession), color: "white" }}
                            title={`${cnt} samples`}
                          >
                            {fmt(val)}
                          </div>
                        ) : (
                          <div className="text-center text-muted-foreground/30">—</div>
                        )}
                      </td>
                    );
                  })}
                  {/* Avg column */}
                  {(() => {
                    const avgCell = lookup.get(`${session}-Avg`);
                    const val = avgCell?.avgReturn ?? 0;
                    const cnt = avgCell?.count ?? 0;
                    return (
                      <td className="py-2 px-1">
                        {cnt > 0 ? (
                          <div
                            className="rounded px-2 py-1.5 text-center font-bold tabular-nums"
                            style={{ backgroundColor: colorForReturnRanked(val, sortedAbsSession), color: "white" }}
                            title={`${cnt} total samples`}
                          >
                            {fmt(val)}
                          </div>
                        ) : (
                          <div className="text-center text-muted-foreground/30">—</div>
                        )}
                      </td>
                    );
                  })()}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function formatVolume(v: number): string {
  if (v >= 100_000) return `${(v / 1_000).toFixed(0)}K`;
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(2)}K`;
  if (v >= 100) return v.toFixed(0);
  if (v >= 1) return v.toFixed(1);
  return v.toFixed(2);
}

function volumeColor(val: number, max: number): string {
  if (val === 0 || max === 0) return "hsl(var(--muted))";
  const intensity = Math.min(1, val / max);
  // Low volume = dark/muted, high volume = orange/warm
  if (intensity < 0.3) {
    const l = 20 + intensity * 30;
    return `hsl(220, 15%, ${l}%)`;
  }
  if (intensity < 0.6) {
    const t = (intensity - 0.3) / 0.3;
    const h = 220 - t * 190; // 220 → 30
    const s = 15 + t * 60;
    const l = 29 + t * 15;
    return `hsl(${h}, ${s}%, ${l}%)`;
  }
  // High: orange to red-orange
  const t = (intensity - 0.6) / 0.4;
  const h = 30 - t * 15; // 30 → 15
  const s = 75 + t * 20;
  const l = 44 + t * 8;
  return `hsl(${h}, ${s}%, ${l}%)`;
}

const SESSION_CONFIG: Record<string, { color: string; label: string }> = {
  Asia: { color: "hsl(280, 60%, 65%)", label: "ASIA" },
  London: { color: "hsl(200, 80%, 60%)", label: "LONDON" },
  NY: { color: "hsl(25, 90%, 55%)", label: "NY" },
  Late: { color: "hsl(220, 15%, 55%)", label: "CLOSE" },
};

function VolumeHeatmapView({
  volumeHeatmap,
  sessionVolumeSummary,
  totalDays,
}: {
  volumeHeatmap: VolumeHeatmapCell[];
  sessionVolumeSummary: SessionVolumeSummary[];
  totalDays: number;
}) {
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  // Order by Paris time: UTC 22,23,0,1,...,21 → Paris 00,01,02,...,23
  const HOURS_PARIS_ORDER = [22, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

  const SESSION_HOURS: { session: string; hours: number[]; label: string }[] = [
    { session: "Late", hours: [22, 23], label: "Close 00–01" },
    { session: "Asia", hours: [0, 1, 2, 3, 4, 5, 6], label: "Asia 02–08" },
    { session: "London", hours: [7, 8, 9, 10, 11], label: "London 09–13" },
    { session: "NY", hours: [12, 13, 14, 15, 16, 17, 18, 19], label: "NY 14–21" },
    { session: "Late", hours: [20, 21], label: "Close 22–23" },
  ];

  // Lookup maps
  const lookup = new Map<string, VolumeHeatmapCell>();
  for (const cell of volumeHeatmap) lookup.set(`${cell.hour}-${cell.day}`, cell);

  // Max volume for color scale (exclude averages)
  const dayCells = volumeHeatmap.filter((c) => c.hour >= 0 && c.day !== "Avg");
  const maxVol = dayCells.length > 0 ? Math.max(...dayCells.map((c) => c.avgVolume)) : 1;

  return (
    <div className="space-y-6">
      {/* Session summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {sessionVolumeSummary.map((s) => {
          const cfg = SESSION_CONFIG[s.session];
          return (
            <Card key={s.session}>
              <CardContent className="pt-5 pb-4">
                <p className="text-xs font-bold tracking-wider uppercase mb-2" style={{ color: cfg.color }}>
                  {cfg.label}
                </p>
                <p className="text-2xl font-bold tabular-nums">{formatVolume(s.avgPerHour)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">BTC avg/hr</p>

                <div className="mt-3 space-y-1 text-xs">
                  <p>
                    <span style={{ color: cfg.color }} className="font-semibold">
                      Peak: {fmtParisHour(s.peakHour)}
                    </span>
                  </p>
                  <p className="tabular-nums">{formatVolume(s.peakVolume)} BTC</p>
                </div>

                {/* % of daily avg bar */}
                <div className="mt-3">
                  <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, s.pctOfDailyAvg)}%`,
                        backgroundColor: cfg.color,
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">{s.pctOfDailyAvg}% of daily avg</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Heatmap grid */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Average Volume per Hour (Paris UTC+2)</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            Darker = lower · Orange = higher · Volume in BTC · n={totalDays} days
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="text-[10px] border-collapse w-full">
              <thead>
                <tr>
                  <th className="py-1 px-1 text-left text-muted-foreground font-normal w-10" />
                  {SESSION_HOURS.map((sg) => (
                    sg.hours.map((h, hi) => {
                      const cfg = SESSION_CONFIG[sg.session];
                      return (
                        <th
                          key={h}
                          className={cn(
                            "py-1.5 px-0.5 text-center font-semibold min-w-[46px]",
                            hi === 0 && "border-l-2"
                          )}
                          style={{
                            color: cfg.color,
                            borderLeftColor: hi === 0 ? cfg.color : undefined,
                          }}
                        >
                          {String(toParisHour(h)).padStart(2, "0")}
                        </th>
                      );
                    })
                  ))}
                  <th className="py-1.5 px-1 text-center font-semibold text-primary min-w-[52px]">Avg</th>
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day) => (
                  <tr key={day} className="border-b border-border/20">
                    <td className="py-0.5 px-1 font-semibold text-muted-foreground">{day}</td>
                    {HOURS_PARIS_ORDER.map((h) => {
                      const utcDay = utcDayForParisRow(day, h);
                      const cell = lookup.get(`${h}-${utcDay}`);
                      const val = cell?.avgVolume ?? 0;
                      return (
                        <td key={h} className="px-0.5 py-0.5">
                          <div
                            className="rounded flex items-center justify-center h-8 cursor-default"
                            style={{ backgroundColor: val > 0 ? volumeColor(val, maxVol) : "transparent" }}
                            title={`${fmtParisHour(h)} ${day}: ${formatVolume(val)} BTC avg`}
                          >
                            <span className="text-white font-medium text-[9px]">
                              {val > 0 ? formatVolume(val) : "—"}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                    {/* Day avg */}
                    {(() => {
                      const cell = lookup.get(`${-1}-${day}`);
                      const val = cell?.avgVolume ?? 0;
                      return (
                        <td className="px-0.5 py-0.5">
                          <div
                            className="rounded flex items-center justify-center h-8 font-bold"
                            style={{ backgroundColor: val > 0 ? volumeColor(val, maxVol) : "transparent" }}
                          >
                            <span className="text-primary text-[10px] font-bold">{formatVolume(val)}</span>
                          </div>
                        </td>
                      );
                    })()}
                  </tr>
                ))}
                {/* Avg row */}
                <tr className="border-t-2 border-border">
                  <td className="py-0.5 px-1 font-bold text-primary text-[10px]">Avg</td>
                  {HOURS_PARIS_ORDER.map((h) => {
                    const cell = lookup.get(`${h}-Avg`);
                    const val = cell?.avgVolume ?? 0;
                    return (
                      <td key={h} className="px-0.5 py-0.5">
                        <div
                          className="rounded flex items-center justify-center h-8"
                          style={{ backgroundColor: val > 0 ? volumeColor(val, maxVol) : "transparent" }}
                        >
                          <span className="text-primary text-[9px] font-bold">{formatVolume(val)}</span>
                        </div>
                      </td>
                    );
                  })}
                  {/* Overall avg */}
                  {(() => {
                    const cell = lookup.get(`${-1}-Avg`);
                    const val = cell?.avgVolume ?? 0;
                    return (
                      <td className="px-0.5 py-0.5">
                        <div
                          className="rounded flex items-center justify-center h-8 font-bold"
                          style={{ backgroundColor: val > 0 ? volumeColor(val, maxVol) : "transparent" }}
                        >
                          <span className="text-primary text-[10px] font-bold">{formatVolume(val)}</span>
                        </div>
                      </td>
                    );
                  })()}
                </tr>
              </tbody>
            </table>
          </div>

        </CardContent>
      </Card>
    </div>
  );
}

function BarTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload as WeekdayRow | MonthlyRow;
  return (
    <div className="bg-popover border border-border rounded-lg p-3 text-xs space-y-1 shadow-lg">
      <p className="font-semibold">{label}</p>
      <p>Avg Return: <span className={d.avgReturn >= 0 ? "text-green-500" : "text-red-500"}>{d.avgReturn >= 0 ? "+" : ""}{d.avgReturn.toFixed(3)}%</span></p>
      <p>Win Rate: {d.winRate.toFixed(1)}%</p>
      <p>Samples: {d.count}</p>
      <p>Std Dev: {d.stdDev.toFixed(3)}%</p>
    </div>
  );
}

// ── Volume Tracker ────────────────────────────────────────────────────────────

interface LiveVolumeData {
  currentHour: { utc: number; paris: number; volumeBtc: number; elapsedMinutes: number; projectedBtc: number; avgBtc: number; ratio: number };
  currentSession: { name: string; parisLabel: string; elapsedHours: number; totalHours: number; volumeBtcSoFar: number; projectedSessionBtc: number; avgSessionBtc: number; ratio: number };
  currentDay: { label: string; elapsedHours: number; volumeBtcSoFar: number; projectedDayBtc: number; avgDayBtc: number; ratio: number };
  recentHours: { parisHour: number; volumeBtc: number; avgBtc: number; ratio: number; isCurrentHour: boolean }[];
  perExchange: { exchange: string; volumeBtc: number; projectedBtc: number; avgBtc: number; ratio: number }[];
  perExchangeSession: { exchange: string; volumeBtc: number; avgBtc: number; ratio: number }[];
  perExchangeDay: { exchange: string; volumeBtc: number; avgBtc: number; ratio: number }[];
  exchanges: string[];
  lastUpdated: number;
  cacheDays: number;
  btcPrice: number;
}

function fmtK(v: number): string {
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return v.toFixed(0);
}

function fmtUsdM(btc: number, price: number): string {
  if (!price) return "";
  const usd = btc * price;
  if (usd >= 1_000_000_000) return `${(usd / 1_000_000_000).toFixed(1)}B`;
  return `${Math.round(usd / 1_000_000)}M`;
}

function ratioColor(ratio: number): string {
  if (ratio === 0) return "hsl(220,10%,40%)";
  if (ratio < 0.7) return "hsl(220,60%,55%)";
  if (ratio < 0.9) return "hsl(220,50%,65%)";
  if (ratio < 1.1) return "hsl(45,80%,55%)";
  if (ratio < 1.5) return "hsl(142,60%,45%)";
  if (ratio < 2.0) return "hsl(142,75%,40%)";
  return "hsl(142,90%,35%)";
}

function ratioBg(ratio: number): string {
  if (ratio === 0) return "hsl(220,10%,15%)";
  if (ratio < 0.7) return "hsl(220,40%,18%)";
  if (ratio < 0.9) return "hsl(220,30%,20%)";
  if (ratio < 1.1) return "hsl(45,40%,16%)";
  if (ratio < 1.5) return "hsl(142,30%,16%)";
  if (ratio < 2.0) return "hsl(142,40%,14%)";
  return "hsl(142,50%,12%)";
}

function ratioLabel(ratio: number): string {
  if (ratio === 0) return "No data";
  if (ratio < 0.7) return "Very low";
  if (ratio < 0.9) return "Below avg";
  if (ratio < 1.1) return "Normal";
  if (ratio < 1.5) return "Above avg";
  if (ratio < 2.0) return "High";
  return "Very high";
}

// currentRatio = volumeBtc/avgBtc (actual so far), projectedRatio = projected/avg
function RatioBar({ currentRatio, projectedRatio }: { currentRatio: number; projectedRatio: number }) {
  const currentPct = Math.min(currentRatio * 50, 100);
  const projectedPct = Math.min(projectedRatio * 50, 100);
  return (
    <div className="relative w-full h-2.5 bg-muted rounded-full overflow-hidden">
      {/* Projected fill (faded ghost) */}
      <div
        className="absolute left-0 top-0 h-full rounded-full transition-all duration-500 opacity-25"
        style={{ width: `${projectedPct}%`, backgroundColor: ratioColor(projectedRatio) }}
      />
      {/* Current fill (solid) */}
      <div
        className="absolute left-0 top-0 h-full rounded-full transition-all duration-500"
        style={{ width: `${currentPct}%`, backgroundColor: ratioColor(projectedRatio) }}
      />
      {/* 1x avg marker */}
      <div className="absolute top-0 h-full w-px bg-white/40" style={{ left: "50%" }} />
    </div>
  );
}

function StatCard({
  title,
  subtitle,
  volumeBtc,
  projectedBtc,
  avgBtc,
  ratio,
  detail,
}: {
  title: string;
  subtitle: string;
  volumeBtc: number;
  projectedBtc: number;
  avgBtc: number;
  ratio: number;
  detail?: string;
}) {
  return (
    <div className="rounded-xl border border-border p-4 flex flex-col gap-3" style={{ backgroundColor: ratioBg(ratio) }}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-bold tabular-nums" style={{ color: ratioColor(ratio) }}>
            {ratio > 0 ? `${ratio.toFixed(2)}x` : "—"}
          </span>
          <p className="text-[10px] text-muted-foreground">{ratioLabel(ratio)}</p>
        </div>
      </div>
      <RatioBar currentRatio={avgBtc > 0 ? volumeBtc / avgBtc : 0} projectedRatio={ratio} />
      <div className="flex justify-between text-[9px] text-muted-foreground/50">
        <span>0</span>
        <span>1x avg</span>
        <span>2x avg</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-[10px] text-muted-foreground">Current</p>
          <p className="text-sm font-semibold tabular-nums">{fmtK(volumeBtc)} BTC</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground">Projected</p>
          <p className="text-sm font-semibold tabular-nums" style={{ color: ratioColor(ratio) }}>{fmtK(projectedBtc)} BTC</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground">Avg</p>
          <p className="text-sm font-semibold tabular-nums text-muted-foreground">{fmtK(avgBtc)} BTC</p>
        </div>
      </div>
      {detail && <p className="text-[10px] text-muted-foreground text-center">{detail}</p>}
    </div>
  );
}

function VolumeTrackerView({ exchanges, range }: { exchanges: Record<string, boolean>; range: string }) {
  const [data, setData] = useState<LiveVolumeData | null>(null);
  const [loading, setLoading] = useState(false);

  const activeExchanges = Object.entries(exchanges)
    .filter(([, on]) => on)
    .map(([k]) => k)
    .join(",");

  const fetchLive = useCallback(async () => {
    if (!activeExchanges) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/statistics/volume-live?exchanges=${activeExchanges}&range=${range}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json);
    } catch (e) {
      console.error("Volume tracker error:", e);
    } finally {
      setLoading(false);
    }
  }, [activeExchanges, range]);

  useEffect(() => {
    fetchLive();
    const interval = setInterval(fetchLive, 30_000);
    return () => clearInterval(interval);
  }, [fetchLive]);

  const lastUpdatedStr = data
    ? new Date(data.lastUpdated).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">
            {data
              ? `${data.exchanges.join(", ")} · ${String(data.currentHour.paris).padStart(2,"0")}:00 Paris · ${data.cacheDays}d history · Refreshes every 30s`
              : "Loading live data… (first load fetches historical data, may take a moment)"
            }
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdatedStr && (
            <span className="text-xs text-muted-foreground">Updated {lastUpdatedStr}</span>
          )}
          <div className={cn("w-2 h-2 rounded-full", loading ? "bg-yellow-400 animate-pulse" : "bg-green-500")} />
          <button
            type="button"
            onClick={fetchLive}
            className="text-xs text-muted-foreground hover:text-foreground border border-border rounded px-2 py-1 transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {!data ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-muted-foreground">Fetching live volume data…</p>
            <p className="text-xs text-muted-foreground">Make sure the Volume Heatmap has loaded first to build historical averages</p>
          </div>
        </div>
      ) : (
        <>
          {/* 3 main stat cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              title={`Hour ${String(data.currentHour.paris).padStart(2,"0")}:00`}
              subtitle={`${data.currentHour.elapsedMinutes} min elapsed · ${String(data.currentHour.paris + 1).padStart(2,"0")}:00 in ${60 - data.currentHour.elapsedMinutes}min`}
              volumeBtc={data.currentHour.volumeBtc}
              projectedBtc={data.currentHour.projectedBtc}
              avgBtc={data.currentHour.avgBtc}
              ratio={data.currentHour.ratio}
            />
            <StatCard
              title={`Session ${data.currentSession.name}`}
              subtitle={`Paris ${data.currentSession.parisLabel} · ${data.currentSession.elapsedHours}/${data.currentSession.totalHours}h elapsed`}
              volumeBtc={data.currentSession.volumeBtcSoFar}
              projectedBtc={data.currentSession.projectedSessionBtc}
              avgBtc={data.currentSession.avgSessionBtc}
              ratio={data.currentSession.ratio}
            />
            <StatCard
              title={data.currentDay.label}
              subtitle={`${data.currentDay.elapsedHours}/24h elapsed`}
              volumeBtc={data.currentDay.volumeBtcSoFar}
              projectedBtc={data.currentDay.projectedDayBtc}
              avgBtc={data.currentDay.avgDayBtc}
              ratio={data.currentDay.ratio}
            />
          </div>

          {/* Last 12 hours bar chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Last 12 Hours — Volume vs Avg (BTC)</CardTitle>
              <p className="text-xs text-muted-foreground">Current hour projected · Dashed line = historical average · Paris UTC+2</p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.recentHours} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis
                    dataKey="parisHour"
                    tickFormatter={(h) => `${String(h).padStart(2,"0")}h`}
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => fmtK(v)}
                    tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as LiveVolumeData["recentHours"][0];
                      return (
                        <div className="rounded-lg border border-border bg-card p-2 text-xs shadow-lg space-y-1">
                          <p className="font-semibold">{String(d.parisHour).padStart(2,"0")}:00 Paris{d.isCurrentHour ? " (now)" : ""}</p>
                          <p>Volume: <span className="font-semibold">{fmtK(d.volumeBtc)} BTC</span></p>
                          <p>Avg: <span className="text-muted-foreground">{fmtK(d.avgBtc)} BTC</span></p>
                          <p>Ratio: <span style={{ color: ratioColor(d.ratio) }}>{d.ratio.toFixed(2)}x — {ratioLabel(d.ratio)}</span></p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="volumeBtc" radius={[3,3,0,0]}>
                    {data.recentHours.map((h, i) => (
                      <Cell
                        key={i}
                        fill={ratioColor(h.ratio)}
                        opacity={h.isCurrentHour ? 0.7 : 1}
                        strokeDasharray={h.isCurrentHour ? "4 2" : undefined}
                        stroke={h.isCurrentHour ? "white" : undefined}
                        strokeWidth={h.isCurrentHour ? 1 : 0}
                      />
                    ))}
                  </Bar>
                  {/* Avg line */}
                  {data.recentHours.map((h, i) => (
                    <ReferenceLine
                      key={i}
                      x={h.parisHour}
                      stroke="hsl(var(--muted-foreground))"
                      strokeWidth={0}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>

              {/* Avg dots overlay — simulated with a mini table below */}
              <div className="mt-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${data.recentHours.length}, 1fr)` }}>
                {data.recentHours.map((h, i) => (
                  <div key={i} className="flex flex-col items-center gap-0.5">
                    <div
                      className="w-1 h-1 rounded-full"
                      style={{ backgroundColor: "hsl(var(--muted-foreground))" }}
                      title={`Avg: ${fmtK(h.avgBtc)} BTC`}
                    />
                    <span className="text-[8px] text-muted-foreground tabular-nums">{h.ratio > 0 ? `${h.ratio.toFixed(1)}x` : "—"}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Exchange breakdown helper */}
          {(() => {
            const ExchangeBreakdown = ({ title, subtitle, rows }: {
              title: string;
              subtitle: string;
              rows: { exchange: string; volumeBtc: number; avgBtc: number; ratio: number }[];
            }) => rows.length === 0 ? null : (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{title}</CardTitle>
                  <p className="text-xs text-muted-foreground">{subtitle}</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {rows.map((ex) => (
                      <div key={ex.exchange} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold">{ex.exchange}</span>
                          <div className="flex items-center gap-6 tabular-nums">
                            <div className="text-right">
                              <span className="text-sm font-bold text-foreground">{fmtK(ex.volumeBtc)} BTC</span>
                              {data.btcPrice > 0 && <span className="text-xs text-muted-foreground ml-1.5">({fmtUsdM(ex.volumeBtc, data.btcPrice)})</span>}
                              <span className="text-xs text-muted-foreground ml-1.5">now</span>
                            </div>
                            <div className="text-right">
                              <span className="text-sm text-muted-foreground">{fmtK(ex.avgBtc)} BTC</span>
                              {data.btcPrice > 0 && <span className="text-xs text-muted-foreground ml-1.5">({fmtUsdM(ex.avgBtc, data.btcPrice)})</span>}
                              <span className="text-xs text-muted-foreground ml-1.5">avg</span>
                            </div>
                            <span className="text-base font-bold w-14 text-right" style={{ color: ratioColor(ex.ratio) }}>
                              {ex.ratio > 0 ? `${ex.ratio.toFixed(2)}x` : "—"}
                            </span>
                          </div>
                        </div>
                        <div className="relative w-full h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="absolute left-0 top-0 h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.min((ex.avgBtc > 0 ? ex.volumeBtc / ex.avgBtc : 0) * 50, 100)}%`,
                              backgroundColor: ratioColor(ex.ratio),
                            }}
                          />
                          <div className="absolute top-0 h-full w-px bg-white/40" style={{ left: "50%" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
            return (
              <>
                <ExchangeBreakdown
                  title="Current Hour — Breakdown by Exchange"
                  subtitle="Volume so far vs historical average for this hour"
                  rows={data.perExchange}
                />
                <ExchangeBreakdown
                  title={`Session ${data.currentSession.name} — Breakdown by Exchange`}
                  subtitle={`Paris ${data.currentSession.parisLabel} · Volume accumulated vs historical session average`}
                  rows={data.perExchangeSession}
                />
                <ExchangeBreakdown
                  title={`${data.currentDay.label} — Breakdown by Exchange`}
                  subtitle={`Day so far vs historical average for ${data.currentDay.label}`}
                  rows={data.perExchangeDay}
                />
              </>
            );
          })()}

          {data.cacheDays < 7 && (
            <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3 text-xs text-yellow-400">
              Only {data.cacheDays} day(s) of history cached. Averages will improve as more data accumulates. Change the range to trigger a full fetch.
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function MarketStatisticsDashboard() {
  const [asset, setAsset] = useState("BTC");
  const [range, setRange] = useState("1y");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [tab, setTab] = useState(0);
  const [data, setData] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Seasonality: which series are visible (1Y/7Y/10Y hidden by default)
  const [seasonVisible, setSeasonVisible] = useState<Record<string, boolean>>({
    "1Y": false, "3Y": true, "5Y": true, "7Y": false, "10Y": false, "All": true,
  });
  const [heatmapView, setHeatmapView] = useState<"day" | "month" | "quarterly" | "hourly" | "session">("day");
  const [hourlyRange, setHourlyRange] = useState("2y");
  const [hourlyData, setHourlyData] = useState<HourlyData | null>(null);
  const [hourlyLoading, setHourlyLoading] = useState(false);
  const [volumeRange, setVolumeRange] = useState("2y");
  const [trackerRange, setTrackerRange] = useState("1y");
  const [volumeExchanges, setVolumeExchanges] = useState<Record<string, boolean>>({
    "binance-futures": true, "binance-spot": true, "bybit": true, "coinbase": true, "hyperliquid": true,
  });
  const [volumeData, setVolumeData] = useState<VolumeData | null>(null);
  const [volumeLoading, setVolumeLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/statistics/market-history?asset=${asset}&range=${range}`;
      if (range === "custom" && fromDate && toDate) {
        url += `&from=${fromDate}&to=${toDate}`;
      }
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load market data.");
    } finally {
      setLoading(false);
    }
  }, [asset, range, fromDate, toDate]);

  useEffect(() => {
    if (range !== "custom" || (fromDate && toDate)) {
      fetchData();
    }
  }, [fetchData, range, fromDate, toDate]);

  // Lazy-fetch hourly data when hourly/session view is selected
  useEffect(() => {
    if ((heatmapView === "hourly" || heatmapView === "session") && !hourlyData && !hourlyLoading) {
      setHourlyLoading(true);
      fetch(`/api/statistics/market-history?asset=${asset}&range=${hourlyRange}&mode=hourly`)
        .then((res) => res.json())
        .then((json) => {
          if (json.error) throw new Error(json.error);
          setHourlyData(json);
        })
        .catch((e) => console.error("Failed to load hourly data:", e))
        .finally(() => setHourlyLoading(false));
    }
  }, [heatmapView, hourlyData, hourlyLoading, asset, hourlyRange]);

  // Reset hourly data when asset/hourlyRange changes
  useEffect(() => {
    setHourlyData(null);
  }, [asset, hourlyRange]);

  // Build exchanges param string from toggle state
  const activeExchanges = Object.entries(volumeExchanges)
    .filter(([, on]) => on)
    .map(([key]) => key)
    .join(",");

  // Fetch volume data separately with its own range + exchanges
  useEffect(() => {
    if (tab === 4 && !volumeData && !volumeLoading && activeExchanges) {
      setVolumeLoading(true);
      fetch(`/api/statistics/market-history?asset=${asset}&range=${volumeRange}&mode=volume&exchanges=${activeExchanges}`)
        .then((res) => res.json())
        .then((json) => {
          if (json.error) throw new Error(json.error);
          setVolumeData(json);
        })
        .catch((e) => console.error("Failed to load volume data:", e))
        .finally(() => setVolumeLoading(false));
    }
  }, [tab, volumeData, volumeLoading, asset, volumeRange, activeExchanges]);

  // Reset volume data when asset, range, or exchanges change
  useEffect(() => {
    setVolumeData(null);
  }, [asset, volumeRange, activeExchanges]);

  // Sort weekday data in Mon-Sun order
  const weekdayData = data?.weekdayData
    ? DAYS_ORDER.map((d) => data.weekdayData.find((r) => r.day === d)!).filter(Boolean)
    : [];

  // Monthly data is already in order
  const monthlyData = data?.monthlyData ?? [];

  // Heatmap: row = day (Mon-Sun), col = month (Jan-Dec)
  const heatmapData = data?.heatmap ?? [];
  const heatmapMax = Math.max(...heatmapData.map((c) => Math.abs(c.avgReturn)), 0.01);
  const sortedAbsHeatmap = heatmapData.map((c) => Math.abs(c.avgReturn)).filter((v) => v > 0).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <Label className="text-xs">Asset</Label>
          <Select value={asset} onValueChange={setAsset}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ASSETS.map((a) => (
                <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Time Range</Label>
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="w-36 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((r) => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {range === "custom" && (
          <>
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 w-36"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 w-36"
              />
            </div>
          </>
        )}

        {data && (
          <p className="text-xs text-muted-foreground pb-1">
            {data.totalDays} trading days
          </p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {TABS.map((t, i) => (
          <button
            key={t}
            onClick={() => setTab(i)}
            className={cn(
              "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              tab === i
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
          Loading market data...
        </div>
      )}

      {error && (
        <div className="flex items-center justify-center h-64 text-destructive text-sm">
          {error}
        </div>
      )}

      {!loading && !error && data && (
        <>
          {/* Weekday Analysis */}
          {tab === 0 && (
            <div className="space-y-6">
              {/* Bar chart */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Average Daily Return by Day of Week</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={weekdayData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                      <YAxis
                        tickFormatter={(v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`}
                        tick={{ fontSize: 11 }}
                        width={60}
                      />
                      <Tooltip content={<BarTooltip />} />
                      <ReferenceLine y={0} stroke="hsl(var(--border))" />
                      <Bar dataKey="avgReturn" radius={[4, 4, 0, 0]}>
                        {weekdayData.map((entry, i) => (
                          <Cell
                            key={i}
                            fill={entry.avgReturn >= 0 ? "hsl(142, 71%, 45%)" : "hsl(0, 72%, 50%)"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Table */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Weekday Performance Table</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground text-xs">
                          <th className="text-left py-2 pr-4">Day</th>
                          <th className="text-right py-2 pr-4">Avg Return</th>
                          <th className="text-right py-2 pr-4">Win Rate</th>
                          <th className="text-right py-2 pr-4">Samples</th>
                          <th className="text-right py-2">Std Dev</th>
                        </tr>
                      </thead>
                      <tbody>
                        {weekdayData.map((row) => (
                          <tr key={row.day} className="border-b border-border/50 hover:bg-muted/30">
                            <td className="py-2 pr-4 font-medium">{row.day}</td>
                            <td className={cn("text-right py-2 pr-4 font-mono tabular-nums", row.avgReturn >= 0 ? "text-green-500" : "text-red-500")}>
                              {row.avgReturn >= 0 ? "+" : ""}{row.avgReturn.toFixed(3)}%
                            </td>
                            <td className="text-right py-2 pr-4 tabular-nums">{row.winRate.toFixed(1)}%</td>
                            <td className="text-right py-2 pr-4 tabular-nums text-muted-foreground">{row.count}</td>
                            <td className="text-right py-2 tabular-nums text-muted-foreground">{row.stdDev.toFixed(3)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Monthly Analysis */}
          {tab === 1 && (
            <div className="space-y-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Average Monthly Return by Calendar Month</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis
                        tickFormatter={(v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`}
                        tick={{ fontSize: 11 }}
                        width={60}
                      />
                      <Tooltip content={<BarTooltip />} />
                      <ReferenceLine y={0} stroke="hsl(var(--border))" />
                      <Bar dataKey="avgReturn" radius={[4, 4, 0, 0]}>
                        {monthlyData.map((entry, i) => (
                          <Cell
                            key={i}
                            fill={entry.avgReturn >= 0 ? "hsl(142, 71%, 45%)" : "hsl(0, 72%, 50%)"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* CoinGlass-style Year × Month grid — only for 3y+ */}
              {["3y", "5y", "10y", "all", "custom"].includes(range) && (
                <YearlyGridTable yearlyGrid={data.yearlyGrid} monthlyData={monthlyData} />
              )}
            </div>
          )}

          {/* Seasonality */}
          {tab === 2 && (
            <div className="space-y-4">
              {(() => {
                const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                const SERIES_CONFIG: Record<string, { color: string; width: number }> = {
                  "1Y":  { color: "hsl(270, 70%, 60%)", width: 1.5 },
                  "3Y":  { color: "hsl(346, 77%, 58%)", width: 2   },
                  "5Y":  { color: "hsl(38, 92%, 52%)",  width: 2   },
                  "7Y":  { color: "hsl(186, 80%, 52%)", width: 1.5 },
                  "10Y": { color: "hsl(217, 91%, 62%)", width: 1.5 },
                  "All": { color: "hsl(142, 71%, 48%)", width: 2   },
                };

                const series = data.seasonality ?? [];

                // Build chart data: [{month: "Jan", "3Y": 5.2, "5Y": 4.1, ...}, ...]
                const chartData = MONTH_LABELS.map((month, i) => {
                  const row: Record<string, any> = { month };
                  for (const s of series) {
                    row[s.label] = s.monthlyData[i]?.avgReturn ?? null;
                  }
                  return row;
                });

                const activeSeries = series.filter((s) => seasonVisible[s.label]);

                return (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">BTC Monthly Seasonality — Avg Return by Month</CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Average monthly return per calendar month, by time window — independent of range selector
                      </p>
                    </CardHeader>
                    <CardContent>
                      {/* Toggle pills */}
                      <div className="flex flex-wrap gap-2 mb-5">
                        {series.map((s) => {
                          const cfg = SERIES_CONFIG[s.label];
                          const isOn = !!seasonVisible[s.label];
                          return (
                            <button
                              key={s.label}
                              type="button"
                              onClick={() => setSeasonVisible((prev) => ({ ...prev, [s.label]: !prev[s.label] }))}
                              className={cn(
                                "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all",
                                isOn ? "border-transparent text-white" : "border-border text-muted-foreground bg-transparent"
                              )}
                              style={isOn ? { backgroundColor: cfg?.color } : {}}
                            >
                              {s.label}
                              <span className={cn("text-[10px]", isOn ? "text-white/70" : "text-muted-foreground/60")}>
                                ({s.yearCount} yrs)
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <ResponsiveContainer width="100%" height={340}>
                        <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                          <YAxis
                            tickFormatter={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}%`}
                            tick={{ fontSize: 11 }}
                            width={56}
                          />
                          <Tooltip
                            content={({ active, payload, label }) => {
                              if (!active || !payload?.length) return null;
                              return (
                                <div className="bg-popover border border-border rounded-lg p-3 text-xs space-y-1.5 shadow-lg">
                                  <p className="font-semibold">{label}</p>
                                  {payload
                                    .filter((p: any) => p.value != null)
                                    .sort((a: any, b: any) => b.value - a.value)
                                    .map((p: any) => (
                                      <p key={p.dataKey} className="flex items-center gap-2">
                                        <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                                        <span className="w-8 font-medium">{p.dataKey}</span>
                                        <span className={Number(p.value) >= 0 ? "text-green-500" : "text-red-500"}>
                                          {Number(p.value) >= 0 ? "+" : ""}{Number(p.value).toFixed(2)}%
                                        </span>
                                      </p>
                                    ))}
                                </div>
                              );
                            }}
                          />
                          <ReferenceLine y={0} stroke="hsl(var(--border))" strokeWidth={1.5} />
                          {activeSeries.map((s) => {
                            const cfg = SERIES_CONFIG[s.label] ?? { color: "#888", width: 2 };
                            return (
                              <Line
                                key={s.label}
                                type="monotone"
                                dataKey={s.label}
                                stroke={cfg.color}
                                strokeWidth={cfg.width}
                                dot={{ r: 3, fill: cfg.color, strokeWidth: 0 }}
                                activeDot={{ r: 5 }}
                                isAnimationActive={false}
                              />
                            );
                          })}
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                );
              })()}
            </div>
          )}

          {/* Heatmap */}
          {tab === 3 && (
            <div className="space-y-4">
              {/* View toggle */}
              <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
                {([
                  { key: "day", label: "Day" },
                  { key: "month", label: "Month" },
                  { key: "quarterly", label: "Quarterly" },
                  { key: "hourly", label: "Hourly" },
                  { key: "session", label: "Session" },
                ] as const).map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setHeatmapView(v.key)}
                    className={cn(
                      "px-4 py-1.5 text-xs font-medium rounded-md transition-colors",
                      heatmapView === v.key
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              {/* Year × Month view */}
              {heatmapView === "month" && (
                <YearlyGridTable yearlyGrid={data.yearlyGrid} monthlyData={monthlyData} />
              )}

              {/* Quarterly view */}
              {heatmapView === "quarterly" && data.quarterlyGrid && (
                <QuarterlyGridTable quarterlyGrid={data.quarterlyGrid} />
              )}

              {/* Hourly / Session range filter */}
              {(heatmapView === "hourly" || heatmapView === "session") && (
                <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
                  {([
                    { key: "5y", label: "5Y" },
                    { key: "2y", label: "2Y" },
                    { key: "1y", label: "1Y" },
                    { key: "180d", label: "180D" },
                    { key: "90d", label: "90D" },
                    { key: "30d", label: "30D" },
                  ] as const).map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setHourlyRange(v.key)}
                      className={cn(
                        "px-4 py-1.5 text-xs font-medium rounded-md transition-colors",
                        hourlyRange === v.key
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Hourly heatmap */}
              {heatmapView === "hourly" && (
                hourlyLoading ? (
                  <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Loading hourly data...</div>
                ) : hourlyData ? (
                  <HourlyHeatmapTable hourlyHeatmap={hourlyData.hourlyHeatmap} />
                ) : (
                  <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">No hourly data available</div>
                )
              )}

              {/* Session breakdown */}
              {heatmapView === "session" && (
                hourlyLoading ? (
                  <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Loading session data...</div>
                ) : hourlyData ? (
                  <SessionBreakdownTable sessionBreakdown={hourlyData.sessionBreakdown} />
                ) : (
                  <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">No session data available</div>
                )
              )}

              {/* Day × Month view */}
              {heatmapView === "day" && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Day Heatmap — Avg Daily Return (%)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="text-xs border-collapse">
                      <thead>
                        <tr>
                          <th className="pr-3 py-1 text-left text-muted-foreground font-normal w-12" />
                          {MONTHS_ORDER.map((m) => (
                            <th key={m} className="px-1 py-1 text-center text-muted-foreground font-normal w-14">{m}</th>
                          ))}
                          <th className="px-1 py-1 text-center text-muted-foreground font-semibold w-14">Avg</th>
                        </tr>
                      </thead>
                      <tbody>
                        {DAYS_ORDER.map((day) => {
                          const dayCells = MONTHS_ORDER.map((month) => heatmapData.find((c) => c.day === day && c.month === month));
                          const validVals = dayCells.filter((c) => c && c.count > 0).map((c) => c!.avgReturn);
                          const dayAvg = validVals.length > 0 ? validVals.reduce((s, v) => s + v, 0) / validVals.length : 0;
                          return (
                          <tr key={day}>
                            <td className="pr-3 py-0.5 font-medium text-muted-foreground">{day}</td>
                            {MONTHS_ORDER.map((month) => {
                              const cell = dayCells[MONTHS_ORDER.indexOf(month)];
                              const val = cell?.avgReturn ?? 0;
                              const cnt = cell?.count ?? 0;
                              return (
                                <td key={month} className="px-0.5 py-0.5">
                                  <div
                                    className="w-14 h-10 rounded flex flex-col items-center justify-center gap-0.5 cursor-default relative group"
                                    style={{ backgroundColor: colorForReturnRanked(val, sortedAbsHeatmap) }}
                                    title={`${day} × ${month}: ${val >= 0 ? "+" : ""}${val.toFixed(3)}% (${cnt} samples)`}
                                  >
                                    {cnt > 0 ? (
                                      <>
                                        <span className="text-white font-semibold text-[10px] leading-tight">
                                          {val >= 0 ? "+" : ""}{val.toFixed(2)}%
                                        </span>
                                        <span className="text-white/60 text-[9px] leading-tight">{cnt}d</span>
                                      </>
                                    ) : (
                                      <span className="text-muted-foreground text-[9px]">—</span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            <td className="px-0.5 py-0.5">
                              <div
                                className="w-14 h-10 rounded flex flex-col items-center justify-center gap-0.5 cursor-default"
                                style={{ backgroundColor: colorForReturnRanked(dayAvg, sortedAbsHeatmap) }}
                                title={`${day} avg: ${dayAvg >= 0 ? "+" : ""}${dayAvg.toFixed(3)}%`}
                              >
                                <span className="text-white font-bold text-[10px] leading-tight">
                                  {dayAvg >= 0 ? "+" : ""}{dayAvg.toFixed(2)}%
                                </span>
                              </div>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                </CardContent>
              </Card>
              )}
            </div>
          )}

          {/* Volume Heatmap */}
          {tab === 4 && (
            <div className="space-y-4">
              {/* Controls row */}
              <div className="flex flex-wrap items-center gap-4">
                {/* Volume range filter */}
                <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
                  {([
                    { key: "5y", label: "5Y" },
                    { key: "2y", label: "2Y" },
                    { key: "1y", label: "1Y" },
                    { key: "180d", label: "180D" },
                    { key: "90d", label: "90D" },
                    { key: "30d", label: "30D" },
                  ] as const).map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setVolumeRange(v.key)}
                      className={cn(
                        "px-4 py-1.5 text-xs font-medium rounded-md transition-colors",
                        volumeRange === v.key
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <div className="h-6 w-px bg-border" />

                {/* Exchange toggles */}
                <div className="flex flex-wrap gap-2">
                  {EXCHANGE_OPTIONS.map((ex) => {
                    const isOn = !!volumeExchanges[ex.key];
                    return (
                      <button
                        key={ex.key}
                        type="button"
                        onClick={() => setVolumeExchanges((prev) => ({ ...prev, [ex.key]: !prev[ex.key] }))}
                        className={cn(
                          "px-3 py-1 rounded-full text-xs font-medium border transition-all",
                          isOn
                            ? "border-transparent text-white"
                            : "border-border text-muted-foreground bg-transparent opacity-50"
                        )}
                        style={isOn ? { backgroundColor: ex.color } : {}}
                      >
                        {ex.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {volumeLoading ? (
                <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Loading volume data from multiple exchanges...</div>
              ) : !activeExchanges ? (
                <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Select at least one exchange</div>
              ) : volumeData?.volumeHeatmap ? (
                <VolumeHeatmapView
                  volumeHeatmap={volumeData.volumeHeatmap}
                  sessionVolumeSummary={volumeData.sessionVolumeSummary}
                  totalDays={volumeData.totalDays}
                />
              ) : (
                <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">No volume data available</div>
              )}
            </div>
          )}

          {/* Volume Tracker */}
          {tab === 5 && (
            <div className="space-y-4">
              {/* Controls row */}
              <div className="flex flex-wrap items-center gap-4">
                {/* Range filter */}
                <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
                  {(["5y","2y","1y","180d","90d","30d"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTrackerRange(v)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                        trackerRange === v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {v.toUpperCase()}
                    </button>
                  ))}
                </div>
                {/* Exchange toggles */}
                <div className="flex flex-wrap items-center gap-2">
                  {EXCHANGE_OPTIONS.map((ex) => (
                    <button
                      key={ex.key}
                      type="button"
                      onClick={() => setVolumeExchanges((prev) => ({ ...prev, [ex.key]: !prev[ex.key] }))}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-xs font-semibold border transition-all",
                        volumeExchanges[ex.key] ? "border-transparent text-black" : "border-border bg-transparent text-muted-foreground"
                      )}
                      style={volumeExchanges[ex.key] ? { backgroundColor: ex.color } : {}}
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>
              <VolumeTrackerView exchanges={volumeExchanges} range={trackerRange} />
            </div>
          )}

          {/* Insights Panel — tab-aware */}
          {tab === 0 && data.weekdayInsights.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Auto-Generated Insights</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {data.weekdayInsights.map((insight, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="mt-0.5 h-2 w-2 rounded-full bg-primary shrink-0" />
                      {insight}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          {(tab === 1 || tab === 2) && data.monthlyInsights.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Auto-Generated Insights</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {data.monthlyInsights.map((insight, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="mt-0.5 h-2 w-2 rounded-full bg-primary shrink-0" />
                      {insight}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
