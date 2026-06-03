"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, X } from "lucide-react";

interface MainDriversTableProps {
  value: string | null;
  onChange: (value: string) => void;
  readOnly?: boolean;
}

interface DriverEntry {
  text: string;
  category: string;
}

const CATEGORY_OPTIONS = [
  "Macro",
  "Geopolitical",
  "Data",
  "Central Bank",
  "Sentiment",
  "Technical",
  "Other",
];

function parseDrivers(raw: string | null): DriverEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // New format: DriverEntry[]
      if (typeof parsed[0] === "object" && "text" in parsed[0]) {
        return parsed as DriverEntry[];
      }
      // Simple string array
      if (typeof parsed[0] === "string") {
        return parsed.map((t: string) => ({ text: t, category: "" }));
      }
    }
  } catch {
    // HTML content from old rich textarea - extract text
    if (raw.includes("<")) {
      const lines = raw
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/?(p|li|div|h[1-3])[^>]*>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .split("\n")
        .map((l) => l.replace(/^[\s\-\u2022\u2013\u2014]+/, "").trim())
        .filter(Boolean);
      return lines.map((t) => ({ text: t, category: "" }));
    }
  }
  return [];
}

export function MainDriversTable({ value, onChange, readOnly }: MainDriversTableProps) {
  const drivers = parseDrivers(value);
  const [editingCategory, setEditingCategory] = useState<number | null>(null);

  const save = (updated: DriverEntry[]) => {
    onChange(JSON.stringify(updated));
  };

  const addDriver = () => {
    save([...drivers, { text: "", category: "" }]);
  };

  const removeDriver = (i: number) => {
    save(drivers.filter((_, idx) => idx !== i));
  };

  const updateDriver = (i: number, updates: Partial<DriverEntry>) => {
    const updated = [...drivers];
    updated[i] = { ...updated[i], ...updates };
    save(updated);
  };

  if (readOnly) {
    if (drivers.length === 0) {
      return <p className="text-sm text-muted-foreground italic">No drivers added.</p>;
    }
    return (
      <div className="border border-border rounded-md overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/60 border-b border-border text-xs font-bold uppercase tracking-wide text-left">
              <th className="px-3 py-2 w-8">#</th>
              <th className="px-2 py-2 w-24">Category</th>
              <th className="px-2 py-2">Driver</th>
            </tr>
          </thead>
          <tbody>
            {drivers.map((d, i) => (
              <tr key={i} className="border-b border-border last:border-b-0">
                <td className="px-3 py-2 text-xs text-muted-foreground font-mono">{i + 1}</td>
                <td className="px-2 py-2">
                  {d.category ? (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">
                      {d.category}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-2 py-2">{d.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="border border-border rounded-md overflow-visible">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-muted/60 border-b border-border text-xs font-bold uppercase tracking-wide text-left">
              <th className="px-3 py-2 w-8 rounded-tl-md">#</th>
              <th className="px-2 py-2 w-28">Category</th>
              <th className="px-2 py-2">Driver</th>
              <th className="px-2 py-2 w-10 rounded-tr-md"></th>
            </tr>
          </thead>
          <tbody>
            {drivers.map((d, i) => (
              <tr key={i} className="border-b border-border last:border-b-0 group">
                <td className="px-3 py-1.5 text-xs text-muted-foreground font-mono">{i + 1}</td>
                <td className="px-2 py-1.5 relative">
                  {editingCategory === i ? (
                    <div className="absolute z-10 top-full left-0 mt-1 bg-popover border border-border rounded-md shadow-lg py-1 min-w-[120px]">
                      {CATEGORY_OPTIONS.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          className="block w-full text-left px-3 py-1 text-xs hover:bg-muted transition-colors"
                          onClick={() => {
                            updateDriver(i, { category: cat });
                            setEditingCategory(null);
                          }}
                        >
                          {cat}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="block w-full text-left px-3 py-1 text-xs text-muted-foreground hover:bg-muted transition-colors"
                        onClick={() => {
                          updateDriver(i, { category: "" });
                          setEditingCategory(null);
                        }}
                      >
                        Clear
                      </button>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="text-xs px-1.5 py-0.5 rounded border border-dashed border-border hover:bg-muted transition-colors"
                    onClick={() => setEditingCategory(editingCategory === i ? null : i)}
                  >
                    {d.category || <span className="text-muted-foreground">tag</span>}
                  </button>
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={d.text}
                    onChange={(e) => updateDriver(i, { text: e.target.value })}
                    className="h-7 text-sm border-0 shadow-none focus-visible:ring-0 px-0"
                    placeholder="Describe the market driver..."
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => removeDriver(i)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </td>
              </tr>
            ))}
            {drivers.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-4 text-center text-sm text-muted-foreground italic">
                  No drivers yet. Click &quot;Add&quot; to start.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={addDriver}>
        <Plus className="mr-1 h-3 w-3" /> Add Driver
      </Button>
    </div>
  );
}
