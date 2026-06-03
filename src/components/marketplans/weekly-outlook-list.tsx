"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WeeklyOutlookCard } from "./weekly-outlook-card";
import type { WeeklyOutlook } from "@/types";

interface Props {
  initialYear?: string;
  initialMonth?: string;
}

export function WeeklyOutlookList({ initialYear, initialMonth }: Props) {
  const [allOutlooks, setAllOutlooks] = useState<WeeklyOutlook[]>([]);
  const [loading, setLoading] = useState(true);

  const currentYear = new Date().getFullYear().toString();
  const [year, setYear] = useState<string>(initialYear ?? currentYear);
  const [month, setMonth] = useState<string>(initialMonth ?? "all");

  // Fetch ALL data once — filter client-side so year dropdown shows only real years
  useEffect(() => {
    fetch("/api/marketplans/weekly")
      .then((r) => r.json())
      .then((data) => {
        setAllOutlooks(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // Derive years that actually have data
  const availableYears = useMemo(() => {
    const set = new Set(
      allOutlooks.map((o) => new Date(o.weekStart).getFullYear())
    );
    return Array.from(set).sort((a, b) => b - a);
  }, [allOutlooks]);

  // Return all month numbers covered by a week (weekStart → weekEnd)
  function weekMonths(o: WeeklyOutlook): number[] {
    const start = new Date(o.weekStart);
    const end = o.weekEnd ? new Date(o.weekEnd) : new Date(start.getTime() + 6 * 86400_000);
    const ms = new Set<number>();
    const cur = new Date(start);
    while (cur <= end) {
      ms.add(cur.getMonth() + 1);
      cur.setDate(cur.getDate() + 1);
    }
    return Array.from(ms);
  }

  // Derive months that have data for the selected year
  const availableMonths = useMemo(() => {
    const set = new Set<number>();
    allOutlooks
      .filter((o) => {
        if (year === "all") return true;
        const start = new Date(o.weekStart).getFullYear().toString();
        const end = o.weekEnd ? new Date(o.weekEnd).getFullYear().toString() : start;
        return start === year || end === year;
      })
      .forEach((o) => weekMonths(o).forEach((m) => set.add(m)));
    return Array.from(set).sort((a, b) => a - b);
  }, [allOutlooks, year]);

  // Client-side filtering — include week if any of its days fall in selected month/year
  const filtered = useMemo(() => {
    return allOutlooks.filter((o) => {
      const startYear = new Date(o.weekStart).getFullYear().toString();
      const endYear = o.weekEnd ? new Date(o.weekEnd).getFullYear().toString() : startYear;
      if (year !== "all" && startYear !== year && endYear !== year) return false;
      if (month !== "all" && !weekMonths(o).includes(parseInt(month))) return false;
      return true;
    });
  }, [allOutlooks, year, month]);

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <Select value={year} onValueChange={(v) => { setYear(v); setMonth("all"); }}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Years</SelectItem>
            {availableYears.map((y) => (
              <SelectItem key={y} value={y.toString()}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={month} onValueChange={setMonth}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Months</SelectItem>
            {months
              .filter((_, i) => availableMonths.includes(i + 1))
              .map((m, _, arr) => {
                const monthIndex = months.indexOf(m);
                return (
                  <SelectItem key={m} value={(monthIndex + 1).toString()}>
                    {m}
                  </SelectItem>
                );
              })}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground">No weekly outlooks found.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((outlook) => (
            <WeeklyOutlookCard key={outlook.id} outlook={outlook} />
          ))}
        </div>
      )}
    </div>
  );
}
