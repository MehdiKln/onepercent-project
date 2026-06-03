"use client";

import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHyperliquid } from "@/contexts/hyperliquid-context";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function HyperliquidPrivacyToggle() {
  const { isPrivateMode, togglePrivateMode } = useHyperliquid();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            onClick={togglePrivateMode}
            className="h-8 w-8"
          >
            {isPrivateMode ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{isPrivateMode ? "Show values" : "Hide values"}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
