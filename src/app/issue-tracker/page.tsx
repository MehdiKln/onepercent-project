"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { AlertTriangle, TrendingDown, ExternalLink, Plus, Trash2, ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  EXECUTION_ISSUES,
  RISK_ISSUES,
  MANAGEMENT_ISSUES,
  ISSUE_EMOTIONS,
  ALL_ISSUES,
  type TradeIssue,
  type IssueEmotion,
  type IssueDefinition,
} from "@/types";

// ── Types ──────────────────────────────────────────────────────────────────

interface TradeWithIssues {
  id: string;
  ticker: string;
  date: string;
  result?: string;
  issues: TradeIssue[];
  issueEmotions: IssueEmotion[];
}

interface IssueEntry {
  tradeId: string;
  ticker: string;
  date: string;
  result?: string;
}

type IssueMap = Record<string, IssueEntry[]>;

interface DevSheet {
  id: string;
  date: string;
  issueKey?: string | null;
  identifyIssue?: string | null;
  rootCause?: string | null;
  challengeIssue?: string | null;
  actionPlan?: string | null;
  expectedOutcome?: string | null;
}

type DevSheetForm = Omit<DevSheet, "id" | "date">;

// ── Helpers ─────────────────────────────────────────────────────────────────

function tradeLabel(ticker: string, date: string) {
  const d = new Date(date);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${ticker[0].toUpperCase()}${yyyy}${mm}${dd}`;
}

function resultColor(result?: string) {
  if (result === "Win") return "text-green-500";
  if (result === "Loss") return "text-red-500";
  if (result === "Breakeven") return "text-yellow-500";
  return "text-muted-foreground";
}

// ── Issue Table ──────────────────────────────────────────────────────────────

interface IssueTableProps {
  title: string;
  color: string;
  issues: IssueDefinition[];
  issueMap: IssueMap;
}

function IssueTable({ title, color, issues, issueMap }: IssueTableProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <span className={cn("w-2.5 h-2.5 rounded-full", color)} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-2.5 font-medium text-muted-foreground w-48 text-xs">Issue</th>
                <th className="text-center px-3 py-2.5 font-medium text-muted-foreground text-xs w-8">#</th>
                {[1, 2, 3, 4, 5].map((n) => (
                  <th key={n} className="text-center px-3 py-2.5 font-medium text-muted-foreground text-xs min-w-[80px]">
                    {n}
                  </th>
                ))}
                <th className="text-left px-4 py-2.5 font-medium text-muted-foreground text-xs">Autres</th>
              </tr>
            </thead>
            <tbody>
              {issues.map((issue) => {
                const entries = issueMap[issue.key] || [];
                const count = entries.length;
                const isPattern = count >= 5;
                return (
                  <tr key={issue.key} className={cn("border-b border-border/50 hover:bg-muted/20 transition-colors", isPattern && "bg-red-500/5")}>
                    <td className="px-4 py-2.5 text-xs font-medium">
                      <div className="flex items-center gap-1.5">
                        {isPattern && <AlertTriangle className="h-3 w-3 text-red-500 shrink-0" />}
                        {issue.label}
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      {count > 0 && (
                        <Badge variant="secondary" className={cn("text-xs px-1.5 py-0", isPattern ? "bg-red-500/20 text-red-400" : "bg-muted text-muted-foreground")}>
                          {count}
                        </Badge>
                      )}
                    </td>
                    {[0, 1, 2, 3, 4].map((i) => {
                      const entry = entries[i];
                      return (
                        <td key={i} className="text-center px-3 py-2.5">
                          {entry ? (
                            <Link
                              href={`/trades/${entry.tradeId}`}
                              className={cn("inline-flex items-center gap-0.5 text-xs font-mono font-medium px-1.5 py-0.5 rounded bg-muted hover:bg-muted/70 transition-colors", resultColor(entry.result))}
                              title={`${entry.ticker} — ${format(new Date(entry.date), "dd/MM/yy")}`}
                            >
                              {tradeLabel(entry.ticker, entry.date)}
                            </Link>
                          ) : (
                            <span className="text-border text-xs">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-4 py-2.5">
                      {entries.length > 5 && (
                        <div className="flex flex-wrap gap-1">
                          {entries.slice(5).map((entry) => (
                            <Link
                              key={entry.tradeId}
                              href={`/trades/${entry.tradeId}`}
                              className={cn("inline-flex items-center gap-0.5 text-xs font-mono font-medium px-1.5 py-0.5 rounded bg-muted hover:bg-muted/70 transition-colors", resultColor(entry.result))}
                              title={`${entry.ticker} — ${format(new Date(entry.date), "dd/MM/yy")}`}
                            >
                              {tradeLabel(entry.ticker, entry.date)}
                            </Link>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Dev Sheet Form ────────────────────────────────────────────────────────────

const EMPTY_FORM: DevSheetForm = {
  issueKey: null,
  identifyIssue: "",
  rootCause: "",
  challengeIssue: "",
  actionPlan: "",
  expectedOutcome: "",
};

const STEPS = [
  {
    key: "identifyIssue" as keyof DevSheetForm,
    number: 1,
    title: "Identify the Emotional Issue",
    placeholder: "Describe the problem or emotional reaction that affected your decision-making during the trade...",
  },
  {
    key: "rootCause" as keyof DevSheetForm,
    number: 2,
    title: "Understanding the Root Cause",
    placeholder: "Why do you think, feel, or react this way? What triggered the emotional response?",
  },
  {
    key: "challengeIssue" as keyof DevSheetForm,
    number: 3,
    title: "Challenge Your Issue",
    placeholder: "Why is the logic behind your emotional reaction flawed? What assumptions or biases contributed to it?",
  },
  {
    key: "actionPlan" as keyof DevSheetForm,
    number: 4,
    title: "Action Plan for Improvement",
    placeholder: "What specific action or strategy will resolve this issue? How will you approach it differently next time?",
  },
  {
    key: "expectedOutcome" as keyof DevSheetForm,
    number: 5,
    title: "Expected Outcome and Future Approach",
    placeholder: "Why is this new approach more effective? What is the expected outcome if you implement this strategy?",
  },
];

interface DevSheetDialogProps {
  editing?: DevSheet | null;
  onSaved: (sheet: DevSheet) => void;
  trigger: React.ReactNode;
}

function DevSheetDialog({ editing, onSaved, trigger }: DevSheetDialogProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<DevSheetForm>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(editing ? {
        issueKey: editing.issueKey ?? null,
        identifyIssue: editing.identifyIssue ?? "",
        rootCause: editing.rootCause ?? "",
        challengeIssue: editing.challengeIssue ?? "",
        actionPlan: editing.actionPlan ?? "",
        expectedOutcome: editing.expectedOutcome ?? "",
      } : EMPTY_FORM);
    }
  }, [open, editing]);

  async function handleSave() {
    setIsSaving(true);
    try {
      const url = editing ? `/api/development-sheets/${editing.id}` : "/api/development-sheets";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      const saved = await res.json();
      onSaved(saved);
      setOpen(false);
      toast.success(editing ? "Fiche mise à jour" : "Fiche créée");
    } catch {
      toast.error("Erreur lors de la sauvegarde");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Modifier la fiche" : "Nouvelle fiche"}</DialogTitle>
          <p className="text-xs text-muted-foreground">Mental Mindset Development Sheet</p>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* Emotion selector */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Émotion concernée (optionnel)</Label>
            <Select
              value={form.issueKey ?? "none"}
              onValueChange={(v) => setForm((f) => ({ ...f, issueKey: v === "none" ? null : v }))}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Sélectionner une émotion" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Aucune</SelectItem>
                {ISSUE_EMOTIONS.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* 5 sections */}
          {STEPS.map((step) => (
            <div key={step.key} className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                  {step.number}
                </span>
                {step.title}
              </Label>
              <Textarea
                value={(form[step.key] as string) ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, [step.key]: e.target.value }))}
                placeholder={step.placeholder}
                className="min-h-[80px] text-sm resize-none"
              />
            </div>
          ))}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Sauvegarde..." : editing ? "Mettre à jour" : "Créer la fiche"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Dev Sheet Card ────────────────────────────────────────────────────────────

interface DevSheetCardProps {
  sheet: DevSheet;
  onUpdated: (sheet: DevSheet) => void;
  onDeleted: (id: string) => void;
}

function DevSheetCard({ sheet, onUpdated, onDeleted }: DevSheetCardProps) {
  const [expanded, setExpanded] = useState(false);
  const issueLabel = sheet.issueKey && ISSUE_EMOTIONS.includes(sheet.issueKey as IssueEmotion) ? sheet.issueKey : null;

  async function handleDelete() {
    try {
      const res = await fetch(`/api/development-sheets/${sheet.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      onDeleted(sheet.id);
      toast.success("Fiche supprimée");
    } catch {
      toast.error("Erreur lors de la suppression");
    }
  }

  const filledSections = STEPS.filter((s) => !!(sheet[s.key as keyof DevSheet] as string)?.trim()).length;

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <button onClick={() => setExpanded((e) => !e)} className="mt-0.5 text-muted-foreground hover:text-foreground transition-colors shrink-0">
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">{format(new Date(sheet.date), "dd MMM yyyy")}</span>
                {issueLabel && (
                  <Badge variant="outline" className="text-xs px-2 py-0 border-orange-500/40 text-orange-400">
                    {issueLabel}
                  </Badge>
                )}
                <Badge variant="secondary" className="text-xs px-1.5 py-0">
                  {filledSections}/5 sections
                </Badge>
              </div>
              {/* Preview of first filled section */}
              {!expanded && sheet.identifyIssue && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{sheet.identifyIssue}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <DevSheetDialog
              editing={sheet}
              onSaved={onUpdated}
              trigger={
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              }
            />
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-red-500" onClick={handleDelete}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="px-4 pb-4 pt-0 ml-7 space-y-4">
          {STEPS.map((step) => {
            const value = sheet[step.key as keyof DevSheet] as string | null;
            if (!value?.trim()) return null;
            return (
              <div key={step.key} className="space-y-1">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                    {step.number}
                  </span>
                  {step.title}
                </p>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap pl-5 border-l-2 border-border">
                  {value}
                </p>
              </div>
            );
          })}
        </CardContent>
      )}
    </Card>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function IssueTrackerPage() {
  const [trades, setTrades] = useState<TradeWithIssues[]>([]);
  const [sheets, setSheets] = useState<DevSheet[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchAll() {
      try {
        const [tradesRes, sheetsRes] = await Promise.all([
          fetch("/api/trades"),
          fetch("/api/development-sheets"),
        ]);
        const tradesData = tradesRes.ok ? await tradesRes.json() : [];
        const sheetsRaw = sheetsRes.ok ? await sheetsRes.json() : [];
        const sheetsData = Array.isArray(sheetsRaw) ? sheetsRaw : [];

        console.log("[IssueTracker] sample trade issues field:", tradesData[0]?.issues, tradesData[0]?.issueEmotions);

        const mapped: TradeWithIssues[] = tradesData.map((t: Record<string, unknown>) => ({
          id: t.id as string,
          ticker: t.ticker as string,
          date: t.date as string,
          result: t.result as string | undefined,
          issues: (() => { try { return JSON.parse(t.issues as string || "[]"); } catch { return []; } })(),
          issueEmotions: (() => { try { return JSON.parse(t.issueEmotions as string || "[]"); } catch { return []; } })(),
        }));

        const withIssues = mapped.filter((t) => t.issues.length > 0);
        console.log("[IssueTracker] trades with issues:", withIssues.length, "/", mapped.length);
        setTrades(withIssues);
        setSheets(sheetsData);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    }
    fetchAll();
  }, []);

  // Build issue map
  const issueMap: IssueMap = {};
  for (const issue of ALL_ISSUES) issueMap[issue.key] = [];
  const sorted = [...trades].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  for (const trade of sorted) {
    for (const issueKey of trade.issues) {
      if (!issueMap[issueKey]) issueMap[issueKey] = [];
      issueMap[issueKey].push({ tradeId: trade.id, ticker: trade.ticker, date: trade.date, result: trade.result });
    }
  }

  // Stats
  const totalIssues = trades.reduce((acc, t) => acc + t.issues.length, 0);
  const topIssue = Object.entries(issueMap).sort(([, a], [, b]) => b.length - a.length).filter(([, v]) => v.length > 0)[0];
  const topIssueLabel = topIssue ? ALL_ISSUES.find((i) => i.key === topIssue[0])?.label : null;
  const emotionCount: Record<string, number> = {};
  for (const trade of trades) for (const e of trade.issueEmotions) emotionCount[e] = (emotionCount[e] || 0) + 1;
  const topEmotion = Object.entries(emotionCount).sort(([, a], [, b]) => b - a)[0];
  const patterns = Object.entries(issueMap).filter(([, v]) => v.length >= 5).map(([k]) => ALL_ISSUES.find((i) => i.key === k)?.label).filter(Boolean);

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="tracker">
        {/* Header tabs */}
        <TabsList className="h-auto w-full bg-transparent p-0 gap-3 flex">
          <TabsTrigger
            value="tracker"
            className="flex-1 flex-col items-start text-left h-auto px-5 py-4 rounded-lg border border-border bg-card data-[state=active]:border-primary/50 data-[state=active]:bg-primary/5 data-[state=active]:shadow-none hover:bg-muted/50 transition-colors"
          >
            <span className="text-2xl font-bold tracking-tight">Issue Tracker</span>
            <span className="text-sm text-muted-foreground font-normal mt-1 whitespace-normal text-left">
              Suivi des erreurs d&apos;exécution, de gestion du risque et de management des trades.
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="development"
            className="flex-1 flex-col items-start text-left h-auto px-5 py-4 rounded-lg border border-border bg-card data-[state=active]:border-primary/50 data-[state=active]:bg-primary/5 data-[state=active]:shadow-none hover:bg-muted/50 transition-colors"
          >
            <span className="text-2xl font-bold tracking-tight">Development Sheet</span>
            <span className="text-sm text-muted-foreground font-normal mt-1 whitespace-normal text-left">
              Mental Mindset Development Sheet to fix the issues encountered.
            </span>
          </TabsTrigger>
        </TabsList>

        {/* ── Tab : Issue Tracker ─────────────────────────────────────────── */}
        <TabsContent value="tracker" className="space-y-6 mt-6">
          {/* Pattern warnings */}
          {patterns.length > 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3">
              <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-red-500">Pattern détecté — </span>
                <span className="text-muted-foreground">{patterns.join(", ")} apparaît 5+ fois. Il est temps d'analyser pourquoi.</span>
              </div>
            </div>
          )}

          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1">Trades avec issues</p>
                <p className="text-2xl font-bold">{trades.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1">Total issues</p>
                <p className="text-2xl font-bold">{totalIssues}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1">Issue la plus fréquente</p>
                <p className="text-sm font-semibold leading-tight mt-1">
                  {topIssueLabel
                    ? <>{topIssueLabel} <span className="text-muted-foreground font-normal">({topIssue[1].length}x)</span></>
                    : <span className="text-muted-foreground font-normal">—</span>}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground mb-1">Émotion dominante</p>
                <p className="text-sm font-semibold leading-tight mt-1">
                  {topEmotion
                    ? <>{topEmotion[0]} <span className="text-muted-foreground font-normal">({topEmotion[1]}x)</span></>
                    : <span className="text-muted-foreground font-normal">—</span>}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Issue tables */}
          {trades.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-3">
                <TrendingDown className="h-10 w-10 text-muted-foreground/40" />
                <p className="text-muted-foreground text-sm">
                  Aucun trade avec issues pour l'instant.<br />
                  Coche des issues dans le formulaire de trade pour les voir apparaître ici.
                </p>
                <Link href="/trades/new" className="text-xs text-primary hover:underline flex items-center gap-1">
                  <ExternalLink className="h-3 w-3" />
                  Ajouter un trade
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Win</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Loss</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500 inline-block" /> Breakeven</span>
                <span className="ml-auto flex items-center gap-1"><AlertTriangle className="h-3 w-3 text-red-500" /> Pattern ≥ 5 occurrences</span>
              </div>
              <IssueTable title="Trade Execution" color="bg-orange-500" issues={EXECUTION_ISSUES} issueMap={issueMap} />
              <IssueTable title="Risk Management" color="bg-red-500" issues={RISK_ISSUES} issueMap={issueMap} />
              <IssueTable title="Trade Management" color="bg-yellow-500" issues={MANAGEMENT_ISSUES} issueMap={issueMap} />

              {Object.keys(emotionCount).length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                      Émotions liées aux issues
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {ISSUE_EMOTIONS.map((emotion) => {
                        const count = emotionCount[emotion] || 0;
                        if (count === 0) return null;
                        return (
                          <div key={emotion} className="flex items-center gap-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20 px-3 py-1.5">
                            <span className="text-xs font-medium text-purple-300">{emotion}</span>
                            <Badge variant="secondary" className="text-xs px-1.5 py-0 bg-purple-500/20 text-purple-300">{count}x</Badge>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── Tab : Development Sheet ─────────────────────────────────────── */}
        <TabsContent value="development" className="space-y-4 mt-6">
          <div className="flex items-start justify-between">
            <div />
            <DevSheetDialog
              onSaved={(sheet) => setSheets((prev) => [sheet, ...prev])}
              trigger={
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Nouvelle fiche
                </Button>
              }
            />
          </div>

          {sheets.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10 text-center gap-2">
                <p className="text-muted-foreground text-sm">Aucune fiche de développement pour l'instant.</p>
                <p className="text-xs text-muted-foreground/60">
                  Crée une fiche pour analyser et résoudre une issue identifiée.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {sheets.map((sheet) => (
                <DevSheetCard
                  key={sheet.id}
                  sheet={sheet}
                  onUpdated={(updated) => setSheets((prev) => prev.map((s) => s.id === updated.id ? updated : s))}
                  onDeleted={(id) => setSheets((prev) => prev.filter((s) => s.id !== id))}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
