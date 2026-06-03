"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Trash2, Pencil, Check, ImagePlus, X, Newspaper } from "lucide-react";
import Link from "next/link";
import { WeeklyPlanForm } from "@/components/marketplans/weekly-plan-form";
import { LevelMappingForm } from "@/components/marketplans/level-mapping-form";
import { DailyPlanSection } from "@/components/marketplans/daily-plan-section";
import { RichTextarea } from "@/components/ui/rich-textarea";
import { Label } from "@/components/ui/label";
import type { WeeklyOutlook } from "@/types";
import { parseLevelMappings } from "@/lib/playbook-defaults";

export default function WeeklyOutlookDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultTab = searchParams.get("tab") ?? "weekly-plan";
  const defaultDay = searchParams.get("day") ?? undefined;
  const [outlook, setOutlook] = useState<WeeklyOutlook | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);

  const id = params.id as string;

  useEffect(() => {
    fetch(`/api/marketplans/weekly/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Not found");
        return r.json();
      })
      .then((data) => {
        setOutlook(data);
        setLoading(false);
      })
      .catch(() => {
        router.push("/marketplans");
      });
  }, [id, router]);

  const saveOutlook = useCallback(
    (updates: Partial<WeeklyOutlook>) => {
      if (!outlook) return;

      const newOutlook = { ...outlook, ...updates };
      setOutlook(newOutlook);

      // Debounced save
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(async () => {
        setSaving(true);
        try {
          await fetch(`/api/marketplans/weekly/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newOutlook),
          });
        } catch (err) {
          console.error("Failed to save:", err);
        } finally {
          setSaving(false);
        }
      }, 800);
    },
    [outlook, id]
  );

  const flushAndStopEditing = useCallback(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
      // Trigger immediate save with current outlook
      if (outlook) {
        setSaving(true);
        fetch(`/api/marketplans/weekly/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(outlook),
        }).finally(() => setSaving(false));
      }
    }
    setEditing(false);
  }, [outlook, id]);

  const handleCoverUpload = async (file: File) => {
    setCoverUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("context", `weekly-${id}-cover`);
      const res = await fetch("/api/marketplans/images", { method: "POST", body: form });
      if (!res.ok) throw new Error("Upload failed");
      const { url } = await res.json();
      saveOutlook({ coverImage: url });
    } catch (err) {
      console.error("Cover upload failed:", err);
    } finally {
      setCoverUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this weekly outlook and all its daily plans?")) return;
    await fetch(`/api/marketplans/weekly/${id}`, { method: "DELETE" });
    router.push("/marketplans");
  };

  if (loading || !outlook) {
    return <p className="text-muted-foreground">Loading...</p>;
  }

  const weekStart = new Date(outlook.weekStart);
  const weekEnd = new Date(outlook.weekEnd);
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  const levelMappings = parseLevelMappings(
    outlook.levelMappings,
    outlook.levelMappingAsset,
    outlook.checkMappings,
    outlook.checkOscillators,
    outlook.tradeContext,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="sticky top-0 z-30 -mx-6 px-6 py-3 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/marketplans">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>

          {/* Cover image */}
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleCoverUpload(file);
              e.target.value = "";
            }}
          />
          {(editing || outlook.coverImage) && (
            <div className="relative shrink-0 group">
              {outlook.coverImage ? (
                <>
                  <img
                    src={outlook.coverImage}
                    alt="Cover"
                    className="h-20 w-32 object-cover rounded-md border border-border"
                  />
                  {editing && (
                    <div className="absolute inset-0 flex items-center justify-center gap-1 rounded-md bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => coverInputRef.current?.click()}
                        className="p-1 rounded hover:bg-white/20 text-white"
                        title="Change image"
                      >
                        <ImagePlus className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => saveOutlook({ coverImage: null })}
                        className="p-1 rounded hover:bg-white/20 text-white"
                        title="Remove image"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <button
                  onClick={() => coverInputRef.current?.click()}
                  disabled={coverUploading}
                  className="h-20 w-32 rounded-md border-2 border-dashed border-border hover:border-muted-foreground flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span className="text-[10px]">{coverUploading ? "Uploading..." : "Add cover"}</span>
                </button>
              )}
            </div>
          )}

          <div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="text-3xl font-bold tracking-tight">
                Week {outlook.weekNumber}, {outlook.year}
              </h1>
              {editing ? (
                <Input
                  value={outlook.title || ""}
                  onChange={(e) => saveOutlook({ title: e.target.value })}
                  placeholder="Add a title..."
                  className="h-8 text-lg font-semibold w-64 border-transparent hover:border-input focus:border-input bg-transparent transition-colors"
                />
              ) : outlook.title ? (
                <span className="text-xl font-semibold text-muted-foreground">· {outlook.title}</span>
              ) : null}
            </div>
            <p className="text-muted-foreground">
              {fmt(weekStart)} — {fmt(weekEnd)}
              {saving && " · Saving..."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {editing ? (
            <Button variant="outline" size="sm" onClick={flushAndStopEditing}>
              <Check className="mr-2 h-4 w-4" />
              Done
            </Button>
          ) : (
            <Button variant="outline" size="icon" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          {editing && (
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Tabs: Weekly Plan + Level Mapping + Daily Plans */}
      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="weekly-plan">Weekly Plan</TabsTrigger>
          <TabsTrigger value="level-mapping">Level Mapping</TabsTrigger>
          <TabsTrigger value="daily-plans">Daily Plans</TabsTrigger>
          <TabsTrigger value="performance-review">Performance Review</TabsTrigger>
        </TabsList>

        <TabsContent value="weekly-plan" className="mt-4">
          <WeeklyPlanForm data={outlook} onChange={saveOutlook} editing={editing} />
        </TabsContent>

        <TabsContent value="level-mapping" className="mt-4">
          <LevelMappingForm data={outlook} onChange={saveOutlook} editing={editing} />
        </TabsContent>

        <TabsContent value="daily-plans" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Link href="/daily-brief">
              <Button variant="outline" size="sm">
                <Newspaper className="mr-2 h-4 w-4" />
                Open Daily Brief
              </Button>
            </Link>
          </div>
          <DailyPlanSection
            dailyPlans={outlook.dailyPlans}
            levelMappings={levelMappings}
            editing={editing}
            defaultDay={defaultDay}
            onPlanUpdate={(updated) =>
              setOutlook((prev) =>
                prev
                  ? { ...prev, dailyPlans: prev.dailyPlans.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)) }
                  : prev
              )
            }
          />
        </TabsContent>

        <TabsContent value="performance-review" className="mt-4">
          <div className="space-y-4">
            {/* Game Grade Summary */}
            {(() => {
              const grades = outlook.dailyPlans.map((p) => p.gameGrade).filter(Boolean);
              const counts = { A: 0, B: 0, C: 0 };
              grades.forEach((g) => { if (g === "A" || g === "B" || g === "C") counts[g]++; });
              if (grades.length === 0) return null;
              return (
                <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                  <span className="text-sm font-medium text-muted-foreground">Game Grades this week:</span>
                  {counts.A > 0 && (
                    <span className="px-2.5 py-1 rounded text-sm font-semibold bg-green-500/15 text-green-600">
                      A Game × {counts.A}
                    </span>
                  )}
                  {counts.B > 0 && (
                    <span className="px-2.5 py-1 rounded text-sm font-semibold bg-yellow-500/15 text-yellow-600">
                      B Game × {counts.B}
                    </span>
                  )}
                  {counts.C > 0 && (
                    <span className="px-2.5 py-1 rounded text-sm font-semibold bg-red-500/15 text-red-600">
                      C Game × {counts.C}
                    </span>
                  )}
                </div>
              );
            })()}

            <div className="space-y-1.5">
              <Label>Performance Review (End of Week)</Label>
              <RichTextarea
                value={outlook.performanceReview || ""}
                onChange={(html) => saveOutlook({ performanceReview: html })}
                placeholder="How did this week go? What can be improved..."
                uploadContext={`weekly-${outlook.id}`}
                readOnly={!editing}
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
