"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { RichTextarea } from "@/components/ui/rich-textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileText } from "lucide-react";
import { KeyEventsList } from "./key-events-list";
import { MainDriversTable } from "./main-drivers-table";
import { WatchlistUpdateSection } from "./watchlist-update";
import { SetupsWatchingTable } from "./setups-watching-table";
import {
  REGIME_OPTIONS,
  RISK_TONE_OPTIONS,
  VOLATILITY_OPTIONS,
  VOL_DIRECTION_OPTIONS,
  BIAS_OPTIONS,
  parseCategoryData,
} from "@/lib/playbook-defaults";
import type { ChecklistCategoryData, SetupRow } from "@/lib/playbook-defaults";
import type { WeeklyOutlook } from "@/types";

interface WeeklyPlanFormProps {
  data: WeeklyOutlook;
  onChange: (updates: Partial<WeeklyOutlook>) => void;
  editing?: boolean;
}

function parseJSON<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

const WATCHLIST_DEFAULT_LABELS = [
  "Added new instruments",
  "Removed instruments",
  "No changes to watchlist",
];

function parseWatchlistUpdate(json: string): ChecklistCategoryData {
  try {
    const parsed = JSON.parse(json);
    // New format
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.items)) {
      return parsed as ChecklistCategoryData;
    }
    // Old format: { addedNew, addedNewComment, removedOld, ... }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const old = parsed as Record<string, unknown>;
      if ("addedNew" in old) {
        const comments = [old.addedNewComment, old.removedOldComment, old.noChangesComment]
          .filter(Boolean).join("; ");
        return {
          items: [
            { label: "Added new instruments", checked: !!old.addedNew },
            { label: "Removed instruments", checked: !!old.removedOld },
            { label: "No changes to watchlist", checked: !!old.noChanges },
          ],
          comment: comments,
        };
      }
    }
  } catch {}
  return parseCategoryData("[]", WATCHLIST_DEFAULT_LABELS);
}

export function WeeklyPlanForm({ data, onChange, editing = true }: WeeklyPlanFormProps) {
  const watchlistUpdate = parseWatchlistUpdate(data.watchlistUpdate);
  const setupsWatching = parseJSON<SetupRow[]>(data.setupsWatching, []);

  const selectField = (
    label: string,
    field: keyof WeeklyOutlook,
    options: string[],
    colorMap?: Record<string, string>
  ) => {
    const currentValue = data[field] as string;
    const valueColor = colorMap?.[currentValue] || "";
    return (
      <div className="space-y-1.5">
        <Label>{label}</Label>
        {editing ? (
          <Select
            value={currentValue || "none"}
            onValueChange={(v) => onChange({ [field]: v === "none" ? null : v })}
          >
            <SelectTrigger className={cn(valueColor && "font-semibold", valueColor)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— Select —</SelectItem>
              {options.map((opt) => (
                <SelectItem key={opt} value={opt} className={cn(colorMap?.[opt] && "font-semibold", colorMap?.[opt] || "")}>
                  {opt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <p className={cn("text-sm", valueColor && "font-semibold", valueColor)}>
            {currentValue || <span className="text-muted-foreground italic">—</span>}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Market Context */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Market Context</h3>
        <div className="grid grid-cols-2 gap-4">
          {selectField("Regime", "regime", REGIME_OPTIONS)}
          {selectField("Risk Tone", "riskTone", RISK_TONE_OPTIONS)}
          {selectField("Volatility", "volatility", VOLATILITY_OPTIONS)}
          {selectField("Vol Direction", "volDirection", VOL_DIRECTION_OPTIONS)}
        </div>
      </div>

      {/* Main Drivers */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label>Main Drivers</Label>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <FileText className="mr-1 h-3 w-3" />
                Detailed Recap
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[90vw] sm:max-w-[50vw] w-full max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Detailed Recap — Main Drivers</DialogTitle>
              </DialogHeader>
              <RichTextarea
                value={data.mainDriversDetailed || ""}
                onChange={(html) => onChange({ mainDriversDetailed: html })}
                placeholder="Develop your analysis of the main drivers for this week..."
                uploadContext={`weekly-${data.id}-detailed`}
                readOnly={!editing}
              />
            </DialogContent>
          </Dialog>
        </div>
        <MainDriversTable
          value={data.mainDrivers}
          onChange={(val) => onChange({ mainDrivers: val })}
          readOnly={!editing}
        />
      </div>

      {/* Changed vs Last */}
      <div className="space-y-1.5">
        <Label>What Changed vs Last Week</Label>
        <RichTextarea
          value={data.changedVsLast || ""}
          onChange={(html) => onChange({ changedVsLast: html })}
          placeholder="Key changes since last week..."
          uploadContext={`weekly-${data.id}`}
          readOnly={!editing}
        />
      </div>

      {/* Key Events */}
      <KeyEventsList
        eventsJson={data.keyEvents}
        onChange={(json) => onChange({ keyEvents: json })}
        readOnly={!editing}
        weekStart={data.weekStart}
        insights={data.keyEventsInsights}
        onInsightsChange={(html) => onChange({ keyEventsInsights: html })}
        scenarios={data.keyEventsScenarios}
        onScenariosChange={(html) => onChange({ keyEventsScenarios: html })}
        weekId={data.id}
      />

      {/* Macro Thesis */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Macro Thesis</h3>
        <div className="space-y-4">
          {selectField("Primary Bias", "primaryBias", BIAS_OPTIONS, {
            Bullish: "text-green-500",
            Bearish: "text-red-500",
            Neutral: "text-blue-500",
          })}
          <div className="space-y-1.5">
            <Label>Bias Reasoning</Label>
            <RichTextarea
              value={data.biasReasoning || ""}
              onChange={(html) => onChange({ biasReasoning: html })}
              placeholder="Why this bias..."
              uploadContext={`weekly-${data.id}`}
              readOnly={!editing}
            />
          </div>
        </div>
      </div>

      {/* Watchlist Update */}
      <WatchlistUpdateSection
        data={watchlistUpdate}
        onChange={(v) => onChange({ watchlistUpdate: JSON.stringify(v) })}
        readOnly={!editing}
        editing={editing}
      />

      {/* Setups Watching */}
      <SetupsWatchingTable
        rows={setupsWatching}
        onChange={(rows) => onChange({ setupsWatching: JSON.stringify(rows) })}
        readOnly={!editing}
      />
      {(editing || !!data.setupsWatchingNotes) && (
        <div>
          <RichTextarea
            value={data.setupsWatchingNotes || ""}
            onChange={(html) => onChange({ setupsWatchingNotes: html })}
            placeholder="Notes on setups you're watching this week..."
            uploadContext={`weekly-${data.id}-setups`}
            readOnly={!editing}
          />
        </div>
      )}

    </div>
  );
}
