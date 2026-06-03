"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Plus, CheckCircle, XCircle, HelpCircle, Clock,
  TrendingUp, TrendingDown, Minus, Trash2, Edit,
  Image as ImageIcon, X, Filter,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { MarketFlowsForm } from "./market-flows-form";
import { ObservationLightbox } from "./observation-lightbox";
import { cn } from "@/lib/utils";
import { PREDEFINED_SIGNAL_TYPES, type OutcomeDetail } from "@/types";

const OUTCOME_LABELS: Record<string, string> = {
  immediate: "Immediate F/T",
  delayed: "Delayed",
  partial: "Partial",
  faded: "Faded",
  unclear: "Unclear",
};

const OUTCOME_COLORS: Record<string, string> = {
  immediate: "bg-profit text-white",
  delayed: "bg-profit/70 text-white",
  partial: "bg-warning text-white",
  faded: "bg-loss text-white",
  unclear: "bg-muted-foreground text-white",
};

const SESSION_LABELS: Record<string, string> = {
  asia: "Asia",
  london: "London",
  ny: "NY",
  overnight: "Overnight",
  all_day: "All Day",
};

const TREND_LABELS: Record<string, string> = {
  with_trend: "With Trend",
  counter_trend: "Counter-Trend",
  range: "Range",
};

interface ObservationImage {
  id: string;
  path: string;
  type: string;
}

interface Observation {
  id: string;
  categoryId: string;
  date: Date;
  ticker: string | null;
  description: string;
  expectedOutcome: string;
  result: string | null;
  notesBefore: string | null;
  notesAfter: string | null;
  signalType: string | null;
  signalDetail: string | null;
  session: string | null;
  trendContext: string | null;
  tags: string | null;
  movePercent: number | null;
  outcomeDetail: string | null;
  images: ObservationImage[];
  createdAt: Date;
}

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
}

interface Stats {
  total: number;
  playedOut: number;
  didNotPlay: number;
  unclear: number;
  pending: number;
  successRate: number;
}

interface MarketFlowsViewProps {
  category: Category;
  observations: Observation[];
  stats: Stats;
}

function parseDetail(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function parseTags(raw: string | null): string[] {
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

function formatSignalDetail(signalType: string | null, detailRaw: string | null): string {
  if (!signalType || !detailRaw) return "";
  const detail = parseDetail(detailRaw);
  const fields = PREDEFINED_SIGNAL_TYPES[signalType];
  if (!fields || fields.length === 0) return "";

  if (signalType === "Orderbook Shift" && detail.from && detail.to) {
    return `${detail.from} → ${detail.to}`;
  }
  return Object.values(detail).filter(Boolean).join(" · ");
}

export function MarketFlowsView({ category, observations, stats }: MarketFlowsViewProps) {
  const router = useRouter();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingObservation, setEditingObservation] = useState<Observation | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ images: ObservationImage[]; index: number } | null>(null);

  // Filters
  const [filterSignalType, setFilterSignalType] = useState<string | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [filterSession, setFilterSession] = useState<string | null>(null);
  const [filterOutcome, setFilterOutcome] = useState<string | null>(null);

  // Compute all tags used across observations
  const allUsedTags = useMemo(() => {
    const tagSet = new Set<string>();
    observations.forEach((o) => parseTags(o.tags).forEach((t) => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }, [observations]);

  // Compute all signal types used
  const allUsedSignalTypes = useMemo(() => {
    const set = new Set<string>();
    observations.forEach((o) => { if (o.signalType) set.add(o.signalType); });
    return Array.from(set).sort();
  }, [observations]);

  // Filtered observations
  const filtered = useMemo(() => {
    return observations.filter((o) => {
      if (filterSignalType && o.signalType !== filterSignalType) return false;
      if (filterTag && !parseTags(o.tags).includes(filterTag)) return false;
      if (filterSession && o.session !== filterSession) return false;
      if (filterOutcome && o.outcomeDetail !== filterOutcome) return false;
      return true;
    });
  }, [observations, filterSignalType, filterTag, filterSession, filterOutcome]);

  const hasFilters = filterSignalType || filterTag || filterSession || filterOutcome;

  async function handleDelete(id: string) {
    if (!confirm("Delete this observation?")) return;
    const res = await fetch(`/api/observations/${id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Deleted"); router.refresh(); }
    else toast.error("Failed to delete");
  }

  const getExpectedIcon = (outcome: string) => {
    switch (outcome) {
      case "bullish": return <TrendingUp className="h-3.5 w-3.5 text-profit" />;
      case "bearish": return <TrendingDown className="h-3.5 w-3.5 text-loss" />;
      default: return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
    }
  };

  const getResultIcon = (result: string | null) => {
    switch (result) {
      case "played_out": return <CheckCircle className="h-4 w-4 text-profit" />;
      case "did_not_play": return <XCircle className="h-4 w-4 text-loss" />;
      case "unclear": return <HelpCircle className="h-4 w-4 text-warning" />;
      default: return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  function buildEditInitialData(o: Observation) {
    const tags = parseTags(o.tags);
    return {
      id: o.id,
      date: new Date(o.date),
      ticker: o.ticker || "",
      signalType: o.signalType || "",
      expectedOutcome: o.expectedOutcome as "bullish" | "bearish" | "neutral",
      session: o.session || "",
      trendContext: o.trendContext || "",
      description: o.description,
      notesBefore: o.notesBefore || "",
      outcomeDetail: o.outcomeDetail || "",
      movePercent: o.movePercent?.toString() || "",
      notesAfter: o.notesAfter || "",
      images: o.images,
      tags,
      signalDetailRaw: o.signalDetail || undefined,
    };
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{category.name}</h1>
          <p className="text-muted-foreground">{category.description || "Track market flow signals and observations"}</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Observation
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>New Market Flow Observation</DialogTitle>
            </DialogHeader>
            <MarketFlowsForm
              categoryId={category.id}
              onSuccess={() => { setIsAddDialogOpen(false); router.refresh(); }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card><CardContent className="pt-6">
          <div className="text-2xl font-bold">{stats.total}</div>
          <p className="text-xs text-muted-foreground">Signals Logged</p>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="text-2xl font-bold text-profit">{stats.playedOut}</div>
          <p className="text-xs text-muted-foreground">Confirmed</p>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="text-2xl font-bold text-loss">{stats.didNotPlay}</div>
          <p className="text-xs text-muted-foreground">Faded / Failed</p>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className="text-2xl font-bold text-warning">{stats.unclear}</div>
          <p className="text-xs text-muted-foreground">Unclear / Open</p>
        </CardContent></Card>
        <Card><CardContent className="pt-6">
          <div className={cn("text-2xl font-bold", stats.successRate >= 50 ? "text-profit" : "text-loss")}>
            {stats.successRate.toFixed(1)}%
          </div>
          <p className="text-xs text-muted-foreground">Confirmation Rate</p>
        </CardContent></Card>
      </div>

      {/* Filters */}
      {(allUsedSignalTypes.length > 0 || allUsedTags.length > 0) && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Filter</span>
            {hasFilters && (
              <button
                onClick={() => { setFilterSignalType(null); setFilterTag(null); setFilterSession(null); setFilterOutcome(null); }}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground ml-1"
              >
                <X className="h-3 w-3" /> Clear all
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {/* Signal type filters */}
            {allUsedSignalTypes.map((st) => (
              <button
                key={st}
                onClick={() => setFilterSignalType(filterSignalType === st ? null : st)}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs border transition-colors",
                  filterSignalType === st
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:border-primary/50"
                )}
              >
                {st}
              </button>
            ))}
            {/* Session filters */}
            {Array.from(new Set(observations.map((o) => o.session).filter(Boolean) as string[])).map((s) => (
              <button
                key={`session-${s}`}
                onClick={() => setFilterSession(filterSession === s ? null : s)}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs border transition-colors",
                  filterSession === s
                    ? "bg-blue-500 text-white border-blue-500"
                    : "border-border text-muted-foreground hover:border-blue-500/50"
                )}
              >
                {SESSION_LABELS[s] || s}
              </button>
            ))}
            {/* Outcome filters */}
            {(["immediate","delayed","partial","faded","unclear"] as OutcomeDetail[])
              .filter((od) => observations.some((o) => o.outcomeDetail === od))
              .map((od) => (
                <button
                  key={`outcome-${od}`}
                  onClick={() => setFilterOutcome(filterOutcome === od ? null : od)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs border transition-colors",
                    filterOutcome === od
                      ? cn(OUTCOME_COLORS[od], "border-transparent")
                      : "border-border text-muted-foreground hover:border-primary/50"
                  )}
                >
                  {OUTCOME_LABELS[od]}
                </button>
              ))}
            {/* Tag filters */}
            {allUsedTags.map((tag) => (
              <button
                key={`tag-${tag}`}
                onClick={() => setFilterTag(filterTag === tag ? null : tag)}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs border transition-colors",
                  filterTag === tag
                    ? "bg-secondary text-secondary-foreground border-secondary"
                    : "border-dashed border-border text-muted-foreground hover:border-primary/50"
                )}
              >
                #{tag}
              </button>
            ))}
          </div>
          {hasFilters && (
            <p className="text-xs text-muted-foreground">
              Showing {filtered.length} of {observations.length} observations
            </p>
          )}
        </div>
      )}

      {/* Observations List */}
      <Card>
        <CardHeader>
          <CardTitle>Observations</CardTitle>
        </CardHeader>
        <CardContent>
          {observations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Clock className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-semibold">No observations yet</h3>
              <p className="text-muted-foreground mb-4">Start tracking your Market Flow signals</p>
              <Button onClick={() => setIsAddDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add First Observation
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-muted-foreground">No observations match the active filters</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((obs) => {
                const tags = parseTags(obs.tags);
                const detailStr = formatSignalDetail(obs.signalType, obs.signalDetail);
                const allImages = obs.images || [];
                const beforeImages = allImages.filter((i) => i.type === "before");
                const afterImages = allImages.filter((i) => i.type === "after");
                const displayBefore = beforeImages.length > 0 ? beforeImages : (afterImages.length === 0 ? allImages : []);

                return (
                  <div key={obs.id} className="p-4 rounded-lg border border-border hover:bg-muted/20 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        {/* Top row: result icon + date + signal type */}
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          {getResultIcon(obs.result)}
                          <span className="text-sm text-muted-foreground">
                            {format(new Date(obs.date), "MMM d, yyyy")}
                          </span>

                          {/* Signal type badge */}
                          {obs.signalType && (
                            <Badge variant="outline" className="font-medium">
                              {obs.signalType}
                            </Badge>
                          )}

                          {/* Signal detail */}
                          {detailStr && (
                            <span className="text-sm font-medium text-foreground">{detailStr}</span>
                          )}

                          {/* Direction */}
                          <div className="flex items-center gap-1">
                            {getExpectedIcon(obs.expectedOutcome)}
                          </div>

                          {/* Session */}
                          {obs.session && (
                            <Badge variant="secondary" className="text-xs">
                              {SESSION_LABELS[obs.session] || obs.session}
                            </Badge>
                          )}

                          {/* Trend context */}
                          {obs.trendContext && (
                            <Badge variant="secondary" className="text-xs text-muted-foreground">
                              {TREND_LABELS[obs.trendContext] || obs.trendContext}
                            </Badge>
                          )}

                          {/* Asset */}
                          {obs.ticker && (
                            <Badge variant="outline" className="text-xs">{obs.ticker}</Badge>
                          )}

                          {/* Images count */}
                          {allImages.length > 0 && (
                            <Badge variant="outline" className="text-xs">
                              <ImageIcon className="h-3 w-3 mr-1" />{allImages.length}
                            </Badge>
                          )}
                        </div>

                        {/* Description */}
                        {obs.description && obs.description !== `${obs.signalType} signal observed` && (
                          <p className="text-sm text-muted-foreground mb-2">{obs.description}</p>
                        )}

                        {/* Tags */}
                        {tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {tags.map((tag) => (
                              <button
                                key={tag}
                                onClick={() => setFilterTag(filterTag === tag ? null : tag)}
                                className={cn(
                                  "px-1.5 py-0.5 rounded text-xs border transition-colors cursor-pointer",
                                  filterTag === tag
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                                )}
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Before/After Notes + Images */}
                        {(obs.notesBefore || obs.notesAfter || allImages.length > 0) && (
                          <div className="grid grid-cols-2 gap-4 mt-3 pt-3 border-t border-border">
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-blue-400 uppercase tracking-wide">Before</p>
                              {obs.notesBefore && (
                                <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">{obs.notesBefore}</p>
                              )}
                              {displayBefore.map((img) => (
                                <button key={img.id} type="button" onClick={() => setLightbox({ images: allImages, index: allImages.indexOf(img) })} className="w-full aspect-video rounded overflow-hidden bg-muted border border-border group cursor-zoom-in">
                                  <img src={img.path} alt="Before" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                </button>
                              ))}
                            </div>
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-profit uppercase tracking-wide">After</p>
                              {obs.notesAfter && (
                                <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">{obs.notesAfter}</p>
                              )}
                              {obs.movePercent != null && (
                                <p className={cn("text-sm font-medium", obs.movePercent >= 0 ? "text-profit" : "text-loss")}>
                                  {obs.movePercent >= 0 ? "+" : ""}{obs.movePercent}%
                                </p>
                              )}
                              {afterImages.map((img) => (
                                <button key={img.id} type="button" onClick={() => setLightbox({ images: allImages, index: allImages.indexOf(img) })} className="w-full aspect-video rounded overflow-hidden bg-muted border border-border group cursor-zoom-in">
                                  <img src={img.path} alt="After" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Right side: outcome badge + actions */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {obs.outcomeDetail ? (
                          <Badge className={cn("text-xs whitespace-nowrap", OUTCOME_COLORS[obs.outcomeDetail] || "bg-muted text-muted-foreground")}>
                            {OUTCOME_LABELS[obs.outcomeDetail] || obs.outcomeDetail}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-muted-foreground whitespace-nowrap">
                            Pending
                          </Badge>
                        )}

                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-foreground"
                          onClick={() => { setEditingObservation(obs); setIsEditDialogOpen(true); }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(obs.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Observation</DialogTitle>
          </DialogHeader>
          {editingObservation && (
            <MarketFlowsForm
              categoryId={category.id}
              initialData={buildEditInitialData(editingObservation)}
              onSuccess={() => { setIsEditDialogOpen(false); setEditingObservation(null); router.refresh(); }}
            />
          )}
        </DialogContent>
      </Dialog>

      {lightbox && (
        <ObservationLightbox images={lightbox.images} startIndex={lightbox.index} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}
