"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import {
  EVENT_DEFINITIONS,
  type MacroEventRecord,
} from "./macro-stats-utils";

const CATEGORIES = ["Inflation", "Labor", "Monetary", "Growth", "Sentiment"];

interface MacroEventFormProps {
  initialData?: Partial<MacroEventRecord> & { id?: string };
  onSuccess: (event: MacroEventRecord) => void;
  onCancel?: () => void;
}

const EMPTY_FORM = {
  date: new Date(),
  eventName: "",
  category: "",
  unit: "",
  actual: "",
  forecast: "",
  previous: "",
  surprise: "",
  btcPreMove: "",
  spxPreMove: "",
  btcT5m: "",
  btcT15m: "",
  btcT30m: "",
  btcT1h: "",
  btcT4h: "",
  btcT24h: "",
  btcT48h: "",
  spxT5m: "",
  spxT15m: "",
  spxT30m: "",
  spxT1h: "",
  spxT4h: "",
  spxT24h: "",
  spxT48h: "",
  notes: "",
};

type FormValues = typeof EMPTY_FORM;

function toStr(v: number | null | undefined): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

function toNum(v: string): number | null {
  if (v === "" || v === null || v === undefined) return null;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

function computeAutoResult(actual: string, forecast: string): string {
  const a = toNum(actual);
  const f = toNum(forecast);
  if (a === null || f === null) return "";
  if (a > f) return "hot";
  if (a < f) return "cold";
  return "inline";
}

export function MacroEventForm({ initialData, onSuccess, onCancel }: MacroEventFormProps) {
  const isEdit = Boolean(initialData?.id);
  const [isLoading, setIsLoading] = useState(false);
  const [calOpen, setCalOpen] = useState(false);

  const [form, setForm] = useState<FormValues>(() => {
    if (!initialData) return EMPTY_FORM;
    return {
      date: initialData.date ? new Date(initialData.date) : new Date(),
      eventName: initialData.eventName ?? "",
      category: initialData.category ?? "",
      unit: initialData.unit ?? "",
      actual: toStr(initialData.actual),
      forecast: toStr(initialData.forecast),
      previous: toStr(initialData.previous),
      surprise: initialData.surprise ?? "",
      btcPreMove: toStr(initialData.btcPreMove),
      spxPreMove: toStr(initialData.spxPreMove),
      btcT5m: toStr(initialData.btcT5m),
      btcT15m: toStr(initialData.btcT15m),
      btcT30m: toStr(initialData.btcT30m),
      btcT1h: toStr(initialData.btcT1h),
      btcT4h: toStr(initialData.btcT4h),
      btcT24h: toStr(initialData.btcT24h),
      btcT48h: toStr(initialData.btcT48h),
      spxT5m: toStr(initialData.spxT5m),
      spxT15m: toStr(initialData.spxT15m),
      spxT30m: toStr(initialData.spxT30m),
      spxT1h: toStr(initialData.spxT1h),
      spxT4h: toStr(initialData.spxT4h),
      spxT24h: toStr(initialData.spxT24h),
      spxT48h: toStr(initialData.spxT48h),
      notes: initialData.notes ?? "",
    };
  });

  // Auto-fill category & unit when event name changes
  useEffect(() => {
    const def = EVENT_DEFINITIONS[form.eventName];
    if (def) {
      setForm((f) => ({ ...f, category: def.category, unit: def.unit }));
    }
  }, [form.eventName]);

  // Auto-compute result when actual/forecast change
  useEffect(() => {
    const auto = computeAutoResult(form.actual, form.forecast);
    setForm((f) => ({ ...f, surprise: auto }));
  }, [form.actual, form.forecast]);

  function set(field: keyof FormValues, value: string | Date) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.eventName || !form.category) {
      toast.error("Event name and category are required");
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        date: form.date.toISOString(),
        eventName: form.eventName,
        category: form.category,
        unit: form.unit || null,
        actual: toNum(form.actual),
        forecast: toNum(form.forecast),
        previous: toNum(form.previous),
        surprise: form.surprise || null,
        btcPreMove: toNum(form.btcPreMove),
        spxPreMove: toNum(form.spxPreMove),
        btcT5m: toNum(form.btcT5m),
        btcT15m: toNum(form.btcT15m),
        btcT30m: toNum(form.btcT30m),
        btcT1h: toNum(form.btcT1h),
        btcT4h: toNum(form.btcT4h),
        btcT24h: toNum(form.btcT24h),
        btcT48h: toNum(form.btcT48h),
        spxT5m: toNum(form.spxT5m),
        spxT15m: toNum(form.spxT15m),
        spxT30m: toNum(form.spxT30m),
        spxT1h: toNum(form.spxT1h),
        spxT4h: toNum(form.spxT4h),
        spxT24h: toNum(form.spxT24h),
        spxT48h: toNum(form.spxT48h),
        notes: form.notes || null,
      };

      const url = isEdit
        ? `/api/macro-events/${initialData!.id}`
        : "/api/macro-events";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      toast.success(isEdit ? "Event updated" : "Event added");
      onSuccess(data.event);
    } catch {
      toast.error("Failed to save event");
    } finally {
      setIsLoading(false);
    }
  }

  const predefinedEvents = Object.keys(EVENT_DEFINITIONS);
  const customEvent = form.eventName && !predefinedEvents.includes(form.eventName);

  const resultLabel = {
    hot: "↑ Above",
    cold: "↓ Below",
    inline: "→ In-Line",
    "": "Auto",
  }[form.surprise] ?? form.surprise;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* ── Row 1: Date + Event ── */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Date & Time</Label>
          <Popover open={calOpen} onOpenChange={setCalOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !form.date && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {form.date ? format(form.date, "MMM d, yyyy") : "Pick date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={form.date}
                onSelect={(d) => { if (d) { set("date", d); setCalOpen(false); } }}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-1.5">
          <Label>Event Name</Label>
          <Select
            value={customEvent ? "__custom__" : form.eventName}
            onValueChange={(v) => {
              if (v !== "__custom__") set("eventName", v);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select event…" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {predefinedEvents.map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
              <SelectItem value="__custom__">Custom…</SelectItem>
            </SelectContent>
          </Select>
          {(customEvent || form.eventName === "") && (
            <Input
              placeholder="Custom event name"
              value={form.eventName}
              onChange={(e) => set("eventName", e.target.value)}
              className="mt-1"
            />
          )}
        </div>
      </div>

      {/* ── Row 2: Category (custom only) + Unit ── */}
      <div className={customEvent ? "grid grid-cols-2 gap-4" : undefined}>
        {customEvent && (
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => set("category", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Category…" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label>Unit</Label>
          <Input
            placeholder="%, K, Index…"
            value={form.unit}
            onChange={(e) => set("unit", e.target.value)}
          />
        </div>
      </div>

      {/* ── Section: Release Values ── */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          Release Values
        </p>
        <div className="grid grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <Label>Actual</Label>
            <Input
              type="number"
              step="any"
              placeholder="0.00"
              value={form.actual}
              onChange={(e) => set("actual", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Forecast</Label>
            <Input
              type="number"
              step="any"
              placeholder="0.00"
              value={form.forecast}
              onChange={(e) => set("forecast", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Previous</Label>
            <Input
              type="number"
              step="any"
              placeholder="0.00"
              value={form.previous}
              onChange={(e) => set("previous", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Result</Label>
            <Select value={form.surprise} onValueChange={(v) => set("surprise", v)}>
              <SelectTrigger
                className={cn(
                  form.surprise === "hot" && "text-profit",
                  form.surprise === "cold" && "text-loss",
                  form.surprise === "inline" && "text-muted-foreground"
                )}
              >
                <SelectValue placeholder="Auto">
                  {resultLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hot">↑ Above</SelectItem>
                <SelectItem value="cold">↓ Below</SelectItem>
                <SelectItem value="inline">→ In-Line</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* ── Section: Pre-Event Positioning ── */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          Pre-Event Positioning (% from daily open → release)
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>BTC Pre-Move %</Label>
            <Input
              type="number"
              step="any"
              placeholder="-0.50"
              value={form.btcPreMove}
              onChange={(e) => set("btcPreMove", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>SPX Pre-Move %</Label>
            <Input
              type="number"
              step="any"
              placeholder="+0.25"
              value={form.spxPreMove}
              onChange={(e) => set("spxPreMove", e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* ── Section: BTC Reactions ── */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          BTC Reactions (% change from T0)
        </p>
        <div className="grid grid-cols-7 gap-2">
          {(["btcT5m", "btcT15m", "btcT30m", "btcT1h", "btcT4h", "btcT24h", "btcT48h"] as const).map(
            (key, i) => {
              const labels = ["+5m", "+15m", "+30m", "+1h", "+4h", "+24h", "+48h"];
              return (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">{labels[i]}</Label>
                  <Input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    className="text-xs px-2"
                    value={form[key]}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* ── Section: SPX Reactions ── */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          SPX Reactions (% change from T0)
        </p>
        <div className="grid grid-cols-7 gap-2">
          {(["spxT5m", "spxT15m", "spxT30m", "spxT1h", "spxT4h", "spxT24h", "spxT48h"] as const).map(
            (key, i) => {
              const labels = ["+5m", "+15m", "+30m", "+1h", "+4h", "+24h", "+48h"];
              return (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">{labels[i]}</Label>
                  <Input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    className="text-xs px-2"
                    value={form[key]}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* ── Notes ── */}
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <Textarea
          placeholder="Context, market regime, observations…"
          rows={2}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
        />
      </div>

      {/* ── Actions ── */}
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving…" : isEdit ? "Update Event" : "Add Event"}
        </Button>
      </div>
    </form>
  );
}
