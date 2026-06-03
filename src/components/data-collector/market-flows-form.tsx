"use client";

import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  CalendarIcon, TrendingUp, TrendingDown, Minus,
  Image as ImageIcon, X, Trash2, Plus, Tag,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import {
  PREDEFINED_SIGNAL_TYPES, PREDEFINED_TAGS,
  type CustomSignalType,
} from "@/types";

const OUTCOME_TO_RESULT: Record<string, string> = {
  immediate: "played_out",
  delayed: "played_out",
  partial: "unclear",
  faded: "did_not_play",
  unclear: "unclear",
};

const OUTCOME_LABELS: Record<string, string> = {
  immediate: "Immediate Follow-through",
  delayed: "Delayed (played out)",
  partial: "Partial",
  faded: "Faded / Failed",
  unclear: "Unclear / Still Open",
};

const SESSION_LABELS: Record<string, string> = {
  asia: "Asia",
  london: "London",
  ny: "New York",
  overnight: "Overnight",
  all_day: "All Day",
};

const TREND_LABELS: Record<string, string> = {
  with_trend: "With Trend",
  counter_trend: "Counter-Trend",
  range: "Range / Sideways",
};

interface ObservationImage {
  id: string;
  path: string;
  type: string;
}

// signalDetail is managed as local state (not Zod) to avoid z.record() issues
const formSchema = z.object({
  date: z.date(),
  ticker: z.string().optional(),
  signalType: z.string().min(1, "Signal type is required"),
  expectedOutcome: z.enum(["bullish", "bearish", "neutral"]),
  session: z.string().optional(),
  trendContext: z.string().optional(),
  description: z.string().optional(),
  notesBefore: z.string().optional(),
  outcomeDetail: z.string().optional(),
  movePercent: z.string().optional(),
  notesAfter: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface MarketFlowsFormProps {
  categoryId: string;
  initialData?: Omit<FormValues, "signalType"> & {
    id: string;
    signalType: string;
    images?: ObservationImage[];
    tags?: string[];
    signalDetailRaw?: string;
  };
  onSuccess?: () => void;
}

export function MarketFlowsForm({ categoryId, initialData, onSuccess }: MarketFlowsFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [images, setImages] = useState<ObservationImage[]>(initialData?.images || []);
  const [pendingImages, setPendingImages] = useState<{ file: File; type: string; preview: string }[]>([]);
  const [selectedImageType, setSelectedImageType] = useState("before");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Signal detail managed outside Zod schema to avoid z.record() issues
  const [signalDetail, setSignalDetail] = useState<Record<string, string>>(() => {
    if (initialData?.signalDetailRaw) {
      try { return JSON.parse(initialData.signalDetailRaw); } catch { return {}; }
    }
    return {};
  });

  const [selectedTags, setSelectedTags] = useState<string[]>(initialData?.tags || []);
  const [customTagInput, setCustomTagInput] = useState("");
  const [customSignalTypes, setCustomSignalTypes] = useState<CustomSignalType[]>([]);
  const [newSignalTypeInput, setNewSignalTypeInput] = useState("");
  const [showAddSignalType, setShowAddSignalType] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      date: new Date(),
      ticker: "",
      signalType: "",
      expectedOutcome: "bullish",
      session: "",
      trendContext: "",
      description: "",
      notesBefore: "",
      outcomeDetail: "",
      movePercent: "",
      notesAfter: "",
      ...(initialData ? {
        date: initialData.date,
        ticker: initialData.ticker ?? "",
        signalType: initialData.signalType ?? "",
        expectedOutcome: initialData.expectedOutcome ?? "bullish",
        session: initialData.session ?? "",
        trendContext: initialData.trendContext ?? "",
        description: initialData.description ?? "",
        notesBefore: initialData.notesBefore ?? "",
        outcomeDetail: initialData.outcomeDetail ?? "",
        movePercent: initialData.movePercent ?? "",
        notesAfter: initialData.notesAfter ?? "",
      } : {}),
    },
  });

  const signalType = form.watch("signalType");
  const signalDetailFields = PREDEFINED_SIGNAL_TYPES[signalType] || [];

  useEffect(() => {
    fetch("/api/signal-types?categorySlug=market-flows")
      .then((r) => r.json())
      .then(setCustomSignalTypes)
      .catch(() => {});
  }, []);

  const allSignalTypes = [
    ...Object.keys(PREDEFINED_SIGNAL_TYPES),
    ...customSignalTypes.map((c) => c.name),
  ];

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function addCustomTag(e: React.KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "Enter" || e.key === ",") && customTagInput.trim()) {
      e.preventDefault();
      const tag = customTagInput.trim().replace(/,$/, "");
      if (tag && !selectedTags.includes(tag)) setSelectedTags((prev) => [...prev, tag]);
      setCustomTagInput("");
    }
  }

  async function addCustomSignalType() {
    if (!newSignalTypeInput.trim()) return;
    try {
      const res = await fetch("/api/signal-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categorySlug: "market-flows", name: newSignalTypeInput.trim() }),
      });
      if (res.ok) {
        const created = await res.json();
        setCustomSignalTypes((prev) => [...prev, created]);
        form.setValue("signalType", created.name);
        setNewSignalTypeInput("");
        setShowAddSignalType(false);
        toast.success("Signal type added");
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to add signal type");
      }
    } catch {
      toast.error("Failed to add signal type");
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files) return;
    const newPending = Array.from(files).map((file) => ({
      file,
      type: selectedImageType,
      preview: URL.createObjectURL(file),
    }));
    setPendingImages((prev) => [...prev, ...newPending]);
    e.target.value = "";
  }

  function removePendingImage(index: number) {
    setPendingImages((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function deleteImage(imageId: string) {
    if (!initialData?.id) return;
    const res = await fetch(`/api/observations/${initialData.id}/images?imageId=${imageId}`, { method: "DELETE" });
    if (res.ok) {
      setImages((prev) => prev.filter((img) => img.id !== imageId));
      toast.success("Image deleted");
    }
  }

  async function uploadPendingImages(observationId: string) {
    for (const pending of pendingImages) {
      const fd = new FormData();
      fd.append("file", pending.file);
      fd.append("type", pending.type);
      await fetch(`/api/observations/${observationId}/images`, { method: "POST", body: fd });
    }
    pendingImages.forEach((p) => URL.revokeObjectURL(p.preview));
    setPendingImages([]);
  }

  async function onSubmit(data: FormValues) {
    setIsLoading(true);
    try {
      const result = data.outcomeDetail ? OUTCOME_TO_RESULT[data.outcomeDetail] : undefined;

      const payload = {
        categoryId,
        date: data.date,
        ticker: data.ticker || null,
        description: data.description || `${data.signalType} signal observed`,
        expectedOutcome: data.expectedOutcome,
        result: result || null,
        notesBefore: data.notesBefore || null,
        notesAfter: data.notesAfter || null,
        signalType: data.signalType,
        signalDetail: Object.keys(signalDetail).length > 0 ? JSON.stringify(signalDetail) : null,
        session: data.session || null,
        trendContext: data.trendContext || null,
        tags: selectedTags.length > 0 ? JSON.stringify(selectedTags) : null,
        movePercent: data.movePercent ? parseFloat(data.movePercent) : null,
        outcomeDetail: data.outcomeDetail || null,
      };

      const url = initialData?.id ? `/api/observations/${initialData.id}` : "/api/observations";
      const method = initialData?.id ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const saved = await res.json();
        if (pendingImages.length > 0) await uploadPendingImages(saved.id);
        toast.success(initialData?.id ? "Observation updated" : "Observation added");
        onSuccess?.();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to save");
      }
    } catch {
      toast.error("Failed to save observation");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      {/* Date + Asset */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Date & Time *</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={cn("w-full justify-start text-left font-normal", !form.watch("date") && "text-muted-foreground")}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {form.watch("date") ? format(form.watch("date"), "PPP") : "Pick a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={form.watch("date")}
                onSelect={(d) => d && form.setValue("date", d)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>
        <div className="space-y-2">
          <Label htmlFor="ticker">Asset (optional)</Label>
          <Input id="ticker" placeholder="BTC, ETH, SOL..." {...form.register("ticker")} />
        </div>
      </div>

      {/* Signal Type */}
      <div className="space-y-2">
        <Label>Signal Type *</Label>
        <div className="flex gap-2">
          <Select
            value={form.watch("signalType")}
            onValueChange={(v) => {
              form.setValue("signalType", v, { shouldValidate: true });
              setSignalDetail({});
            }}
          >
            <SelectTrigger className="flex-1">
              <SelectValue placeholder="Select signal type..." />
            </SelectTrigger>
            <SelectContent>
              {allSignalTypes.map((st) => (
                <SelectItem key={st} value={st}>{st}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setShowAddSignalType(!showAddSignalType)}
            title="Add custom signal type"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {form.formState.errors.signalType && (
          <p className="text-sm text-destructive">{form.formState.errors.signalType.message}</p>
        )}
        {showAddSignalType && (
          <div className="flex gap-2">
            <Input
              placeholder="e.g. Funding Rate Spike"
              value={newSignalTypeInput}
              onChange={(e) => setNewSignalTypeInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomSignalType(); } }}
            />
            <Button type="button" size="sm" onClick={addCustomSignalType}>Add</Button>
          </div>
        )}
      </div>

      {/* Signal Detail (dynamic per type) */}
      {signalDetailFields.length > 0 && (
        <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-muted/40 border border-border">
          {signalDetailFields.map((field) => (
            <div key={field.key} className="space-y-1">
              <Label className="text-xs text-muted-foreground">{field.label}</Label>
              {field.type === "select" ? (
                <Select
                  value={signalDetail[field.key] || ""}
                  onValueChange={(v) => setSignalDetail((prev) => ({ ...prev, [field.key]: v }))}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder={`Select...`} />
                  </SelectTrigger>
                  <SelectContent>
                    {field.options?.map((opt) => (
                      <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="h-8 text-sm"
                  placeholder={field.label}
                  value={signalDetail[field.key] || ""}
                  onChange={(e) => setSignalDetail((prev) => ({ ...prev, [field.key]: e.target.value }))}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Direction */}
      <div className="space-y-2">
        <Label>Direction *</Label>
        <div className="flex gap-2">
          {(["bullish", "bearish", "neutral"] as const).map((o) => (
            <Button
              key={o}
              type="button"
              variant={form.watch("expectedOutcome") === o ? "default" : "outline"}
              className={cn(
                "flex-1",
                form.watch("expectedOutcome") === o && o === "bullish" && "bg-profit hover:bg-profit/90",
                form.watch("expectedOutcome") === o && o === "bearish" && "bg-loss hover:bg-loss/90",
              )}
              onClick={() => form.setValue("expectedOutcome", o)}
            >
              {o === "bullish" && <TrendingUp className="mr-2 h-4 w-4" />}
              {o === "bearish" && <TrendingDown className="mr-2 h-4 w-4" />}
              {o === "neutral" && <Minus className="mr-2 h-4 w-4" />}
              {o.charAt(0).toUpperCase() + o.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {/* Session + Trend Context */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Session (optional)</Label>
          <Select value={form.watch("session") || ""} onValueChange={(v) => form.setValue("session", v)}>
            <SelectTrigger><SelectValue placeholder="Select session..." /></SelectTrigger>
            <SelectContent>
              {Object.entries(SESSION_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Trend Context (optional)</Label>
          <Select value={form.watch("trendContext") || ""} onValueChange={(v) => form.setValue("trendContext", v)}>
            <SelectTrigger><SelectValue placeholder="Select context..." /></SelectTrigger>
            <SelectContent>
              {Object.entries(TREND_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Tags */}
      <div className="space-y-2">
        <Label className="flex items-center gap-1.5">
          <Tag className="h-3.5 w-3.5" />
          Tags
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {PREDEFINED_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={cn(
                "px-2 py-0.5 rounded-full text-xs border transition-colors",
                selectedTags.includes(tag)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
              )}
            >
              {tag}
            </button>
          ))}
        </div>
        <Input
          placeholder="Add custom tag (Enter or comma)"
          value={customTagInput}
          onChange={(e) => setCustomTagInput(e.target.value)}
          onKeyDown={addCustomTag}
          className="text-sm"
        />
        {selectedTags.filter((t) => !PREDEFINED_TAGS.includes(t)).length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedTags.filter((t) => !PREDEFINED_TAGS.includes(t)).map((tag) => (
              <Badge key={tag} variant="secondary" className="gap-1 text-xs">
                {tag}
                <button type="button" onClick={() => toggleTag(tag)}><X className="h-3 w-3" /></button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Notes Before */}
      <div className="space-y-2">
        <Label htmlFor="notesBefore" className="text-blue-400">Context / Notes Before</Label>
        <Textarea
          id="notesBefore"
          placeholder="Market context, what you noticed, price level, nearby structure..."
          className="min-h-[80px]"
          {...form.register("notesBefore")}
        />
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="description">Additional Description (optional)</Label>
        <Textarea
          id="description"
          placeholder="Extra details about the observation..."
          className="min-h-[60px]"
          {...form.register("description")}
        />
      </div>

      {/* Outcome */}
      <div className="space-y-3 p-3 rounded-lg border border-border bg-muted/20">
        <p className="text-sm font-medium text-profit uppercase tracking-wide">Outcome (fill later)</p>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Result</Label>
            <Select value={form.watch("outcomeDetail") || ""} onValueChange={(v) => form.setValue("outcomeDetail", v)}>
              <SelectTrigger><SelectValue placeholder="Select outcome..." /></SelectTrigger>
              <SelectContent>
                {Object.entries(OUTCOME_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="movePercent">Move % (optional)</Label>
            <Input
              id="movePercent"
              type="number"
              step="0.01"
              placeholder="e.g. 1.5"
              {...form.register("movePercent")}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="notesAfter">Notes After</Label>
          <Textarea
            id="notesAfter"
            placeholder="What happened, how quickly, what you learned..."
            className="min-h-[70px]"
            {...form.register("notesAfter")}
          />
        </div>
      </div>

      {/* Screenshots */}
      <div className="space-y-3">
        <Label className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4" />
          Screenshots
        </Label>
        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {images.map((image) => (
              <div key={image.id} className="relative group">
                <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                  <img src={image.path} alt="Observation" className="w-full h-full object-cover" />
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
        )}
        {pendingImages.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {pendingImages.map((pending, index) => (
              <div key={index} className="relative group">
                <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                  <img src={pending.preview} alt="Pending" className="w-full h-full object-cover" />
                </div>
                <Select
                  value={pending.type}
                  onValueChange={(v) => setPendingImages((prev) => prev.map((p, i) => i === index ? { ...p, type: v } : p))}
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
        )}
        <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileSelect} className="hidden" />
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => { setSelectedImageType("before"); fileInputRef.current?.click(); }}>
            <span className="w-2 h-2 rounded-full bg-blue-500 mr-2" />Before
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => { setSelectedImageType("after"); fileInputRef.current?.click(); }}>
            <span className="w-2 h-2 rounded-full bg-profit mr-2" />After
          </Button>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving..." : initialData?.id ? "Update Observation" : "Add Observation"}
        </Button>
      </div>
    </form>
  );
}
