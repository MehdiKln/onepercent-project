"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

function getWeekInfo(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const weekStart = new Date(d);
  weekStart.setDate(diff);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const jan1 = new Date(weekStart.getFullYear(), 0, 1);
  const days = Math.floor((weekStart.getTime() - jan1.getTime()) / 86400000);
  const weekNumber = Math.ceil((days + jan1.getDay() + 1) / 7);

  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  return {
    weekNumber,
    year: weekStart.getFullYear(),
    weekStartLabel: fmt(weekStart),
    weekEndLabel: fmt(weekEnd),
  };
}

export default function NewWeekPage() {
  const router = useRouter();
  const [date, setDate] = useState(() => {
    const now = new Date();
    return now.toISOString().split("T")[0];
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weekInfo = getWeekInfo(date);

  const handleCreate = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/marketplans/weekly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      });

      if (res.status === 409) {
        setError("A weekly outlook already exists for this week.");
        setLoading(false);
        return;
      }

      if (!res.ok) throw new Error("Failed to create");

      const outlook = await res.json();
      router.push(`/marketplans/${outlook.id}`);
    } catch {
      setError("Failed to create weekly outlook.");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/marketplans">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Weekly Outlook</h1>
          <p className="text-muted-foreground">
            Select a date to create a new week
          </p>
        </div>
      </div>

      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Select a Date</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Date (any day in the target week)</Label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="rounded-lg border p-3 text-sm space-y-1">
            <p>
              <span className="font-medium">Week {weekInfo.weekNumber}</span>,{" "}
              {weekInfo.year}
            </p>
            <p className="text-muted-foreground">
              {weekInfo.weekStartLabel} — {weekInfo.weekEndLabel}
            </p>
            <p className="text-muted-foreground">
              7 daily plan stubs (Mon–Sun) will be created automatically.
            </p>
          </div>

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          <Button onClick={handleCreate} disabled={loading} className="w-full">
            {loading ? "Creating..." : "Create Weekly Outlook"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
