"use client";

import { useState } from "react";
import Image from "next/image";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { cn } from "@/lib/utils";

interface TradeImage {
  id: string;
  path: string;
  type: string;
  timeframe?: string | null;
}

interface ImageLightboxProps {
  images: TradeImage[];
}

export function ImageLightbox({ images }: ImageLightboxProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const isOpen = selectedIndex !== null;
  const currentImage = selectedIndex !== null ? images[selectedIndex] : null;

  const openLightbox = (index: number) => {
    setSelectedIndex(index);
  };

  const closeLightbox = () => {
    setSelectedIndex(null);
  };

  const goToPrevious = () => {
    if (selectedIndex !== null && selectedIndex > 0) {
      setSelectedIndex(selectedIndex - 1);
    }
  };

  const goToNext = () => {
    if (selectedIndex !== null && selectedIndex < images.length - 1) {
      setSelectedIndex(selectedIndex + 1);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      goToPrevious();
    } else if (e.key === "ArrowRight") {
      goToNext();
    } else if (e.key === "Escape") {
      closeLightbox();
    }
  };

  return (
    <>
      {/* Thumbnail Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {images.map((image, index) => (
          <button
            key={image.id}
            onClick={() => openLightbox(index)}
            className="relative aspect-video rounded-lg overflow-hidden bg-muted group cursor-pointer"
          >
            <Image
              src={image.path}
              alt={`Trade screenshot - ${image.type}`}
              fill
              className="object-cover group-hover:scale-105 transition-transform"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
            <Badge
              variant="secondary"
              className={cn(
                "absolute top-2 right-2 text-xs font-medium backdrop-blur-sm",
                image.type === "before" && "bg-blue-500/70 text-white",
                image.type === "during" && "bg-yellow-500/70 text-white",
                image.type === "after" && "bg-green-500/70 text-white"
              )}
            >
              {image.type}
            </Badge>
            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="bg-black/50 text-white px-3 py-1 rounded-full text-sm">
                Click to enlarge
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox Dialog */}
      <Dialog open={isOpen} onOpenChange={(open) => !open && closeLightbox()}>
        <DialogContent
          className="max-w-none w-screen h-screen p-0 bg-black/95 border-none m-0 rounded-none flex items-center justify-center [&>button]:hidden"
          onKeyDown={handleKeyDown}
        >
          <VisuallyHidden>
            <DialogTitle>Screenshot viewer</DialogTitle>
          </VisuallyHidden>

          {/* Close button */}
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 right-4 z-50 text-white hover:bg-white/20"
            onClick={closeLightbox}
          >
            <X className="h-6 w-6" />
          </Button>

          {/* Navigation buttons */}
          {images.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 disabled:opacity-30"
                onClick={goToPrevious}
                disabled={selectedIndex === 0}
              >
                <ChevronLeft className="h-8 w-8" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 disabled:opacity-30"
                onClick={goToNext}
                disabled={selectedIndex === images.length - 1}
              >
                <ChevronRight className="h-8 w-8" />
              </Button>
            </>
          )}

          {/* Image Container with Frame */}
          {currentImage && (
            <div className="flex flex-col items-center gap-4">
              {/* Header with type badge */}
              <div
                className={cn(
                  "px-5 py-2 rounded-full backdrop-blur-sm",
                  currentImage.type === "before" && "bg-blue-500/70 text-white",
                  currentImage.type === "during" && "bg-yellow-500/70 text-white",
                  currentImage.type === "after" && "bg-green-500/70 text-white"
                )}
              >
                <span className="text-sm font-medium capitalize">{currentImage.type}</span>
                {images.length > 1 && (
                  <span className="text-white/70 ml-3 text-sm">
                    {(selectedIndex ?? 0) + 1} / {images.length}
                  </span>
                )}
              </div>

              {/* Image with smooth border */}
              <div className="relative rounded-xl overflow-hidden border border-white/10 shadow-2xl">
                <img
                  src={currentImage.path}
                  alt={`Trade screenshot - ${currentImage.type}`}
                  className="max-w-[calc(100vw-140px)] max-h-[calc(100vh-140px)] object-contain"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
