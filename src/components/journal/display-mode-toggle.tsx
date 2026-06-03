"use client";

import { useDisplayMode } from "@/contexts/display-mode-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DisplayModeToggle() {
  const { displayMode, setDisplayMode } = useDisplayMode();

  return (
    <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setDisplayMode("rr")}
        className={cn(
          "h-7 px-3 text-xs font-medium transition-colors",
          displayMode === "rr"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        R:R
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setDisplayMode("pnl")}
        className={cn(
          "h-7 px-3 text-xs font-medium transition-colors",
          displayMode === "pnl"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        %
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setDisplayMode("pnlDollar")}
        className={cn(
          "h-7 px-3 text-xs font-medium transition-colors",
          displayMode === "pnlDollar"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        $
      </Button>
    </div>
  );
}
