"use client";

import { useState, useEffect, useCallback } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { cn } from "@/lib/utils";

interface LightboxImage {
  id: string;
  path: string;
  type: string;
}

interface ObservationLightboxProps {
  images: LightboxImage[];
  startIndex: number;
  onClose: () => void;
}

export function ObservationLightbox({ images, startIndex, onClose }: ObservationLightboxProps) {
  const [index, setIndex] = useState(startIndex);

  useEffect(() => { setIndex(startIndex); }, [startIndex]);

  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setIndex((i) => Math.min(images.length - 1, i + 1)), [images.length]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next]);

  const current = images[index];

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-none w-screen h-screen p-0 bg-black/95 border-none m-0 rounded-none flex items-center justify-center [&>button]:hidden">
        <VisuallyHidden><DialogTitle>Image viewer</DialogTitle></VisuallyHidden>

        <Button variant="ghost" size="icon" className="absolute top-4 right-4 z-50 text-white hover:bg-white/20" onClick={onClose}>
          <X className="h-6 w-6" />
        </Button>

        {images.length > 1 && (
          <>
            <Button variant="ghost" size="icon" className="absolute left-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 disabled:opacity-30" onClick={prev} disabled={index === 0}>
              <ChevronLeft className="h-8 w-8" />
            </Button>
            <Button variant="ghost" size="icon" className="absolute right-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 disabled:opacity-30" onClick={next} disabled={index === images.length - 1}>
              <ChevronRight className="h-8 w-8" />
            </Button>
          </>
        )}

        {current && (
          <div className="flex flex-col items-center gap-4">
            <div className={cn(
              "px-5 py-2 rounded-full text-sm font-medium",
              current.type === "before" ? "bg-blue-500/70 text-white" : "bg-profit/70 text-white"
            )}>
              {current.type === "before" ? "Before" : "After"}
              {images.length > 1 && <span className="text-white/70 ml-3">{index + 1} / {images.length}</span>}
            </div>
            <div className="relative rounded-xl overflow-hidden border border-white/10 shadow-2xl">
              <img
                src={current.path}
                alt={current.type}
                className="max-w-[calc(100vw-140px)] max-h-[calc(100vh-140px)] object-contain"
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
