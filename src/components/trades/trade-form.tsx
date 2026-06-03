"use client";

import { useState, useEffect, useRef } from "react";
import { SetupInfoPanel } from "@/components/trades/setup-info-panel";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { CalendarIcon, Plus, X, Upload, Image as ImageIcon, Trash2, Pencil, Info } from "lucide-react";
import { toast } from "sonner";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RichTextarea } from "@/components/ui/rich-textarea";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  EMOTIONS, SESSIONS,
  EXECUTION_ISSUES, RISK_ISSUES, MANAGEMENT_ISSUES,
  ISSUE_EMOTIONS,
  type Session, type TradeIssue, type IssueEmotion,
} from "@/types";

// Trade classification constants
const SETUP_TYPES = [
  "Extreme Fade",
  "Stop Run Reversal",
  "Failed Auction & Level Reclaim",
  "Trend Pullback",
  "Breakout from Value",
] as const;

const LOCATION_GROUPS = [
  {
    label: "Range / Structure",
    options: ["Range Low", "Range High", "Range Mid"],
  },
  {
    label: "HTF Levels",
    options: ["HTF Support", "HTF Resistance"],
  },
  {
    label: "Volume / Value",
    options: ["Value Area Low", "Value Area High", "POC"],
  },
  {
    label: "VWAP",
    options: ["VWAP", "Daily VWAP", "Weekly VWAP", "Previous Weekly VWAP", "Previous Monthly VWAP"],
  },
  {
    label: "Session Levels",
    options: ["Daily High/Low", "Weekly High/Low", "Monday High/Low", "Previous Day High", "Previous Day Low", "Previous Week High", "Previous Week Low"],
  },
  {
    label: "Market Profile",
    options: ["TPO VAH", "TPO VAL", "TPO POC", "Settlement", "Poor High", "Poor Low", "Weak High", "Weak Low", "Bad High", "Bad Low"],
  },
  {
    label: "CME",
    options: ["CME Settlement", "RTH TPO VAH", "RTH TPO VAL", "RTH TPO POC"],
  },
  {
    label: "Imbalances",
    options: ["Single Prints", "FVG", "CME Gap"],
  },
  {
    label: "Other",
    options: ["Fibonacci Level", "Swing High", "Swing Low"],
  },
] as const;

const FIB_LEVELS = ["0.5", "0.618", "0.66", "0.75", "0.786", "0.886", "1.25"] as const;

const TRIGGER_GROUPS = [
  {
    label: "Structure",
    triggers: ["Swing Fail Pattern (SFP)", "Failed Auction", "3 Drives", "Kimba Crown", "Trident", "Micro Structure Break", "Level Reclaim", "Breakout"],
  },
  {
    label: "Orderflow",
    triggers: ["Absorption", "Exhaustion", "Delta Divergence", "CVD Divergence", "Volume Spike", "Open Interest"],
  },
  {
    label: "Confluence",
    triggers: ["RSI Divergence", "CVD Divergence", "Fibonacci Level", "RTH Gap", "VWAP Reaction", "HTF Level Confluence", "S&P Correlation"],
  },
] as const;

// Format a Date to local datetime string for datetime-local input (YYYY-MM-DDTHH:MM)
function toLocalDatetimeString(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Helper to handle empty number inputs (NaN becomes undefined)
const optionalNumber = z.preprocess(
  (val) => (val === "" || val === null || Number.isNaN(val) ? undefined : val),
  z.number().positive().optional()
);

const optionalNumberAllowNegative = z.preprocess(
  (val) => (val === "" || val === null || Number.isNaN(val) ? undefined : val),
  z.number().optional()
);

const tradeFormSchema = z.object({
  ticker: z.string().min(1, "Ticker is required"),
  date: z.date(),
  setupId: z.string().optional(),
  session: z.enum(["RTH", "ETH Asia", "ETH London", "Week-ends"]),
  direction: z.enum(["Long", "Short"]),
  entryPrice: optionalNumber,
  exitPrice: optionalNumber,
  stopLoss: optionalNumber,
  takeProfit: optionalNumber,
  takeProfit2: optionalNumber,
  takeProfit3: optionalNumber,
  positionSize: optionalNumber,
  entryTime: z.date().optional(),
  exitTime: z.date().optional(),
  emotions: z.array(z.string()).default([]),
  issues: z.array(z.string()).default([]),
  issueEmotions: z.array(z.string()).default([]),
  commentsBefore: z.string().optional(),
  commentsDuring: z.string().optional(),
  commentsAfter: z.string().optional(),
  pros: z.string().optional(),
  cons: z.string().optional(),
  plannedRR: optionalNumberAllowNegative,
  realizedRR: optionalNumberAllowNegative,
  result: z.enum(["Win", "Loss", "Breakeven", "Ongoing"]).optional(),
  setupType: z.string().optional(),
  location: z.string().optional(),
  regime: z.enum(["Range Bound", "Trending"]).optional(),
  trendAlignment: z.enum(["With Trend", "Against Trend"]).optional(),
  positionSizeCorrect: z.boolean().default(true),
});

type TradeFormValues = z.infer<typeof tradeFormSchema>;

interface Setup {
  id: string;
  name: string;
  description?: string;
}

interface TradeImage {
  id: string;
  path: string;
  type: string;
  timeframe?: string;
}

interface TradeFormProps {
  initialData?: TradeFormValues & { id?: string; images?: TradeImage[]; exchange?: string; issues?: string[]; issueEmotions?: string[]; triggers?: string[]; locations?: string[] };
  onSuccess?: () => void;
}

export function TradeForm({ initialData, onSuccess }: TradeFormProps) {
  const router = useRouter();
  const [setups, setSetups] = useState<Setup[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedEmotions, setSelectedEmotions] = useState<string[]>(
    (initialData?.emotions as string[]) || []
  );
  const [emotionList, setEmotionList] = useState<string[]>(() => {
    if (typeof window === "undefined") return EMOTIONS;
    try {
      const stored = localStorage.getItem("trade-emotion-list");
      return stored ? JSON.parse(stored) : EMOTIONS;
    } catch { return EMOTIONS; }
  });
  const [customEmotion, setCustomEmotion] = useState("");
  const [isEditingEmotions, setIsEditingEmotions] = useState(false);

  function saveEmotionList(list: string[]) {
    setEmotionList(list);
    localStorage.setItem("trade-emotion-list", JSON.stringify(list));
  }

  function addCustomEmotion() {
    const trimmed = customEmotion.trim();
    if (!trimmed || emotionList.includes(trimmed)) return;
    saveEmotionList([...emotionList, trimmed]);
    setCustomEmotion("");
  }

  function removeFromList(emotion: string) {
    saveEmotionList(emotionList.filter((e) => e !== emotion));
    setSelectedEmotions((prev) => prev.filter((e) => e !== emotion));
  }
  const [selectedIssues, setSelectedIssues] = useState<TradeIssue[]>(
    (initialData?.issues as TradeIssue[]) || []
  );
  const [selectedIssueEmotions, setSelectedIssueEmotions] = useState<IssueEmotion[]>(
    (initialData?.issueEmotions as IssueEmotion[]) || []
  );
  const [selectedTriggers, setSelectedTriggers] = useState<string[]>(
    initialData?.triggers || []
  );
  const [selectedLocations, setSelectedLocations] = useState<string[]>(
    initialData?.locations || []
  );
  const [newSetupName, setNewSetupName] = useState("");
  const [isAddingSetup, setIsAddingSetup] = useState(false);
  const [images, setImages] = useState<TradeImage[]>(initialData?.images || []);
  const [pendingImages, setPendingImages] = useState<{ file: File; type: string; preview: string }[]>([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [selectedImageType, setSelectedImageType] = useState<string>("after");
  const [dragOver, setDragOver] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<TradeFormValues>({
    resolver: zodResolver(tradeFormSchema) as any,
    defaultValues: initialData || {
      ticker: "",
      date: new Date(),
      session: "RTH",
      direction: "Long",
      entryPrice: undefined,
      exitPrice: undefined,
      stopLoss: undefined,
      takeProfit: undefined,
      takeProfit2: undefined,
      takeProfit3: undefined,
      positionSize: undefined,
      emotions: [],
      issues: [],
      issueEmotions: [],
      commentsBefore: "",
      commentsDuring: "",
      commentsAfter: "",
      pros: "",
      cons: "",
      plannedRR: undefined,
      realizedRR: undefined,
      result: undefined,
      setupType: undefined,
      location: undefined,
      trendAlignment: "With Trend",
      positionSizeCorrect: false,
    },
  });

  useEffect(() => {
    fetchSetups();
  }, []);

  async function fetchSetups() {
    try {
      const response = await fetch("/api/setups");
      const data = await response.json();
      setSetups(data);
    } catch (error) {
      console.error("Error fetching setups:", error);
    }
  }

  async function handleAddSetup() {
    if (!newSetupName.trim()) return;

    setIsAddingSetup(true);
    try {
      const response = await fetch("/api/setups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSetupName }),
      });

      if (response.ok) {
        const newSetup = await response.json();
        setSetups([...setups, newSetup]);
        form.setValue("setupId", newSetup.id);
        setNewSetupName("");
        toast.success("Setup added successfully");
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to add setup");
      }
    } catch (error) {
      console.error("Error adding setup:", error);
      toast.error("Failed to add setup");
    } finally {
      setIsAddingSetup(false);
    }
  }

  function toggleEmotion(emotion: string) {
    setSelectedEmotions((prev) =>
      prev.includes(emotion)
        ? prev.filter((e) => e !== emotion)
        : [...prev, emotion]
    );
  }

  function toggleIssue(issue: TradeIssue) {
    setSelectedIssues((prev) =>
      prev.includes(issue)
        ? prev.filter((i) => i !== issue)
        : [...prev, issue]
    );
  }

  function toggleIssueEmotion(emotion: IssueEmotion) {
    setSelectedIssueEmotions((prev) =>
      prev.includes(emotion)
        ? prev.filter((e) => e !== emotion)
        : [...prev, emotion]
    );
  }

  function toggleTrigger(trigger: string) {
    setSelectedTriggers((prev) =>
      prev.includes(trigger)
        ? prev.filter((t) => t !== trigger)
        : [...prev, trigger]
    );
  }

  function toggleLocation(loc: string) {
    setSelectedLocations((prev) =>
      prev.includes(loc)
        ? prev.filter((l) => l !== loc)
        : [...prev, loc]
    );
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files) return;

    const newPendingImages = Array.from(files).map((file) => ({
      file,
      type: selectedImageType,
      preview: URL.createObjectURL(file),
    }));

    setPendingImages((prev) => [...prev, ...newPendingImages]);

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>, type: string) {
    e.preventDefault();
    setDragOver(null);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    const newPendingImages = files.map((file) => ({
      file,
      type,
      preview: URL.createObjectURL(file),
    }));
    setPendingImages((prev) => [...prev, ...newPendingImages]);
  }

  function removePendingImage(index: number) {
    setPendingImages((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function uploadImages(tradeId: string) {
    if (pendingImages.length === 0) return;

    setIsUploadingImages(true);
    const uploadedImages: TradeImage[] = [];

    for (const pending of pendingImages) {
      const formData = new FormData();
      formData.append("file", pending.file);
      formData.append("type", pending.type);

      try {
        const response = await fetch(`/api/trades/${tradeId}/images`, {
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
    setImages((prev) => [...prev, ...uploadedImages]);
    setIsUploadingImages(false);

    return uploadedImages;
  }

  async function deleteImage(imageId: string) {
    if (!initialData?.id) return;

    try {
      const response = await fetch(
        `/api/trades/${initialData.id}/images?imageId=${imageId}`,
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

  async function onSubmit(data: TradeFormValues) {
    setIsLoading(true);

    try {
      const payload = {
        ...data,
        emotions: selectedEmotions,
        issues: selectedIssues,
        issueEmotions: selectedIssueEmotions,
        triggers: selectedTriggers,
        locations: selectedLocations,
        exchange: initialData?.exchange,
      };

      console.log("[TradeForm] submitting issues:", selectedIssues, "issueEmotions:", selectedIssueEmotions);

      const url = initialData?.id
        ? `/api/trades/${initialData.id}`
        : "/api/trades";
      const method = initialData?.id ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const trade = await response.json();

        // Upload pending images
        if (pendingImages.length > 0) {
          await uploadImages(trade.id);
        }

        toast.success(
          initialData?.id
            ? "Trade updated successfully"
            : "Trade added successfully"
        );
        if (onSuccess) {
          onSuccess();
        } else if (initialData?.id) {
          router.push(`/trades/${initialData.id}`);
          router.refresh();
        } else {
          router.push("/journal");
          router.refresh();
        }
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to save trade");
      }
    } catch (error) {
      console.error("Error saving trade:", error);
      toast.error("Failed to save trade");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Trade Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ticker">Ticker *</Label>
              <Input
                id="ticker"
                placeholder="BTC, ETH, ES, NQ..."
                {...form.register("ticker")}
              />
              {form.formState.errors.ticker && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.ticker.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Date *</Label>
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


            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Session *</Label>
                <Select
                  value={form.watch("session")}
                  onValueChange={(value) =>
                    form.setValue("session", value as Session)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SESSIONS.map((session) => (
                      <SelectItem key={session} value={session}>
                        {session}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Direction *</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={
                      form.watch("direction") === "Long" ? "default" : "outline"
                    }
                    className={cn(
                      "flex-1",
                      form.watch("direction") === "Long" &&
                        "bg-profit hover:bg-profit/90"
                    )}
                    onClick={() => form.setValue("direction", "Long")}
                  >
                    Long
                  </Button>
                  <Button
                    type="button"
                    variant={
                      form.watch("direction") === "Short" ? "default" : "outline"
                    }
                    className={cn(
                      "flex-1",
                      form.watch("direction") === "Short" &&
                        "bg-loss hover:bg-loss/90"
                    )}
                    onClick={() => form.setValue("direction", "Short")}
                  >
                    Short
                  </Button>
                </div>
              </div>
            </div>

            {/* Volatility Regime */}
            <div className="space-y-2">
              <Label>Volatility Regime</Label>
              <Select
                value={form.watch("regime") ?? ""}
                onValueChange={(value) =>
                  form.setValue("regime", value === "" ? undefined : (value as "Range Bound" | "Trending"))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select regime..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Range Bound">Range Bound</SelectItem>
                  <SelectItem value="Trending">Trending</SelectItem>
                </SelectContent>
              </Select>
              {form.watch("regime") === "Range Bound" && (
                <p className="text-xs text-amber-500 flex items-center gap-1">
                  💡 Be aggressive on taking TPs
                </p>
              )}
              {form.watch("regime") === "Trending" && (
                <p className="text-xs text-blue-400 flex items-center gap-1">
                  💡 Don&apos;t forget to let some runners
                </p>
              )}
            </div>

            {/* Trend Alignment */}
            <div className="space-y-2">
              <Label>Trend Alignment</Label>
              <Select
                value={form.watch("trendAlignment") ?? ""}
                onValueChange={(value) =>
                  form.setValue("trendAlignment", value === "" ? undefined : (value as "With Trend" | "Against Trend"))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select trend alignment..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="With Trend">↗ With Trend</SelectItem>
                  <SelectItem value="Against Trend">↙ Against Trend</SelectItem>
                </SelectContent>
              </Select>
              {form.watch("trendAlignment") === "With Trend" && (
                <p className="text-xs text-emerald-400 flex items-center gap-1">
                  🟢 Stay aligned with the trend for 90% of your trades
                </p>
              )}
              {form.watch("trendAlignment") === "Against Trend" && (
                <p className="text-xs text-red-400 flex items-center gap-1">
                  🔴 You are against trend, remember even more confluence is needed, and that&apos;s 10% of your trades
                </p>
              )}
            </div>

            {/* Position Size Check */}
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium">Position size is correct</p>
                  <Popover>
                    <PopoverTrigger asChild>
                      <button type="button" className="text-muted-foreground hover:text-foreground transition-colors">
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80 text-xs space-y-3 p-4" side="top">
                      <p className="font-semibold text-sm">Position Size Guidelines</p>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">Intraday</p>
                        <p className="text-muted-foreground">{"< 0.5% risk per trade — 1% max for high conviction trades"}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">Swing</p>
                        <p className="text-muted-foreground">2–3% max. Never enter with full 2–3% right away — scale in.</p>
                      </div>
                      <div className="space-y-1 border-t border-border pt-3">
                        <p className="font-medium text-foreground">Scaling in (mostly swings)</p>
                        <p className="text-muted-foreground">You can add positions once a first position is secured with stop at BE. Virtually you can go {">"} 3% risk if previous positions are secured and running — because you won&apos;t actually be risking more than 3%.</p>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                {form.watch("positionSizeCorrect") ? (
                  <p className="text-xs text-muted-foreground">Risk matches your plan</p>
                ) : (
                  <div>
                    <p className="text-xs text-red-400 font-medium">Risk does not match your plan</p>
                    <p className="text-xs text-muted-foreground">Press &quot;i&quot; to check guidelines</p>
                  </div>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.watch("positionSizeCorrect")}
                onClick={() => form.setValue("positionSizeCorrect", !form.watch("positionSizeCorrect"))}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  form.watch("positionSizeCorrect") ? "bg-emerald-600" : "bg-muted"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform",
                    form.watch("positionSizeCorrect") ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>
          </CardContent>
        </Card>

        {/* R:R & Result */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Risk & Result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="plannedRR">Planned R:R</Label>
                <Input
                  id="plannedRR"
                  type="number"
                  step="any"
                  placeholder="2.0"
                  {...form.register("plannedRR", { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="realizedRR">Realized R:R</Label>
                <Input
                  id="realizedRR"
                  type="number"
                  step="any"
                  placeholder="-1.0 or 2.5"
                  {...form.register("realizedRR", { valueAsNumber: true })}
                />
                <p className="text-xs text-muted-foreground">
                  Negative for loss, positive for win
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Result</Label>
              <div className="grid grid-cols-4 gap-2">
                <Button
                  type="button"
                  variant={form.watch("result") === "Ongoing" ? "default" : "outline"}
                  className={cn(
                    form.watch("result") === "Ongoing" && "bg-blue-500 hover:bg-blue-500/90"
                  )}
                  onClick={() => form.setValue("result", "Ongoing")}
                >
                  Ongoing
                </Button>
                <Button
                  type="button"
                  variant={form.watch("result") === "Win" ? "default" : "outline"}
                  className={cn(
                    form.watch("result") === "Win" && "bg-profit hover:bg-profit/90"
                  )}
                  onClick={() => form.setValue("result", "Win")}
                >
                  Win
                </Button>
                <Button
                  type="button"
                  variant={form.watch("result") === "Loss" ? "default" : "outline"}
                  className={cn(
                    form.watch("result") === "Loss" && "bg-loss hover:bg-loss/90"
                  )}
                  onClick={() => form.setValue("result", "Loss")}
                >
                  Loss
                </Button>
                <Button
                  type="button"
                  variant={form.watch("result") === "Breakeven" ? "default" : "outline"}
                  onClick={() => form.setValue("result", "Breakeven")}
                >
                  BE
                </Button>
              </div>
            </div>

            <div className="border-t pt-4 mt-4">
              <p className="text-sm font-medium text-muted-foreground mb-3">
                Price Details (optional)
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="entryPrice">Entry Price</Label>
                  <Input
                    id="entryPrice"
                    type="number"
                    step="any"
                    placeholder="0.00"
                    {...form.register("entryPrice", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="exitPrice">Exit Price</Label>
                  <Input
                    id="exitPrice"
                    type="number"
                    step="any"
                    placeholder="0.00"
                    {...form.register("exitPrice", { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="stopLoss">Stop Loss</Label>
                  <Input
                    id="stopLoss"
                    type="number"
                    step="any"
                    placeholder="0.00"
                    {...form.register("stopLoss", { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Take Profit</Label>
                  <Input
                    id="takeProfit"
                    type="number"
                    step="any"
                    placeholder="TP1"
                    {...form.register("takeProfit", { valueAsNumber: true })}
                  />
                  <Input
                    id="takeProfit2"
                    type="number"
                    step="any"
                    placeholder="TP2 (optionnel)"
                    {...form.register("takeProfit2", { valueAsNumber: true })}
                  />
                  <Input
                    id="takeProfit3"
                    type="number"
                    step="any"
                    placeholder="TP3 (optionnel)"
                    {...form.register("takeProfit3", { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="space-y-2 mt-4">
                <Label htmlFor="positionSize">Position Size</Label>
                <Input
                  id="positionSize"
                  type="number"
                  step="any"
                  placeholder="1.0"
                  {...form.register("positionSize", { valueAsNumber: true })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="entryTime">Entry Time</Label>
                  <Input
                    id="entryTime"
                    type="datetime-local"
                    value={
                      form.watch("entryTime")
                        ? toLocalDatetimeString(new Date(form.watch("entryTime")!))
                        : ""
                    }
                    onChange={(e) =>
                      form.setValue("entryTime", e.target.value ? new Date(e.target.value) : undefined)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="exitTime">Exit Time</Label>
                  <Input
                    id="exitTime"
                    type="datetime-local"
                    value={
                      form.watch("exitTime")
                        ? toLocalDatetimeString(new Date(form.watch("exitTime")!))
                        : ""
                    }
                    onChange={(e) =>
                      form.setValue("exitTime", e.target.value ? new Date(e.target.value) : undefined)
                    }
                  />
                </div>
              </div>

            </div>
          </CardContent>
        </Card>
      </div>

      {/* Trade Classification */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Trade Classification</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-6">
            {/* Left column: Setup Type + Trigger Confirmation */}
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label>Setup Type</Label>
                  <SetupInfoPanel setupName={form.watch("setupType")} />
                </div>
                <Select
                  value={form.watch("setupType") || ""}
                  onValueChange={(value) => form.setValue("setupType", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select setup type" />
                  </SelectTrigger>
                  <SelectContent>
                    {SETUP_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                <Label>Trigger Confirmation</Label>
                {TRIGGER_GROUPS.map((group) => (
                  <div key={group.label} className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.triggers.map((trigger) => (
                        <Badge
                          key={trigger}
                          variant={selectedTriggers.includes(trigger) ? "default" : "outline"}
                          className={cn(
                            "cursor-pointer transition-colors",
                            selectedTriggers.includes(trigger) && "bg-primary hover:bg-primary/90"
                          )}
                          onClick={() => toggleTrigger(trigger)}
                        >
                          {trigger}
                          {selectedTriggers.includes(trigger) && <X className="ml-1 h-3 w-3" />}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right column: Location */}
            <div className="space-y-3">
              <Label>Location</Label>
              {LOCATION_GROUPS.map((group) => {
                const hasFib = (group.options as readonly string[]).includes("Fibonacci Level");
                const fibExpanded = selectedLocations.some((l) => l.startsWith("Fibonacci"));
                return (
                  <div key={group.label} className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.options.map((loc) => {
                        const isFib = loc === "Fibonacci Level";
                        const isSelected = isFib
                          ? fibExpanded
                          : selectedLocations.includes(loc);
                        return (
                          <Badge
                            key={loc}
                            variant={isSelected ? "default" : "outline"}
                            className={cn(
                              "cursor-pointer transition-colors",
                              isSelected && "bg-primary hover:bg-primary/90"
                            )}
                            onClick={() => {
                              if (isFib) {
                                if (fibExpanded) {
                                  setSelectedLocations((prev) =>
                                    prev.filter((l) => !l.startsWith("Fibonacci"))
                                  );
                                } else {
                                  setSelectedLocations((prev) => [...prev, "Fibonacci Level"]);
                                }
                              } else {
                                toggleLocation(loc);
                              }
                            }}
                          >
                            {loc}
                            {isSelected && <X className="ml-1 h-3 w-3" />}
                          </Badge>
                        );
                      })}
                    </div>
                    {hasFib && fibExpanded && (
                      <div className="flex flex-wrap gap-2 pl-3 border-l-2 border-muted-foreground/20">
                        {FIB_LEVELS.map((level) => {
                          const val = `Fibonacci ${level}`;
                          const isSelected = selectedLocations.includes(val);
                          return (
                            <Badge
                              key={level}
                              variant={isSelected ? "default" : "outline"}
                              className={cn(
                                "cursor-pointer transition-colors",
                                isSelected && "bg-primary hover:bg-primary/90"
                              )}
                              onClick={() => {
                                setSelectedLocations((prev) => {
                                  const without = prev.filter(
                                    (l) => l !== "Fibonacci Level" && l !== val
                                  );
                                  return isSelected ? without : [...without, val];
                                });
                              }}
                            >
                              {level}
                              {isSelected && <X className="ml-1 h-3 w-3" />}
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Emotions — hidden, kept for data compatibility */}
      {false && <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Emotions</CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-foreground"
              onClick={() => { setIsEditingEmotions((v) => !v); setCustomEmotion(""); }}
            >
              <Pencil className="h-3 w-3" />
            </Button>
          </div>
          {isEditingEmotions && (
            <>
              <p className="text-xs text-muted-foreground mb-2">Clique sur <X className="inline h-3 w-3" /> pour supprimer définitivement une émotion de la liste.</p>
              <div className="flex gap-1.5 w-fit">
                <Input
                  value={customEmotion}
                  onChange={(e) => setCustomEmotion(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomEmotion(); } }}
                  placeholder="Nouvelle émotion..."
                  className="h-7 text-xs w-40"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2"
                  onClick={addCustomEmotion}
                  disabled={!customEmotion.trim()}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            </>
          )}
        </CardHeader>
        <CardContent>
          {/* Normal mode: full list, click to toggle */}
          {!isEditingEmotions && (
            <div className="flex flex-wrap gap-2">
              {emotionList.map((emotion) => (
                <Badge
                  key={emotion}
                  variant={selectedEmotions.includes(emotion) ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    selectedEmotions.includes(emotion) && "bg-primary hover:bg-primary/90"
                  )}
                  onClick={() => toggleEmotion(emotion)}
                >
                  {emotion}
                  {selectedEmotions.includes(emotion) && <X className="ml-1 h-3 w-3" />}
                </Badge>
              ))}
            </div>
          )}
          {/* Edit mode: manage the list (add/remove emotions permanently) */}
          {isEditingEmotions && (
            <div className="flex flex-wrap gap-2">
              {emotionList.map((emotion) => (
                <Badge
                  key={emotion}
                  variant="secondary"
                  className="pr-1 gap-1"
                >
                  {emotion}
                  <button
                    type="button"
                    onClick={() => removeFromList(emotion)}
                    className="ml-0.5 rounded-full hover:bg-destructive/20 hover:text-destructive p-0.5 transition-colors"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>}

      {/* Issue Tracking */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-orange-500"></span>
            Issue Tracking
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Identifie les erreurs commises sur ce trade. Les IDs apparaîtront dans la page Issue Tracker.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Execution Issues */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Trade Execution
            </p>
            <div className="flex flex-wrap gap-2">
              {EXECUTION_ISSUES.map((issue) => (
                <Badge
                  key={issue.key}
                  variant={selectedIssues.includes(issue.key) ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    selectedIssues.includes(issue.key) &&
                      "bg-orange-500 hover:bg-orange-500/90 border-orange-500"
                  )}
                  onClick={() => toggleIssue(issue.key)}
                >
                  {issue.label}
                  {selectedIssues.includes(issue.key) && (
                    <X className="ml-1 h-3 w-3" />
                  )}
                </Badge>
              ))}
            </div>
          </div>

          {/* Risk Management Issues */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Risk Management
            </p>
            <div className="flex flex-wrap gap-2">
              {RISK_ISSUES.map((issue) => (
                <Badge
                  key={issue.key}
                  variant={selectedIssues.includes(issue.key) ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    selectedIssues.includes(issue.key) &&
                      "bg-red-500 hover:bg-red-500/90 border-red-500"
                  )}
                  onClick={() => toggleIssue(issue.key)}
                >
                  {issue.label}
                  {selectedIssues.includes(issue.key) && (
                    <X className="ml-1 h-3 w-3" />
                  )}
                </Badge>
              ))}
            </div>
          </div>

          {/* Trade Management Issues */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Trade Management
            </p>
            <div className="flex flex-wrap gap-2">
              {MANAGEMENT_ISSUES.map((issue) => (
                <Badge
                  key={issue.key}
                  variant={selectedIssues.includes(issue.key) ? "default" : "outline"}
                  className={cn(
                    "cursor-pointer transition-colors",
                    selectedIssues.includes(issue.key) &&
                      "bg-yellow-500 hover:bg-yellow-500/90 border-yellow-500"
                  )}
                  onClick={() => toggleIssue(issue.key)}
                >
                  {issue.label}
                  {selectedIssues.includes(issue.key) && (
                    <X className="ml-1 h-3 w-3" />
                  )}
                </Badge>
              ))}
            </div>
          </div>

          {/* Emotions liées aux issues */}
          {selectedIssues.length > 0 && (
            <div className="space-y-2 border-t pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Emotion(s) liée(s) à ces issues
              </p>
              <div className="flex flex-wrap gap-2">
                {ISSUE_EMOTIONS.map((emotion) => (
                  <Badge
                    key={emotion}
                    variant={selectedIssueEmotions.includes(emotion) ? "default" : "outline"}
                    className={cn(
                      "cursor-pointer transition-colors",
                      selectedIssueEmotions.includes(emotion) &&
                        "bg-purple-500 hover:bg-purple-500/90 border-purple-500"
                    )}
                    onClick={() => toggleIssueEmotion(emotion)}
                  >
                    {emotion}
                    {selectedIssueEmotions.includes(emotion) && (
                      <X className="ml-1 h-3 w-3" />
                    )}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Comments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Comments</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <Label className="text-base font-semibold text-blue-400">Before</Label>
            <RichTextarea
              value={form.watch("commentsBefore") || ""}
              onChange={(html) => form.setValue("commentsBefore", html)}
              placeholder="Pre-trade analysis, setup reasoning, market conditions..."
              uploadContext={initialData?.id ? `trade-${initialData.id}-before` : "trade-new-before"}
            />
          </div>
          <div className="space-y-3">
            <Label className="text-base font-semibold text-yellow-400">During</Label>
            <RichTextarea
              value={form.watch("commentsDuring") || ""}
              onChange={(html) => form.setValue("commentsDuring", html)}
              placeholder="Trade management notes, emotions during the trade..."
              uploadContext={initialData?.id ? `trade-${initialData.id}-during` : "trade-new-during"}
            />
          </div>
          <div className="space-y-3">
            <Label className="text-base font-semibold text-profit">After</Label>
            <RichTextarea
              value={form.watch("commentsAfter") || ""}
              onChange={(html) => form.setValue("commentsAfter", html)}
              placeholder="Post-trade review, lessons learned, what went well/wrong..."
              uploadContext={initialData?.id ? `trade-${initialData.id}-after` : "trade-new-after"}
            />
          </div>
        </CardContent>
      </Card>

      {/* Pros / Cons */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pros / Cons</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-profit">Pros</Label>
            <Textarea
              placeholder="What went well, good decisions, positive aspects..."
              className="min-h-[100px]"
              {...form.register("pros")}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-loss">Cons</Label>
            <Textarea
              placeholder="What went wrong, mistakes, areas to improve..."
              className="min-h-[100px]"
              {...form.register("cons")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Images */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ImageIcon className="h-5 w-5" />
            Screenshots
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing Images (edit mode) */}
          {images.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Saved Images</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {images.map((image) => (
                  <div key={image.id} className="relative group">
                    <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                      <Image
                        src={image.path}
                        alt="Trade screenshot"
                        fill
                        className="object-cover"
                      />
                    </div>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "absolute bottom-2 left-2 text-xs",
                        image.type === "before" && "bg-blue-500/20 text-blue-500",
                        image.type === "during" && "bg-yellow-500/20 text-yellow-500",
                        image.type === "after" && "bg-profit/20 text-profit"
                      )}
                    >
                      {image.type}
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
              <Label className="text-sm text-muted-foreground">New Images</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {pendingImages.map((pending, index) => (
                  <div key={index} className="relative group">
                    <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                      <Image
                        src={pending.preview}
                        alt="Pending upload"
                        fill
                        className="object-cover"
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
                      <SelectTrigger className="absolute bottom-2 left-2 w-24 h-7 text-xs bg-background/90">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="before">Before</SelectItem>
                        <SelectItem value="during">During</SelectItem>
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

          {/* Drop Zones */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
          <div className="grid grid-cols-3 gap-2">
            {(["before", "during", "after"] as const).map((type) => (
              <div
                key={type}
                onDragOver={(e) => { e.preventDefault(); setDragOver(type); }}
                onDragLeave={() => setDragOver(null)}
                onDrop={(e) => handleDrop(e, type)}
                onClick={() => { setSelectedImageType(type); fileInputRef.current?.click(); }}
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed cursor-pointer py-4 transition-colors select-none",
                  dragOver === type
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-muted-foreground/50 hover:bg-muted/30"
                )}
              >
                <span className={cn(
                  "text-xs font-medium capitalize",
                  type === "before" && "text-blue-400",
                  type === "during" && "text-yellow-400",
                  type === "after" && "text-profit",
                )}>{type}</span>
                <Upload className="h-3.5 w-3.5 text-muted-foreground/50" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex justify-end gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading
            ? "Saving..."
            : initialData?.id
            ? "Update Trade"
            : "Add Trade"}
        </Button>
      </div>
    </form>
  );
}
