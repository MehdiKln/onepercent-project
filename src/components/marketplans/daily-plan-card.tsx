"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RichTextarea } from "@/components/ui/rich-textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { TradeLinkSelect } from "./trade-link-select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { DailyPlanType } from "@/types";
import type { LevelMappingEntry } from "@/lib/playbook-defaults";

interface PlanEntry {
  id: string;
  content: string;
  timestamp: string | null;
}

function parsePlanEntries(plan: string | null): PlanEntry[] {
  if (!plan) return [{ id: generateId(), content: "", timestamp: null }];
  try {
    const parsed = JSON.parse(plan);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  // Legacy plain HTML → wrap as first entry without timestamp
  return [{ id: generateId(), content: plan, timestamp: null }];
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function formatTime(isoTimestamp: string): string {
  return new Date(isoTimestamp).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

interface DailyPlanCardProps {
  plan: DailyPlanType;
  levelMappings?: LevelMappingEntry[];
  editing?: boolean;
  onUpdate?: (updated: DailyPlanType) => void;
  onTitleChange?: (title: string) => void;
}

function hasCheckedItems(mapping: LevelMappingEntry): boolean {
  return (
    mapping.checkMappings.items.some((i) => i.checked) ||
    mapping.checkOscillators.items.some((i) => i.checked) ||
    mapping.tradeContext.items.some((i) => i.checked)
  );
}

export function DailyPlanCard({ plan, levelMappings, editing = true, onUpdate, onTitleChange }: DailyPlanCardProps) {
  const [data, setData] = useState(plan);
  const [saving, setSaving] = useState(false);
  const [entries, setEntries] = useState<PlanEntry[]>(() => parsePlanEntries(plan.plan));
  const [hoveredEntry, setHoveredEntry] = useState<string | null>(null);
  const entriesRef = useRef(entries);
  useEffect(() => { entriesRef.current = entries; }, [entries]);

  useEffect(() => {
    setData((prev) => ({ ...prev, title: plan.title }));
  }, [plan.title]);

  const save = useCallback(
    async (updates: Partial<DailyPlanType>) => {
      setSaving(true);
      try {
        const res = await fetch(`/api/marketplans/daily/${data.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
        if (res.ok) {
          const updated = await res.json();
          setData((prev) => ({ ...prev, ...updated }));
          onUpdate?.(updated);
        }
      } catch (err) {
        console.error("Failed to save daily plan:", err);
      } finally {
        setSaving(false);
      }
    },
    [data.id]
  );

  const saveEntries = useCallback(
    (currentEntries: PlanEntry[]) => {
      // Stamp any unstamped entry that has content
      const stamped = currentEntries.map((e) =>
        !e.timestamp && e.content ? { ...e, timestamp: new Date().toISOString() } : e
      );
      setEntries(stamped);
      save({ plan: JSON.stringify(stamped) });
    },
    [save]
  );

  const updateEntryContent = useCallback((id: string, content: string) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, content } : e)));
  }, []);

  const addEntry = useCallback(() => {
    const id = generateId();
    setEntries((prev) => [...prev, { id, content: "", timestamp: new Date().toISOString() }]);
  }, []);

  const removeEntry = useCallback(
    (id: string) => {
      const updated = entriesRef.current.filter((e) => e.id !== id);
      const final = updated.length === 0 ? [{ id: generateId(), content: "", timestamp: null }] : updated;
      setEntries(final);
      save({ plan: JSON.stringify(final) });
    },
    [save]
  );

  const dayDate = new Date(plan.date);
  const dateLabel = dayDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  const now = new Date();
  const isToday =
    now.getFullYear() === dayDate.getFullYear() &&
    now.getMonth() === dayDate.getMonth() &&
    now.getDate() === dayDate.getDate();

  const activeMappings = levelMappings?.filter(hasCheckedItems) || [];

  return (
    <Card className={cn(isToday && "ring-2 ring-primary")}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2 flex-wrap">
          {plan.dayOfWeek}
          <span className="text-muted-foreground font-normal">{dateLabel}</span>
          {isToday && (
            <span className="text-xs bg-primary text-primary-foreground px-1.5 py-0.5 rounded">
              Today
            </span>
          )}
          {editing ? (
            <Input
              value={data.title || ""}
              onChange={(e) => {
                setData((prev) => ({ ...prev, title: e.target.value }));
                onTitleChange?.(e.target.value);
              }}
              onBlur={() => save({ title: data.title })}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              placeholder="Add a title..."
              className="flex-1 h-7 text-sm font-semibold bg-transparent border-transparent hover:border-input focus:border-input transition-colors"
            />
          ) : (
            <>
              {data.title && <span className="text-muted-foreground font-normal">·</span>}
              {data.title && <span className="font-normal text-foreground">{data.title}</span>}
            </>
          )}
          {saving && (
            <span className="text-xs text-muted-foreground ml-auto">
              Saving...
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Plan Entries */}
        <div className="space-y-1">
          <Label className="text-xs">Plan</Label>
          <div className="space-y-0">
            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className="group relative"
                onMouseEnter={() => setHoveredEntry(entry.id)}
                onMouseLeave={() => setHoveredEntry(null)}
              >
                {/* Timestamp divider */}
                {entry.timestamp && (
                  <div className="flex items-center gap-2 py-2">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-[11px] text-muted-foreground/60 font-medium tabular-nums shrink-0">
                      {formatTime(entry.timestamp)}
                    </span>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                )}
                {/* Remove button — only shown when multiple entries and on hover */}
                {editing && entries.length > 1 && hoveredEntry === entry.id && (
                  <button
                    onClick={() => removeEntry(entry.id)}
                    className="absolute right-0 top-2 z-10 p-0.5 rounded text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-colors"
                    title="Remove entry"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
                <RichTextarea
                  value={entry.content}
                  onChange={(html) => updateEntryContent(entry.id, html)}
                  onBlur={() => saveEntries(entriesRef.current)}
                  placeholder={idx === 0 ? "What's the plan for today..." : "Add update..."}
                  className="text-sm"
                  uploadContext={`daily-${data.id}`}
                  readOnly={!editing}
                />
              </div>
            ))}
          </div>

          {/* Add Update button */}
          {editing && (
            <button
              onClick={addEntry}
              className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
            >
              <Plus className="h-3 w-3" />
              Add update
            </button>
          )}
        </div>

        {/* Weekly Levels Reference */}
        {activeMappings.map((mapping) => (
          <Collapsible key={mapping.id}>
            <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <ChevronDown className="h-3 w-3" />
              Weekly Levels Reference ({mapping.asset || "Untitled"})
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 space-y-2 text-xs border-l-2 pl-3">
              {mapping.checkMappings.items.filter((i) => i.checked).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Checkbox checked disabled className="h-3 w-3" />
                  <span>{item.label}</span>
                </div>
              ))}
              {mapping.checkMappings.comment && (
                <p className="text-muted-foreground pl-5">{mapping.checkMappings.comment}</p>
              )}
              {mapping.checkOscillators.items.filter((i) => i.checked).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Checkbox checked disabled className="h-3 w-3" />
                  <span>{item.label}</span>
                </div>
              ))}
              {mapping.checkOscillators.comment && (
                <p className="text-muted-foreground pl-5">{mapping.checkOscillators.comment}</p>
              )}
              {mapping.tradeContext.items.filter((i) => i.checked).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Checkbox checked disabled className="h-3 w-3" />
                  <span>{item.label}</span>
                </div>
              ))}
              {mapping.tradeContext.comment && (
                <p className="text-muted-foreground pl-5">{mapping.tradeContext.comment}</p>
              )}
            </CollapsibleContent>
          </Collapsible>
        ))}

        {/* End of Day Section */}
        {editing ? (
          <div className="border-t pt-3 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">End of Day</p>

            <div className="space-y-1">
              <Label className="text-xs">Game Grade</Label>
              <div className="flex gap-1">
                {(["A", "B", "C"] as const).map((grade) => (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => {
                      const newGrade = data.gameGrade === grade ? null : grade;
                      setData((prev) => ({ ...prev, gameGrade: newGrade }));
                      save({ gameGrade: newGrade });
                    }}
                    className={cn(
                      "px-3 py-1 text-sm font-semibold rounded border transition-colors",
                      data.gameGrade === grade && grade === "A" && "bg-green-500 text-white border-green-500",
                      data.gameGrade === grade && grade === "B" && "bg-yellow-500 text-white border-yellow-500",
                      data.gameGrade === grade && grade === "C" && "bg-red-500 text-white border-red-500",
                      data.gameGrade !== grade && "border-border hover:bg-muted"
                    )}
                  >
                    {grade} Game
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                checked={data.executedTrade}
                onCheckedChange={(checked) => {
                  const updated = { ...data, executedTrade: !!checked };
                  setData(updated);
                  save({ executedTrade: !!checked });
                }}
              />
              <Label className="text-xs">Executed a trade</Label>
            </div>

            {data.executedTrade && (
              <TradeLinkSelect
                date={plan.date}
                value={data.linkedTradeId}
                onChange={(tradeId) => {
                  setData({ ...data, linkedTradeId: tradeId });
                  save({ linkedTradeId: tradeId });
                }}
              />
            )}

            <div className="space-y-1">
              <Label className="text-xs">End of Day Notes</Label>
              <RichTextarea
                value={data.endOfDayNotes || ""}
                onChange={(html) =>
                  setData((prev) => ({ ...prev, endOfDayNotes: html }))
                }
                onBlur={() => save({ endOfDayNotes: data.endOfDayNotes })}
                placeholder="How did the day go..."
                className="text-sm"
                uploadContext={`daily-${data.id}`}
                readOnly={false}
              />
            </div>
          </div>
        ) : (data.gameGrade || data.executedTrade || data.endOfDayNotes) ? (
          <div className="border-t pt-3 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">End of Day</p>

            {data.gameGrade && (
              <span className={cn(
                "text-sm font-semibold",
                data.gameGrade === "A" && "text-green-500",
                data.gameGrade === "B" && "text-yellow-500",
                data.gameGrade === "C" && "text-red-500",
              )}>
                {data.gameGrade} Game
              </span>
            )}

            {data.executedTrade && (
              <div className="flex items-center gap-2">
                <Checkbox checked disabled className="h-3 w-3" />
                <Label className="text-xs">Executed a trade</Label>
              </div>
            )}

            {data.endOfDayNotes && (
              <RichTextarea
                value={data.endOfDayNotes}
                onChange={() => {}}
                readOnly
                uploadContext={`daily-${data.id}`}
              />
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
