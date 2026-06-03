"use client";

import { ChecklistSection } from "./checklist-section";
import type { ChecklistCategoryData } from "@/lib/playbook-defaults";

interface WatchlistUpdateProps {
  data: ChecklistCategoryData;
  onChange: (data: ChecklistCategoryData) => void;
  readOnly?: boolean;
  editing?: boolean;
}

export function WatchlistUpdateSection({ data, onChange, readOnly, editing }: WatchlistUpdateProps) {
  const hasContent = data.items.some((i) => i.checked) || !!data.comment;
  if (readOnly && !editing && !hasContent) return null;

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold">Watchlist Update</h3>
      <ChecklistSection
        title="Watchlist Update"
        data={data}
        onChange={onChange}
        readOnly={readOnly}
        editing={editing}
      />
    </div>
  );
}
