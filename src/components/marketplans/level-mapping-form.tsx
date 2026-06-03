"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2 } from "lucide-react";
import { ChecklistSection } from "./checklist-section";
import {
  parseLevelMappings,
  createDefaultLevelMapping,
} from "@/lib/playbook-defaults";
import type { LevelMappingEntry } from "@/lib/playbook-defaults";
import type { WeeklyOutlook } from "@/types";

interface LevelMappingFormProps {
  data: WeeklyOutlook;
  onChange: (updates: Partial<WeeklyOutlook>) => void;
  editing?: boolean;
}

function resolveMappings(data: WeeklyOutlook): LevelMappingEntry[] {
  return parseLevelMappings(
    data.levelMappings,
    data.levelMappingAsset,
    data.checkMappings,
    data.checkOscillators,
    data.tradeContext,
  );
}

/** Save mappings to both new and legacy fields for compatibility */
function buildSavePayload(mappings: LevelMappingEntry[]): Partial<WeeklyOutlook> {
  const payload: Partial<WeeklyOutlook> = {
    levelMappings: JSON.stringify(mappings),
  };
  // Also save the first mapping into legacy fields so it persists even if prisma generate hasn't run
  if (mappings.length > 0) {
    const first = mappings[0];
    payload.levelMappingAsset = first.asset;
    payload.checkMappings = JSON.stringify(first.checkMappings);
    payload.checkOscillators = JSON.stringify(first.checkOscillators);
    payload.tradeContext = JSON.stringify(first.tradeContext);
  }
  return payload;
}

export function LevelMappingForm({ data, onChange, editing = true }: LevelMappingFormProps) {
  // Stable default so IDs don't change on re-render
  const defaultMappings = useRef<LevelMappingEntry[] | null>(null);
  const mappings = useMemo(() => {
    const resolved = resolveMappings(data);
    if (resolved.length > 0) return resolved;
    // Use stable default
    if (!defaultMappings.current) {
      defaultMappings.current = [createDefaultLevelMapping("BTC")];
    }
    return defaultMappings.current;
  }, [data.levelMappings, data.levelMappingAsset, data.checkMappings, data.checkOscillators, data.tradeContext]);

  const initialized = useRef(false);

  // Persist default BTC on first load if empty
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const stored = data.levelMappings;
    const needsInit = !stored || stored === "[]" || stored === "null";
    if (needsInit) {
      onChange(buildSavePayload(mappings));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [activeTab, setActiveTab] = useState(mappings[0]?.id || "empty");

  const updateMappings = (newMappings: LevelMappingEntry[]) => {
    onChange(buildSavePayload(newMappings));
  };

  const updateMapping = (id: string, updates: Partial<LevelMappingEntry>) => {
    const newMappings = mappings.map((m) =>
      m.id === id ? { ...m, ...updates } : m
    );
    updateMappings(newMappings);
  };

  const addAsset = () => {
    const newMapping = createDefaultLevelMapping("");
    const newMappings = [...mappings, newMapping];
    updateMappings(newMappings);
    setActiveTab(newMapping.id);
  };

  const removeAsset = (id: string) => {
    const newMappings = mappings.filter((m) => m.id !== id);
    updateMappings(newMappings);
    if (activeTab === id) {
      setActiveTab(newMappings[0]?.id || "empty");
    }
  };

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex items-center gap-2">
          <TabsList className="flex-wrap">
            {mappings.map((m) => (
              <TabsTrigger key={m.id} value={m.id} className="gap-1.5">
                {m.asset || "Untitled"}
              </TabsTrigger>
            ))}
          </TabsList>
          {editing && (
            <Button variant="outline" size="sm" onClick={addAsset}>
              <Plus className="h-4 w-4" />
            </Button>
          )}
        </div>

        {mappings.map((mapping) => (
          <TabsContent key={mapping.id} value={mapping.id} className="mt-4 space-y-6">
            {/* Header: Asset + Week info + Delete */}
            <div className="border border-border rounded-md overflow-hidden">
              <div className="grid grid-cols-[1fr_1fr_auto] divide-x divide-border">
                <div className="px-3 py-2 flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide shrink-0">Asset:</span>
                  {editing ? (
                    <Input
                      value={mapping.asset}
                      onChange={(e) => updateMapping(mapping.id, { asset: e.target.value })}
                      placeholder="e.g. ES, NQ, BTC..."
                      className="h-7 text-sm border-dashed flex-1"
                    />
                  ) : (
                    <span className="text-sm">{mapping.asset || <span className="text-muted-foreground italic">-</span>}</span>
                  )}
                </div>
                <div className="px-3 py-2 flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide shrink-0">Week {data.weekNumber}:</span>
                  <span className="text-sm">
                    {new Date(data.weekStart).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    {" - "}
                    {new Date(data.weekEnd).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </div>
                {editing && (
                  <div className="flex items-center px-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => removeAsset(mapping.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Check Mappings */}
            <ChecklistSection
              title="Check Mappings"
              data={mapping.checkMappings}
              onChange={(d) => updateMapping(mapping.id, { checkMappings: d })}
              readOnly={!editing}
              editing={editing}
            />

            {/* Check Oscillators */}
            <ChecklistSection
              title="Check Oscillators"
              data={mapping.checkOscillators}
              onChange={(d) => updateMapping(mapping.id, { checkOscillators: d })}
              readOnly={!editing}
              editing={editing}
            />

            {/* Trade Contextual Environment */}
            <ChecklistSection
              title="Trade Contextual Environment"
              data={mapping.tradeContext}
              onChange={(d) => updateMapping(mapping.id, { tradeContext: d })}
              readOnly={!editing}
              editing={editing}
            />

            {/* Trade Plan: Production Phase */}
            <div className="border border-border rounded-md overflow-hidden">
              <div className="grid grid-cols-[1fr_1fr]">
                <div className="bg-muted/50 px-3 py-2 border-b border-border">
                  <span className="text-xs font-bold uppercase tracking-wide">Trade Plan: Production Phase</span>
                </div>
                <div className="bg-muted/50 px-3 py-2 border-b border-l border-border">
                  <span className="text-xs font-bold uppercase tracking-wide">Comment</span>
                </div>
                <div className="px-3 py-4 text-sm text-muted-foreground italic">
                  Outline your production trade plan for {mapping.asset || "this asset"}.
                </div>
                <div className="border-l border-border">
                  {!editing ? (
                    <div className="p-3 text-sm text-muted-foreground whitespace-pre-wrap">
                      {mapping.tradeContext.comment || <span className="italic">-</span>}
                    </div>
                  ) : (
                    <Textarea
                      value={mapping.tradeContext.comment}
                      onChange={(e) => {
                        const updated = { ...mapping.tradeContext, comment: e.target.value };
                        updateMapping(mapping.id, { tradeContext: updated });
                      }}
                      placeholder="Production phase notes..."
                      className="border-0 rounded-none min-h-[120px] resize-none text-sm focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
                  )}
                </div>
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
