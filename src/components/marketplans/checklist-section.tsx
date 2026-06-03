"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CheckCheck, Plus, X } from "lucide-react";
import type { ChecklistCategoryData } from "@/lib/playbook-defaults";

interface ChecklistSectionProps {
  title: string;
  data: ChecklistCategoryData;
  onChange: (data: ChecklistCategoryData) => void;
  readOnly?: boolean;
  editing?: boolean;
}

export function ChecklistSection({ title, data, onChange, readOnly, editing }: ChecklistSectionProps) {
  const toggleItem = (index: number) => {
    const newItems = [...data.items];
    newItems[index] = { ...newItems[index], checked: !newItems[index].checked };
    onChange({ ...data, items: newItems });
  };

  const renameItem = (index: number, label: string) => {
    const newItems = [...data.items];
    newItems[index] = { ...newItems[index], label };
    onChange({ ...data, items: newItems });
  };

  const removeItem = (index: number) => {
    onChange({ ...data, items: data.items.filter((_, i) => i !== index) });
  };

  const addItem = () => {
    onChange({ ...data, items: [...data.items, { label: "", checked: false }] });
  };

  const setComment = (comment: string) => {
    onChange({ ...data, comment });
  };

  return (
    <div className="border border-border rounded-md overflow-hidden">
      {/* Table layout: items on left, comment on right */}
      <div className="grid grid-cols-[1fr_auto_1fr]">
        {/* Header row */}
        <div className="bg-muted/50 px-3 py-2 border-b border-border">
          <span className="text-xs font-bold uppercase tracking-wide">{title}</span>
        </div>
        <div className="bg-muted/50 px-3 py-2 border-b border-l border-border text-center flex items-center justify-center gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide">Y/N</span>
          {!readOnly && (
            <button
              onClick={() => {
                const allChecked = data.items.every((i) => i.checked);
                onChange({ ...data, items: data.items.map((i) => ({ ...i, checked: !allChecked })) });
              }}
              className="text-muted-foreground hover:text-foreground"
              title={data.items.every((i) => i.checked) ? "Uncheck all" : "Check all"}
            >
              <CheckCheck className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="bg-muted/50 px-3 py-2 border-b border-l border-border">
          <span className="text-xs font-bold uppercase tracking-wide">Comment</span>
        </div>

        {/* Items rows + comment spanning all rows */}
        <div className="col-span-2">
          {data.items.map((item, i) => (
            <div
              key={i}
              className="flex items-center border-b border-border last:border-b-0"
            >
              {/* Label */}
              <div className="flex-1 px-3 py-1.5 flex items-center gap-2 min-h-[36px]">
                {editing ? (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeItem(i)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                    <Input
                      value={item.label}
                      onChange={(e) => renameItem(i, e.target.value)}
                      className="h-7 text-sm border-dashed"
                      placeholder="Item label..."
                    />
                  </>
                ) : (
                  <span className="text-sm font-medium">{item.label}</span>
                )}
              </div>
              {/* Checkbox */}
              <div className="w-12 flex items-center justify-center border-l border-border px-2 py-1.5">
                <Checkbox
                  checked={item.checked}
                  onCheckedChange={() => toggleItem(i)}
                  disabled={readOnly}
                />
              </div>
            </div>
          ))}

          {/* Add row button in edit mode */}
          {editing && (
            <div className="border-b border-border last:border-b-0">
              <Button
                variant="ghost"
                size="sm"
                className="w-full h-8 text-xs text-muted-foreground hover:text-foreground rounded-none"
                onClick={addItem}
              >
                <Plus className="h-3 w-3 mr-1" />
                Add row
              </Button>
            </div>
          )}
        </div>

        {/* Comment area spanning all item rows */}
        <div className="border-l border-border row-start-2 row-end-3 col-start-3">
          {readOnly ? (
            <div className="p-3 text-sm text-muted-foreground min-h-full">
              {data.comment || <span className="italic">-</span>}
            </div>
          ) : (
            <Textarea
              value={data.comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Notes for this section..."
              className="border-0 rounded-none min-h-full resize-none text-sm focus-visible:ring-0 focus-visible:ring-offset-0"
              rows={Math.max(data.items.length + (editing ? 1 : 0), 3)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
