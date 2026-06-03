"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2 } from "lucide-react";
import type { SetupRow } from "@/lib/playbook-defaults";
import { createDefaultSetupRow } from "@/lib/playbook-defaults";

interface SetupsWatchingTableProps {
  rows: SetupRow[];
  onChange: (rows: SetupRow[]) => void;
  readOnly?: boolean;
}

export function SetupsWatchingTable({ rows, onChange, readOnly }: SetupsWatchingTableProps) {
  const addRow = () => onChange([...rows, createDefaultSetupRow()]);
  const removeRow = (id: string) => onChange(rows.filter((r) => r.id !== id));
  const updateRow = (id: string, field: keyof SetupRow, value: string) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const fields = ["market", "setupType", "triggerCondition", "htfSupport", "htfResistance"] as const;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium">Setups Watching</label>
        {!readOnly && (
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus className="mr-1 h-3 w-3" /> Add Row
          </Button>
        )}
      </div>
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="pb-2 pr-2 font-medium">Market</th>
                <th className="pb-2 pr-2 font-medium">Setup Type</th>
                <th className="pb-2 pr-2 font-medium">Trigger Condition</th>
                <th className="pb-2 pr-2 font-medium">HTF Support</th>
                <th className="pb-2 pr-2 font-medium">HTF Resistance</th>
                {!readOnly && <th className="pb-2 w-10"></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b">
                  {fields.map((field) => (
                    <td key={field} className="py-1 pr-2">
                      {readOnly ? (
                        <span className="text-xs">{row[field] || "—"}</span>
                      ) : (
                        <Input
                          value={row[field]}
                          onChange={(e) => updateRow(row.id, field, e.target.value)}
                          className="h-8 text-xs"
                        />
                      )}
                    </td>
                  ))}
                  {!readOnly && (
                    <td className="py-1">
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeRow(row.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">No setups added yet.</p>
      )}
    </div>
  );
}
