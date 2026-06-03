"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Plus,
  CheckCircle,
  XCircle,
  HelpCircle,
  Clock,
  TrendingUp,
  TrendingDown,
  Minus,
  Trash2,
  Edit,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ObservationForm } from "./observation-form";
import { ObservationLightbox } from "./observation-lightbox";
import { CryptoIcon } from "@/components/ui/crypto-icon";
import { cn } from "@/lib/utils";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
}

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
  images: ObservationImage[];
  createdAt: Date;
}

interface Stats {
  total: number;
  playedOut: number;
  didNotPlay: number;
  unclear: number;
  pending: number;
  successRate: number;
}

interface DataCollectorViewProps {
  category: Category;
  observations: Observation[];
  stats: Stats;
}

export function DataCollectorView({
  category,
  observations,
  stats,
}: DataCollectorViewProps) {
  const router = useRouter();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingObservation, setEditingObservation] = useState<Observation | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ images: ObservationImage[]; index: number } | null>(null);

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this observation?")) return;

    try {
      const response = await fetch(`/api/observations/${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Observation deleted");
        router.refresh();
      } else {
        toast.error("Failed to delete observation");
      }
    } catch (error) {
      console.error("Error deleting observation:", error);
      toast.error("Failed to delete observation");
    }
  }

  async function handleUpdateResult(id: string, result: string) {
    try {
      const observation = observations.find((o) => o.id === id);
      if (!observation) return;

      const response = await fetch(`/api/observations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...observation,
          result,
        }),
      });

      if (response.ok) {
        toast.success("Result updated");
        router.refresh();
      } else {
        toast.error("Failed to update result");
      }
    } catch (error) {
      console.error("Error updating result:", error);
      toast.error("Failed to update result");
    }
  }

  const getResultIcon = (result: string | null) => {
    switch (result) {
      case "played_out":
        return <CheckCircle className="h-4 w-4 text-profit" />;
      case "did_not_play":
        return <XCircle className="h-4 w-4 text-loss" />;
      case "unclear":
        return <HelpCircle className="h-4 w-4 text-warning" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getExpectedOutcomeIcon = (outcome: string) => {
    switch (outcome) {
      case "bullish":
        return <TrendingUp className="h-4 w-4 text-profit" />;
      case "bearish":
        return <TrendingDown className="h-4 w-4 text-loss" />;
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{category.name}</h1>
          <p className="text-muted-foreground">
            {category.description || "Track and analyze your observations"}
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Observation
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>New Observation</DialogTitle>
            </DialogHeader>
            <ObservationForm
              categoryId={category.id}
              onSuccess={() => {
                setIsAddDialogOpen(false);
                router.refresh();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">Total Observations</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-profit">{stats.playedOut}</div>
            <p className="text-xs text-muted-foreground">Played Out</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-loss">{stats.didNotPlay}</div>
            <p className="text-xs text-muted-foreground">Did Not Play</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-warning">{stats.unclear}</div>
            <p className="text-xs text-muted-foreground">Unclear</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div
              className={cn(
                "text-2xl font-bold",
                stats.successRate >= 50 ? "text-profit" : "text-loss"
              )}
            >
              {stats.successRate.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Success Rate</p>
          </CardContent>
        </Card>
      </div>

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
              <p className="text-muted-foreground mb-4">
                Start tracking your observations for {category.name}
              </p>
              <Button onClick={() => setIsAddDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add First Observation
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {observations.map((observation) => {
                const allImages = observation.images || [];
                const beforeImages = allImages.filter(img => img.type === "before");
                const afterImages = allImages.filter(img => img.type === "after");
                // If no type-filtered images but we have images, show them all in "before" column
                const hasImages = allImages.length > 0;
                const displayBeforeImages = beforeImages.length > 0 ? beforeImages : (afterImages.length === 0 ? allImages : []);
                const displayAfterImages = afterImages;

                return (
                  <div
                    key={observation.id}
                    className="p-4 rounded-lg border border-border hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          {getResultIcon(observation.result)}
                          <span className="font-medium">
                            {format(new Date(observation.date), "MMM d, yyyy HH:mm")}
                          </span>
                          {observation.ticker && (
                            <Badge variant="outline" className="flex items-center gap-1">
                              <CryptoIcon symbol={observation.ticker} size="sm" />
                              {observation.ticker}
                            </Badge>
                          )}
                          <div className="flex items-center gap-1">
                            {getExpectedOutcomeIcon(observation.expectedOutcome)}
                            <span className="text-xs text-muted-foreground capitalize">
                              {observation.expectedOutcome}
                            </span>
                          </div>
                          {hasImages && (
                            <Badge variant="outline" className="text-xs">
                              <ImageIcon className="h-3 w-3 mr-1" />
                              {allImages.length}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {observation.description}
                        </p>

                        {/* Before/After Notes and Images */}
                        {(hasImages || observation.notesBefore || observation.notesAfter) && (
                          <div className="grid grid-cols-2 gap-4 mt-3 pt-3 border-t border-border">
                            {/* Before Column */}
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-blue-500 uppercase tracking-wide">Before</p>
                              {observation.notesBefore && (
                                <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                                  {observation.notesBefore}
                                </p>
                              )}
                              {displayBeforeImages.length > 0 && (
                                <div className="grid gap-2">
                                  {displayBeforeImages.map((img) => (
                                    <button key={img.id} type="button" onClick={() => setLightbox({ images: allImages, index: allImages.indexOf(img) })} className="w-full aspect-video rounded-lg overflow-hidden bg-muted border border-border group cursor-zoom-in">
                                      <img src={img.path} alt="Before" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                    </button>
                                  ))}
                                </div>
                              )}
                              {!observation.notesBefore && displayBeforeImages.length === 0 && (
                                <p className="text-xs text-muted-foreground italic">No content</p>
                              )}
                            </div>

                            {/* After Column */}
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-profit uppercase tracking-wide">After</p>
                              {observation.notesAfter && (
                                <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                                  {observation.notesAfter}
                                </p>
                              )}
                              {displayAfterImages.length > 0 && (
                                <div className="grid gap-2">
                                  {displayAfterImages.map((img) => (
                                    <button key={img.id} type="button" onClick={() => setLightbox({ images: allImages, index: allImages.indexOf(img) })} className="w-full aspect-video rounded-lg overflow-hidden bg-muted border border-border group cursor-zoom-in">
                                      <img src={img.path} alt="After" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                    </button>
                                  ))}
                                </div>
                              )}
                              {!observation.notesAfter && displayAfterImages.length === 0 && (
                                <p className="text-xs text-muted-foreground italic">No content</p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Quick Result Buttons */}
                        {!observation.result && (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-profit hover:text-profit hover:bg-profit/10"
                              onClick={() =>
                                handleUpdateResult(observation.id, "played_out")
                              }
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-loss hover:text-loss hover:bg-loss/10"
                              onClick={() =>
                                handleUpdateResult(observation.id, "did_not_play")
                              }
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-warning hover:text-warning hover:bg-warning/10"
                              onClick={() =>
                                handleUpdateResult(observation.id, "unclear")
                              }
                            >
                              <HelpCircle className="h-4 w-4" />
                            </Button>
                          </div>
                        )}

                        {observation.result && (
                          <Badge
                            variant={
                              observation.result === "played_out"
                                ? "default"
                                : "secondary"
                            }
                            className={cn(
                              observation.result === "played_out" &&
                                "bg-profit text-white",
                              observation.result === "did_not_play" &&
                                "bg-loss text-white",
                              observation.result === "unclear" &&
                                "bg-warning text-white"
                            )}
                          >
                            {observation.result === "played_out"
                              ? "Played Out"
                              : observation.result === "did_not_play"
                              ? "Did Not Play"
                              : "Unclear"}
                          </Badge>
                        )}

                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-foreground"
                          onClick={() => {
                            setEditingObservation(observation);
                            setIsEditDialogOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(observation.id)}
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

      {lightbox && (
        <ObservationLightbox images={lightbox.images} startIndex={lightbox.index} onClose={() => setLightbox(null)} />
      )}

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Observation</DialogTitle>
          </DialogHeader>
          {editingObservation && (
            <ObservationForm
              categoryId={category.id}
              initialData={{
                id: editingObservation.id,
                date: new Date(editingObservation.date),
                ticker: editingObservation.ticker || "",
                description: editingObservation.description,
                expectedOutcome: editingObservation.expectedOutcome as "bullish" | "bearish" | "neutral",
                result: editingObservation.result as "played_out" | "did_not_play" | "unclear" | undefined,
                notesBefore: editingObservation.notesBefore || "",
                notesAfter: editingObservation.notesAfter || "",
                images: editingObservation.images,
              }}
              onSuccess={() => {
                setIsEditDialogOpen(false);
                setEditingObservation(null);
                router.refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
