"use client";

import { Info, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { getSetupByName, type SetupData } from "@/lib/setups-data";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SetupInfoPanelProps {
  setupName: string | undefined;
}

function Section({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm text-foreground/80">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary/60 flex-shrink-0" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SetupInfoPanel({ setupName }: SetupInfoPanelProps) {
  const [open, setOpen] = useState(false);

  if (!setupName) return null;

  const setup = getSetupByName(setupName);
  if (!setup) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors"
        title={`View ${setupName} details`}
      >
        <Info className="h-4 w-4" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base">{setup.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-1">
            {/* Logic */}
            <p className="text-sm text-foreground/70 leading-relaxed">{setup.logic}</p>

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-x-8 gap-y-4">
              <Section label="Ideal Locations" items={setup.idealLocations} />
              <Section label="Structures" items={setup.structures} />
              <Section label="Execution Levels" items={setup.executionLevels} />
              <Section label="Expected Orderflow" items={setup.orderflow} />
              <Section label="Targets" items={setup.targets} />
              <Section label="Suggested Triggers" items={setup.triggers} />
            </div>

            {/* A+ Checklist */}
            <div className="rounded-md border border-border bg-muted/20 p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">A+ Checklist</p>
              <ul className="space-y-1.5">
                {setup.checklist.map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-foreground/80">
                    <span className="text-primary flex-shrink-0">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
