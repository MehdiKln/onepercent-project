"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { DailyPlanCard } from "./daily-plan-card";
import { CalendarDays, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DailyPlanType } from "@/types";
import type { LevelMappingEntry } from "@/lib/playbook-defaults";

interface DailyPlanSectionProps {
  dailyPlans: DailyPlanType[];
  levelMappings?: LevelMappingEntry[];
  editing?: boolean;
  defaultDay?: string;
  onPlanUpdate?: (updated: DailyPlanType) => void;
}

const SHORT_DAYS: Record<string, string> = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};

function getTodayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function hasContent(plan: DailyPlanType): boolean {
  return !!(plan.plan || plan.endOfDayNotes || plan.executedTrade || plan.gameGrade);
}

export function DailyPlanSection({ dailyPlans, levelMappings, editing = true, defaultDay, onPlanUpdate }: DailyPlanSectionProps) {
  const todayString = getTodayString();
  const todayPlan = dailyPlans.find((p) => {
    const d = new Date(p.date);
    const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return s === todayString;
  });
  const initialTab = defaultDay ?? (todayPlan ? todayPlan.dayOfWeek : "week");
  const [activeTab, setActiveTab] = useState(initialTab);
  const [titles, setTitles] = useState<Record<string, string>>(
    Object.fromEntries(dailyPlans.map((p) => [p.id, p.title || ""]))
  );

  const saveTitle = async (planId: string, title: string) => {
    await fetch(`/api/marketplans/daily/${planId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
  };

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList className="flex-wrap">
        <TabsTrigger value="week">Week</TabsTrigger>
        {dailyPlans.map((plan) => (
          <TabsTrigger key={plan.id} value={plan.dayOfWeek}>
            {SHORT_DAYS[plan.dayOfWeek] || plan.dayOfWeek}
          </TabsTrigger>
        ))}
      </TabsList>

      {/* Week overview tab */}
      <TabsContent value="week" className="mt-4">
        <div className="space-y-1">
          {dailyPlans.map((plan) => {
            const date = new Date(plan.date);
            const dateLabel = date.toLocaleDateString("en-US", {
              month: "2-digit",
              day: "2-digit",
            });
            const planDate = new Date(plan.date);
            const planLocalString = `${planDate.getFullYear()}-${String(planDate.getMonth() + 1).padStart(2, "0")}-${String(planDate.getDate()).padStart(2, "0")}`;
            const isToday = planLocalString === todayString;
            const filled = hasContent(plan);
            const title = titles[plan.id];

            return (
              <div
                key={plan.id}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
                  editing ? "hover:bg-muted/40" : "hover:bg-muted/40 cursor-pointer"
                )}
                onClick={!editing ? () => setActiveTab(plan.dayOfWeek) : undefined}
              >
                {/* Icon */}
                {filled ? (
                  <FileText className={cn("h-4 w-4 shrink-0", isToday ? "text-blue-500" : "text-green-500")} />
                ) : (
                  <CalendarDays className={cn("h-4 w-4 shrink-0", isToday ? "text-blue-500" : "text-muted-foreground")} />
                )}

                {/* Day + date */}
                <button
                  onClick={() => setActiveTab(plan.dayOfWeek)}
                  className="flex items-center gap-2 shrink-0"
                >
                  <span className="text-sm font-medium w-10 text-left">
                    {SHORT_DAYS[plan.dayOfWeek] || plan.dayOfWeek}
                  </span>
                  <span className="text-xs text-muted-foreground w-12">{dateLabel}</span>
                  {isToday && (
                    <span className="text-[10px] bg-primary text-primary-foreground px-1.5 py-0.5 rounded">
                      Today
                    </span>
                  )}
                </button>

                {/* Title */}
                {editing ? (
                  <Input
                    value={title}
                    onChange={(e) =>
                      setTitles((prev) => ({ ...prev, [plan.id]: e.target.value }))
                    }
                    onBlur={() => saveTitle(plan.id, title)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                    }}
                    placeholder="Add a title..."
                    className="flex-1 h-7 text-sm font-semibold bg-transparent border-transparent hover:border-input focus:border-input transition-colors"
                  />
                ) : (
                  <button
                    onClick={() => setActiveTab(plan.dayOfWeek)}
                    className="flex-1 text-left text-sm truncate"
                  >
                    {title && <span className="font-semibold">{title}</span>}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </TabsContent>

      {/* Individual day tabs — kept mounted to preserve local state */}
      {dailyPlans.map((plan) => (
        <div key={plan.id} className={activeTab === plan.dayOfWeek ? "mt-4" : "hidden"}>
          <DailyPlanCard
            plan={{ ...plan, title: titles[plan.id] || null }}
            levelMappings={levelMappings}
            editing={editing}
            onUpdate={onPlanUpdate}
            onTitleChange={(t) => setTitles((prev) => ({ ...prev, [plan.id]: t }))}
          />
        </div>
      ))}
    </Tabs>
  );
}
