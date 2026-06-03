"use client";

import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { CalendarIcon, TrendingUp, TrendingDown, Minus, Image as ImageIcon, X, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ObservationImage {
  id: string;
  path: string;
  type: string;
}

const observationSchema = z.object({
  date: z.date(),
  ticker: z.string().optional(),
  description: z.string().min(1, "Description is required"),
  expectedOutcome: z.enum(["bullish", "bearish", "neutral"]),
  result: z.enum(["played_out", "did_not_play", "unclear"]).optional(),
  notesBefore: z.string().optional(),
  notesAfter: z.string().optional(),
});

type ObservationFormValues = z.infer<typeof observationSchema>;

interface ObservationFormProps {
  categoryId: string;
  initialData?: ObservationFormValues & { id: string; images?: ObservationImage[] };
  onSuccess?: () => void;
}

export function ObservationForm({
  categoryId,
  initialData,
  onSuccess,
}: ObservationFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [images, setImages] = useState<ObservationImage[]>(initialData?.images || []);
  const [pendingImages, setPendingImages] = useState<{ file: File; type: string; preview: string }[]>([]);
  const [selectedImageType, setSelectedImageType] = useState<string>("before");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<ObservationFormValues>({
    resolver: zodResolver(observationSchema),
    defaultValues: initialData || {
      date: new Date(),
      ticker: "",
      description: "",
      expectedOutcome: "bullish",
      notesBefore: "",
      notesAfter: "",
    },
  });

  // Handle file selection
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files) return;

    const newPendingImages = Array.from(files).map((file) => ({
      file,
      type: selectedImageType,
      preview: URL.createObjectURL(file),
    }));

    setPendingImages((prev) => [...prev, ...newPendingImages]);
    e.target.value = "";
  }

  // Remove pending image
  function removePendingImage(index: number) {
    setPendingImages((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  // Delete saved image
  async function deleteImage(imageId: string) {
    if (!initialData?.id) return;

    try {
      const response = await fetch(
        `/api/observations/${initialData.id}/images?imageId=${imageId}`,
        { method: "DELETE" }
      );

      if (response.ok) {
        setImages((prev) => prev.filter((img) => img.id !== imageId));
        toast.success("Image deleted");
      }
    } catch (error) {
      console.error("Error deleting image:", error);
      toast.error("Failed to delete image");
    }
  }

  // Upload pending images
  async function uploadPendingImages(observationId: string) {
    const uploadedImages: ObservationImage[] = [];

    for (const pending of pendingImages) {
      const formData = new FormData();
      formData.append("file", pending.file);
      formData.append("type", pending.type);

      try {
        const response = await fetch(`/api/observations/${observationId}/images`, {
          method: "POST",
          body: formData,
        });

        if (response.ok) {
          const image = await response.json();
          uploadedImages.push(image);
        }
      } catch (error) {
        console.error("Error uploading image:", error);
      }
    }

    // Clear pending images
    pendingImages.forEach((p) => URL.revokeObjectURL(p.preview));
    setPendingImages([]);

    return uploadedImages;
  }

  async function onSubmit(data: ObservationFormValues) {
    setIsLoading(true);

    try {
      const payload = {
        ...data,
        categoryId,
      };

      const url = initialData?.id
        ? `/api/observations/${initialData.id}`
        : "/api/observations";
      const method = initialData?.id ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const savedObservation = await response.json();

        // Upload pending images
        if (pendingImages.length > 0) {
          await uploadPendingImages(savedObservation.id);
        }

        toast.success(
          initialData?.id
            ? "Observation updated successfully"
            : "Observation added successfully"
        );
        if (onSuccess) {
          onSuccess();
        }
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to save observation");
      }
    } catch (error) {
      console.error("Error saving observation:", error);
      toast.error("Failed to save observation");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Date & Time *</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !form.watch("date") && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {form.watch("date") ? (
                  format(form.watch("date"), "PPP")
                ) : (
                  <span>Pick a date</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={form.watch("date")}
                onSelect={(date) => date && form.setValue("date", date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ticker">Ticker (optional)</Label>
          <Input
            id="ticker"
            placeholder="BTC, ETH, ES..."
            {...form.register("ticker")}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Observation *</Label>
        <Textarea
          id="description"
          placeholder="Describe what you observed..."
          className="min-h-[100px]"
          {...form.register("description")}
        />
        {form.formState.errors.description && (
          <p className="text-sm text-destructive">
            {form.formState.errors.description.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label>Expected Outcome *</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={
              form.watch("expectedOutcome") === "bullish" ? "default" : "outline"
            }
            className={cn(
              "flex-1",
              form.watch("expectedOutcome") === "bullish" &&
                "bg-profit hover:bg-profit/90"
            )}
            onClick={() => form.setValue("expectedOutcome", "bullish")}
          >
            <TrendingUp className="mr-2 h-4 w-4" />
            Bullish
          </Button>
          <Button
            type="button"
            variant={
              form.watch("expectedOutcome") === "bearish" ? "default" : "outline"
            }
            className={cn(
              "flex-1",
              form.watch("expectedOutcome") === "bearish" &&
                "bg-loss hover:bg-loss/90"
            )}
            onClick={() => form.setValue("expectedOutcome", "bearish")}
          >
            <TrendingDown className="mr-2 h-4 w-4" />
            Bearish
          </Button>
          <Button
            type="button"
            variant={
              form.watch("expectedOutcome") === "neutral" ? "default" : "outline"
            }
            className="flex-1"
            onClick={() => form.setValue("expectedOutcome", "neutral")}
          >
            <Minus className="mr-2 h-4 w-4" />
            Neutral
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Result (optional)</Label>
        <Select
          value={form.watch("result") || ""}
          onValueChange={(value) =>
            form.setValue(
              "result",
              value as "played_out" | "did_not_play" | "unclear" | undefined
            )
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Select result when known" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="played_out">Played Out</SelectItem>
            <SelectItem value="did_not_play">Did Not Play Out</SelectItem>
            <SelectItem value="unclear">Unclear / Neutral</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Before/After Notes and Screenshots */}
      <div className="grid grid-cols-2 gap-4">
        {/* Before Column */}
        <div className="space-y-3">
          <p className="text-sm font-medium text-blue-500 uppercase tracking-wide">Before</p>
          <div className="space-y-2">
            <Label htmlFor="notesBefore" className="text-xs text-muted-foreground">Notes</Label>
            <Textarea
              id="notesBefore"
              placeholder="Context, setup, expectations..."
              className="min-h-[80px]"
              {...form.register("notesBefore")}
            />
          </div>
        </div>

        {/* After Column */}
        <div className="space-y-3">
          <p className="text-sm font-medium text-profit uppercase tracking-wide">After</p>
          <div className="space-y-2">
            <Label htmlFor="notesAfter" className="text-xs text-muted-foreground">Notes</Label>
            <Textarea
              id="notesAfter"
              placeholder="Result analysis, lessons learned..."
              className="min-h-[80px]"
              {...form.register("notesAfter")}
            />
          </div>
        </div>
      </div>

      {/* Screenshots */}
      <div className="space-y-4">
        <Label className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4" />
          Screenshots
        </Label>

        {/* Existing Images (edit mode) */}
        {images.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Saved Images</p>
            <div className="grid grid-cols-2 gap-4">
              {images.map((image) => (
                <div key={image.id} className="relative group">
                  <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                    <img
                      src={image.path}
                      alt="Observation screenshot"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "absolute bottom-2 left-2 text-xs",
                      image.type === "before" && "bg-blue-500/20 text-blue-500",
                      image.type === "after" && "bg-profit/20 text-profit"
                    )}
                  >
                    {image.type === "before" ? "Before" : "After"}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => deleteImage(image.id)}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-loss/90 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pending Images (new uploads) */}
        {pendingImages.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">New Images</p>
            <div className="grid grid-cols-2 gap-4">
              {pendingImages.map((pending, index) => (
                <div key={index} className="relative group">
                  <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                    <img
                      src={pending.preview}
                      alt="Pending upload"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <Select
                    value={pending.type}
                    onValueChange={(value) => {
                      setPendingImages((prev) =>
                        prev.map((p, i) =>
                          i === index ? { ...p, type: value } : p
                        )
                      );
                    }}
                  >
                    <SelectTrigger className="absolute bottom-2 left-2 w-20 h-7 text-xs bg-background/90">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="before">Before</SelectItem>
                      <SelectItem value="after">After</SelectItem>
                    </SelectContent>
                  </Select>
                  <button
                    type="button"
                    onClick={() => removePendingImage(index)}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-loss/90 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload Buttons */}
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedImageType("before");
                fileInputRef.current?.click();
              }}
              className="flex-1"
            >
              <span className="w-2 h-2 rounded-full bg-blue-500 mr-2"></span>
              Before
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedImageType("after");
                fileInputRef.current?.click();
              }}
              className="flex-1"
            >
              <span className="w-2 h-2 rounded-full bg-profit mr-2"></span>
              After
            </Button>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="submit" disabled={isLoading}>
          {isLoading
            ? "Saving..."
            : initialData?.id
            ? "Update Observation"
            : "Add Observation"}
        </Button>
      </div>
    </form>
  );
}
