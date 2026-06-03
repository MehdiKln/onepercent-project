"use client";

import { useEffect, useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface RawTrade {
  id: string;
  ticker: string;
  date: string;
  result: string | null;
  realizedRR: number | null;
  pnlDollar: number | null;
  setupType: string | null;
  location: string | null;
  triggers: string;
  portfolio: string;
  session: string | null;
  direction: string | null;
  regime: string | null;
  trendAlignment: string | null;
}

interface ProcessedTrade extends RawTrade {
  parsedTriggers: string[];
  isWin: boolean;
}

function getSubsets(arr: string[], minSize = 2): string[][] {
  const result: string[][] = [];
  const n = arr.length;
  for (let mask = 0; mask < (1 << n); mask++) {
    const subset: string[] = [];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) subset.push(arr[i]);
    }
    if (subset.length >= minSize) result.push(subset.sort());
  }
  return result;
}

function winrateColor(wr: number) {
  if (wr >= 60) return "text-emerald-400";
  if (wr >= 45) return "text-yellow-400";
  return "text-red-400";
}

function rrColor(r: number) {
  if (r > 0) return "text-emerald-400";
  if (r < 0) return "text-red-400";
  return "text-muted-foreground";
}

function computeStats(ts: ProcessedTrade[]) {
  const wins = ts.filter((t) => t.isWin).length;
  const winrate = ts.length > 0 ? (wins / ts.length) * 100 : 0;
  const rrValues = ts.map((t) => t.realizedRR).filter((r): r is number => r !== null);
  const avgR = rrValues.length > 0 ? rrValues.reduce((a, b) => a + b, 0) / rrValues.length : null;
  const totalR = rrValues.length > 0 ? rrValues.reduce((a, b) => a + b, 0) : null;
  return { count: ts.length, wins, winrate, avgR, totalR };
}

function computeBreakdown(trades: ProcessedTrade[], key: keyof ProcessedTrade) {
  const map = new Map<string, ProcessedTrade[]>();
  for (const t of trades) {
    const val = t[key] as string | null;
    if (!val) continue;
    if (!map.has(val)) map.set(val, []);
    map.get(val)!.push(t);
  }
  return Array.from(map.entries())
    .map(([label, ts]) => ({ label, ...computeStats(ts) }))
    .sort((a, b) => b.count - a.count);
}

function BreakdownCard({
  title,
  rows,
  emptyMessage,
  children,
}: {
  title: string;
  rows: ReturnType<typeof computeBreakdown>;
  emptyMessage: string;
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">{emptyMessage}</p>
        ) : (
          <>
            {children}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Label</TableHead>
                  <TableHead className="text-right">Trades</TableHead>
                  <TableHead className="text-right">W / L</TableHead>
                  <TableHead className="text-right">Winrate</TableHead>
                  <TableHead className="text-right">Avg R</TableHead>
                  <TableHead className="text-right">Total R</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.label}>
                    <TableCell className="font-medium">{row.label}</TableCell>
                    <TableCell className="text-right">{row.count}</TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {row.wins} / {row.count - row.wins}
                    </TableCell>
                    <TableCell className={`text-right font-medium ${winrateColor(row.winrate)}`}>
                      {row.winrate.toFixed(1)}%
                    </TableCell>
                    <TableCell className={`text-right ${row.avgR !== null ? rrColor(row.avgR) : "text-muted-foreground"}`}>
                      {row.avgR !== null ? row.avgR.toFixed(2) + "R" : "—"}
                    </TableCell>
                    <TableCell className={`text-right ${row.totalR !== null ? rrColor(row.totalR) : "text-muted-foreground"}`}>
                      {row.totalR !== null ? row.totalR.toFixed(2) + "R" : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}

const CONTEXT_DIMENSIONS = [
  { value: "session", label: "Session" },
  { value: "direction", label: "Direction" },
  { value: "regime", label: "Volatility Regime" },
  { value: "trendAlignment", label: "Trend Alignment" },
] as const;

type ContextDimension = (typeof CONTEXT_DIMENSIONS)[number]["value"];

const SPLIT_OPTIONS = [
  { value: "session", label: "Session" },
  { value: "direction", label: "Direction" },
  { value: "regime", label: "Volatility Regime" },
  { value: "trendAlignment", label: "Trend Alignment" },
  { value: "setupType", label: "Setup Type" },
] as const;

type SplitKey = (typeof SPLIT_OPTIONS)[number]["value"];

export default function EdgeDiscoveryPage() {
  const [trades, setTrades] = useState<ProcessedTrade[]>([]);
  const [loading, setLoading] = useState(true);

  // Shared filters
  const [filterAsset, setFilterAsset] = useState<string>("all");
  const [filterFrom, setFilterFrom] = useState<string>("");
  const [filterTo, setFilterTo] = useState<string>("");
  const [filterSetupType, setFilterSetupType] = useState<string>("all");
  const [filterResult, setFilterResult] = useState<string>("all");

  // Setup & Trigger sub-view
  const [setupView, setSetupView] = useState<string>("by-setup");

  // Context sub-view
  const [contextView, setContextView] = useState<ContextDimension>("session");

  // Combined filters (each dimension independently)
  const [cSetupType, setCSetupType] = useState<string>("all");
  const [cSession, setCSession] = useState<string>("all");
  const [cDirection, setCDirection] = useState<string>("all");
  const [cRegime, setCRegime] = useState<string>("all");
  const [cTrendAlignment, setCTrendAlignment] = useState<string>("all");
  const [cTrigger, setCTrigger] = useState<string>("all");
  const [splitBy, setSplitBy] = useState<SplitKey>("session");

  useEffect(() => {
    fetch("/api/trades")
      .then((r) => r.json())
      .then((all: RawTrade[]) => {
        const data = all.filter((t) => t.portfolio === "manual");
        const processed: ProcessedTrade[] = data.map((t) => {
          let parsedTriggers: string[] = [];
          try { parsedTriggers = JSON.parse(t.triggers || "[]"); } catch { parsedTriggers = []; }
          const isWin = t.result === "Win" || (t.pnlDollar !== null && t.pnlDollar > 0);
          return { ...t, parsedTriggers, isWin };
        });
        setTrades(processed);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const allAssets = useMemo(() => Array.from(new Set(trades.map((t) => t.ticker))).sort(), [trades]);
  const allSetupTypes = useMemo(
    () => Array.from(new Set(trades.map((t) => t.setupType).filter(Boolean) as string[])).sort(),
    [trades]
  );

  const filtered = useMemo(() => {
    return trades.filter((t) => {
      if (filterAsset !== "all" && t.ticker !== filterAsset) return false;
      if (filterFrom && new Date(t.date) < new Date(filterFrom)) return false;
      if (filterTo && new Date(t.date) > new Date(filterTo + "T23:59:59")) return false;
      if (filterSetupType !== "all" && t.setupType !== filterSetupType) return false;
      if (filterResult === "win" && !t.isWin) return false;
      if (filterResult === "loss" && t.isWin) return false;
      return true;
    });
  }, [trades, filterAsset, filterFrom, filterTo, filterSetupType, filterResult]);

  // ── Setup & Trigger computations ──────────────────────────────────────────

  const setupFiltered = useMemo(
    () => filtered.filter((t) => t.setupType || t.parsedTriggers.length > 0),
    [filtered]
  );

  const bySetup = useMemo(() => {
    const map = new Map<string, ProcessedTrade[]>();
    for (const t of setupFiltered) {
      if (!t.setupType) continue;
      if (!map.has(t.setupType)) map.set(t.setupType, []);
      map.get(t.setupType)!.push(t);
    }
    return Array.from(map.entries())
      .map(([setupType, ts]) => ({ setupType, ...computeStats(ts) }))
      .sort((a, b) => b.count - a.count);
  }, [setupFiltered]);

  const byTrigger = useMemo(() => {
    const map = new Map<string, ProcessedTrade[]>();
    for (const t of setupFiltered) {
      for (const trigger of t.parsedTriggers) {
        if (!map.has(trigger)) map.set(trigger, []);
        map.get(trigger)!.push(t);
      }
    }
    return Array.from(map.entries())
      .map(([trigger, ts]) => ({ trigger, ...computeStats(ts) }))
      .sort((a, b) => b.count - a.count);
  }, [setupFiltered]);

  const triggerCombos = useMemo(() => {
    const map = new Map<string, ProcessedTrade[]>();
    for (const t of setupFiltered) {
      if (t.parsedTriggers.length < 2) continue;
      for (const subset of getSubsets(t.parsedTriggers, 2)) {
        const key = subset.join(" + ");
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(t);
      }
    }
    return Array.from(map.entries())
      .filter(([, ts]) => ts.length >= 5)
      .map(([combo, ts]) => ({ combo, ...computeStats(ts) }))
      .sort((a, b) => b.winrate - a.winrate)
      .slice(0, 20);
  }, [setupFiltered]);

  const setupTriggerCombos = useMemo(() => {
    const setupMap = new Map<string, Map<string, ProcessedTrade[]>>();
    for (const t of setupFiltered) {
      if (!t.setupType) continue;
      if (!setupMap.has(t.setupType)) setupMap.set(t.setupType, new Map());
      const triggerMap = setupMap.get(t.setupType)!;
      if (t.parsedTriggers.length === 0) continue;
      const subsets = t.parsedTriggers.length >= 2 ? getSubsets(t.parsedTriggers, 2) : [t.parsedTriggers];
      for (const subset of subsets) {
        const key = subset.join(" + ");
        if (!triggerMap.has(key)) triggerMap.set(key, []);
        triggerMap.get(key)!.push(t);
      }
    }
    return Array.from(setupMap.entries()).map(([setup, triggerMap]) => ({
      setup,
      combos: Array.from(triggerMap.entries())
        .filter(([, ts]) => ts.length >= 2)
        .map(([combo, ts]) => ({ combo, ...computeStats(ts) }))
        .sort((a, b) => b.winrate - a.winrate)
        .slice(0, 5),
    }));
  }, [setupFiltered]);

  // ── Context computations ───────────────────────────────────────────────────

  const bySession = useMemo(() => computeBreakdown(filtered, "session"), [filtered]);
  const byDirection = useMemo(() => computeBreakdown(filtered, "direction"), [filtered]);
  const byRegime = useMemo(() => computeBreakdown(filtered, "regime"), [filtered]);
  const byTrendAlignment = useMemo(() => computeBreakdown(filtered, "trendAlignment"), [filtered]);

  const directionRatio = useMemo(() => {
    const longs = filtered.filter((t) => t.direction === "Long").length;
    const shorts = filtered.filter((t) => t.direction === "Short").length;
    return { longs, shorts, total: longs + shorts };
  }, [filtered]);

  // ── Combined computations ──────────────────────────────────────────────────

  // Unique values for combined filter dropdowns (from full trade list)
  const cSetupOptions = useMemo(() => Array.from(new Set(trades.map((t) => t.setupType).filter(Boolean) as string[])).sort(), [trades]);
  const cSessionOptions = useMemo(() => Array.from(new Set(trades.map((t) => t.session).filter(Boolean) as string[])).sort(), [trades]);
  const cDirectionOptions = ["Long", "Short"];
  const cRegimeOptions = ["Range Bound", "Trending"];
  const cTrendOptions = ["With Trend", "Against Trend"];
  const cTriggerOptions = useMemo(() => {
    const s = new Set<string>();
    for (const t of trades) { for (const tr of t.parsedTriggers) s.add(tr); }
    return Array.from(s).sort();
  }, [trades]);

  // Apply all combined filters
  const combinedBase = useMemo(() => {
    return filtered.filter((t) => {
      if (cSetupType !== "all" && t.setupType !== cSetupType) return false;
      if (cSession !== "all" && t.session !== cSession) return false;
      if (cDirection !== "all" && t.direction !== cDirection) return false;
      if (cRegime !== "all" && t.regime !== cRegime) return false;
      if (cTrendAlignment !== "all" && t.trendAlignment !== cTrendAlignment) return false;
      if (cTrigger !== "all" && !t.parsedTriggers.includes(cTrigger)) return false;
      return true;
    });
  }, [filtered, cSetupType, cSession, cDirection, cRegime, cTrendAlignment, cTrigger]);

  const combinedOverall = useMemo(() => computeStats(combinedBase), [combinedBase]);

  const combinedData = useMemo(() => {
    const map = new Map<string, ProcessedTrade[]>();
    for (const t of combinedBase) {
      const v = t[splitBy as keyof ProcessedTrade] as string | null;
      if (!v) continue;
      if (!map.has(v)) map.set(v, []);
      map.get(v)!.push(t);
    }
    return Array.from(map.entries())
      .map(([label, ts]) => ({ label, ...computeStats(ts) }))
      .sort((a, b) => b.count - a.count);
  }, [combinedBase, splitBy]);

  const activeFiltersCount = [cSetupType, cSession, cDirection, cRegime, cTrendAlignment, cTrigger].filter((v) => v !== "all").length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-muted-foreground">Loading trades...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Edge Discovery</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Analyze your trading edge by setup type, triggers, and combinations.
        </p>
      </div>

      <Tabs defaultValue="setup-trigger">
        {/* Tab headers — same style as Issue Tracker */}
        <TabsList className="h-auto w-full bg-transparent p-0 gap-3 flex">
          <TabsTrigger
            value="setup-trigger"
            className="flex-1 flex-col items-start text-left h-auto px-5 py-4 rounded-lg border border-border bg-card data-[state=active]:border-primary/50 data-[state=active]:bg-primary/5 data-[state=active]:shadow-none hover:bg-muted/50 transition-colors"
          >
            <span className="font-semibold text-sm">Setup &amp; Trigger</span>
            <span className="text-xs text-muted-foreground font-normal mt-0.5">
              Performance by setup type, triggers, and combinations.
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="context"
            className="flex-1 flex-col items-start text-left h-auto px-5 py-4 rounded-lg border border-border bg-card data-[state=active]:border-primary/50 data-[state=active]:bg-primary/5 data-[state=active]:shadow-none hover:bg-muted/50 transition-colors"
          >
            <span className="font-semibold text-sm">Context</span>
            <span className="text-xs text-muted-foreground font-normal mt-0.5">
              Winrate by session, direction, regime, and trend alignment.
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="combined"
            className="flex-1 flex-col items-start text-left h-auto px-5 py-4 rounded-lg border border-border bg-card data-[state=active]:border-primary/50 data-[state=active]:bg-primary/5 data-[state=active]:shadow-none hover:bg-muted/50 transition-colors"
          >
            <span className="font-semibold text-sm">Combined</span>
            <span className="text-xs text-muted-foreground font-normal mt-0.5">
              Cross-analysis — e.g. how a setup performs per session.
            </span>
          </TabsTrigger>
        </TabsList>

        {/* ── Shared Filters ────────────────────────────────────────────────── */}
        <div className="mt-6">
          <Card>
            <CardContent className="pt-4">
              <div className="flex flex-wrap gap-3">
                <div className="w-40">
                  <Select value={filterAsset} onValueChange={setFilterAsset}>
                    <SelectTrigger><SelectValue placeholder="Asset" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Assets</SelectItem>
                      {allAssets.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} className="w-36 text-sm" />
                  <span className="text-muted-foreground text-sm">–</span>
                  <Input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} className="w-36 text-sm" />
                </div>
                <div className="w-36">
                  <Select value={filterResult} onValueChange={setFilterResult}>
                    <SelectTrigger><SelectValue placeholder="Result" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Results</SelectItem>
                      <SelectItem value="win">Win</SelectItem>
                      <SelectItem value="loss">Loss</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center">
                  <Badge variant="secondary" className="text-xs">
                    {filtered.length} trade{filtered.length !== 1 ? "s" : ""}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Tab 1: Setup & Trigger ─────────────────────────────────────────── */}
        <TabsContent value="setup-trigger" className="space-y-4 mt-4">
          <div className="w-52">
            <Select value={setupView} onValueChange={setSetupView}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="by-setup">By Setup</SelectItem>
                <SelectItem value="by-trigger">By Trigger</SelectItem>
                <SelectItem value="trigger-combos">Trigger Combos</SelectItem>
                <SelectItem value="setup-trigger-combo">Setup + Trigger</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {setupView === "by-setup" && (
            <Card>
              <CardHeader><CardTitle className="text-base">Performance by Setup Type</CardTitle></CardHeader>
              <CardContent>
                {bySetup.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No data. Add trades with a Setup Type.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Setup Type</TableHead>
                        <TableHead className="text-right">Trades</TableHead>
                        <TableHead className="text-right">Winrate</TableHead>
                        <TableHead className="text-right">Avg R</TableHead>
                        <TableHead className="text-right">Total R</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bySetup.map((row) => (
                        <TableRow key={row.setupType}>
                          <TableCell className="font-medium">{row.setupType}</TableCell>
                          <TableCell className="text-right">{row.count}</TableCell>
                          <TableCell className={`text-right font-medium ${winrateColor(row.winrate)}`}>{row.winrate.toFixed(1)}%</TableCell>
                          <TableCell className={`text-right ${row.avgR !== null ? rrColor(row.avgR) : "text-muted-foreground"}`}>{row.avgR !== null ? row.avgR.toFixed(2) + "R" : "—"}</TableCell>
                          <TableCell className={`text-right ${row.totalR !== null ? rrColor(row.totalR) : "text-muted-foreground"}`}>{row.totalR !== null ? row.totalR.toFixed(2) + "R" : "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {setupView === "by-trigger" && (
            <Card>
              <CardHeader><CardTitle className="text-base">Performance by Trigger</CardTitle></CardHeader>
              <CardContent>
                {byTrigger.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">No trigger data.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Trigger</TableHead>
                        <TableHead className="text-right">Trades</TableHead>
                        <TableHead className="text-right">Winrate</TableHead>
                        <TableHead className="text-right">Avg R</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {byTrigger.map((row) => (
                        <TableRow key={row.trigger}>
                          <TableCell className="font-medium">{row.trigger}</TableCell>
                          <TableCell className="text-right">{row.count}</TableCell>
                          <TableCell className={`text-right font-medium ${winrateColor(row.winrate)}`}>{row.winrate.toFixed(1)}%</TableCell>
                          <TableCell className={`text-right ${row.avgR !== null ? rrColor(row.avgR) : "text-muted-foreground"}`}>{row.avgR !== null ? row.avgR.toFixed(2) + "R" : "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {setupView === "trigger-combos" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Top Trigger Combinations
                  <span className="ml-2 text-xs font-normal text-muted-foreground">(min 5 trades, top 20 by winrate)</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {triggerCombos.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">Not enough data (need ≥5 trades per combo).</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Trigger Combination</TableHead>
                        <TableHead className="text-right">Trades</TableHead>
                        <TableHead className="text-right">Winrate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {triggerCombos.map((row, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">
                            <div className="flex flex-wrap gap-1">
                              {row.combo.split(" + ").map((t) => <Badge key={t} variant="outline" className="text-xs">{t}</Badge>)}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">{row.count}</TableCell>
                          <TableCell className={`text-right font-medium ${winrateColor(row.winrate)}`}>{row.winrate.toFixed(1)}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {setupView === "setup-trigger-combo" && (
            <div className="space-y-4">
              {setupTriggerCombos.length === 0 ? (
                <Card><CardContent className="py-8 text-center"><p className="text-sm text-muted-foreground">No setup + trigger data available.</p></CardContent></Card>
              ) : (
                setupTriggerCombos.map(({ setup, combos }) => (
                  <Card key={setup}>
                    <CardHeader><CardTitle className="text-sm font-semibold">{setup}</CardTitle></CardHeader>
                    <CardContent>
                      {combos.length === 0 ? (
                        <p className="text-xs text-muted-foreground">Not enough trigger combinations (need min 2 trades per combo).</p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Trigger Combo</TableHead>
                              <TableHead className="text-right">Trades</TableHead>
                              <TableHead className="text-right">Winrate</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {combos.map((row, i) => (
                              <TableRow key={i}>
                                <TableCell className="font-medium">
                                  <div className="flex flex-wrap gap-1">
                                    {row.combo.split(" + ").map((t) => <Badge key={t} variant="outline" className="text-xs">{t}</Badge>)}
                                  </div>
                                </TableCell>
                                <TableCell className="text-right">{row.count}</TableCell>
                                <TableCell className={`text-right font-medium ${winrateColor(row.winrate)}`}>{row.winrate.toFixed(1)}%</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </TabsContent>

        {/* ── Tab 2: Context ─────────────────────────────────────────────────── */}
        <TabsContent value="context" className="space-y-4 mt-4">
          {/* Sub-selector */}
          <div className="w-52">
            <Select value={contextView} onValueChange={(v) => setContextView(v as ContextDimension)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CONTEXT_DIMENSIONS.map((d) => (
                  <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {contextView === "session" && (
            <BreakdownCard
              title="Performance by Session"
              rows={bySession}
              emptyMessage="No session data. Make sure trades have a session set."
            />
          )}

          {contextView === "direction" && (
            <BreakdownCard
              title="Performance by Direction"
              rows={byDirection}
              emptyMessage="No direction data."
            >
              {directionRatio.total > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Long {directionRatio.longs} ({((directionRatio.longs / directionRatio.total) * 100).toFixed(0)}%)</span>
                    <span>Short {directionRatio.shorts} ({((directionRatio.shorts / directionRatio.total) * 100).toFixed(0)}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden flex">
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(directionRatio.longs / directionRatio.total) * 100}%` }} />
                    <div className="h-full bg-red-500 flex-1" />
                  </div>
                </div>
              )}
            </BreakdownCard>
          )}

          {contextView === "regime" && (
            <BreakdownCard
              title="Performance by Volatility Regime"
              rows={byRegime}
              emptyMessage="No regime data. Set a Volatility Regime when logging trades."
            />
          )}

          {contextView === "trendAlignment" && (
            <BreakdownCard
              title="Performance by Trend Alignment"
              rows={byTrendAlignment}
              emptyMessage="No trend alignment data. Set Trend Alignment when logging trades."
            />
          )}
        </TabsContent>

        {/* ── Tab 3: Combined ────────────────────────────────────────────────── */}
        <TabsContent value="combined" className="space-y-4 mt-4">
          {/* Multi-dimensional filter panel */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                Filters
                {activeFiltersCount > 0 && (
                  <Badge variant="secondary" className="text-xs">{activeFiltersCount} active</Badge>
                )}
                {activeFiltersCount > 0 && (
                  <button
                    className="text-xs text-muted-foreground hover:text-foreground underline ml-auto"
                    onClick={() => { setCSetupType("all"); setCSession("all"); setCDirection("all"); setCRegime("all"); setCTrendAlignment("all"); setCTrigger("all"); }}
                  >
                    Reset all
                  </button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Setup Type</p>
                  <Select value={cSetupType} onValueChange={setCSetupType}>
                    <SelectTrigger className={cSetupType !== "all" ? "border-primary/50 bg-primary/5" : ""}><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {cSetupOptions.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Session</p>
                  <Select value={cSession} onValueChange={setCSession}>
                    <SelectTrigger className={cSession !== "all" ? "border-primary/50 bg-primary/5" : ""}><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {cSessionOptions.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Direction</p>
                  <Select value={cDirection} onValueChange={setCDirection}>
                    <SelectTrigger className={cDirection !== "all" ? "border-primary/50 bg-primary/5" : ""}><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {cDirectionOptions.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Volatility Regime</p>
                  <Select value={cRegime} onValueChange={setCRegime}>
                    <SelectTrigger className={cRegime !== "all" ? "border-primary/50 bg-primary/5" : ""}><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {cRegimeOptions.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Trend Alignment</p>
                  <Select value={cTrendAlignment} onValueChange={setCTrendAlignment}>
                    <SelectTrigger className={cTrendAlignment !== "all" ? "border-primary/50 bg-primary/5" : ""}><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {cTrendOptions.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Trigger Confirmation</p>
                  <Select value={cTrigger} onValueChange={setCTrigger}>
                    <SelectTrigger className={cTrigger !== "all" ? "border-primary/50 bg-primary/5" : ""}><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {cTriggerOptions.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Overall stats for current filter combination */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Matching Trades</p>
                <p className="text-2xl font-bold mt-1">{combinedOverall.count}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Winrate</p>
                <p className={`text-2xl font-bold mt-1 ${combinedOverall.count > 0 ? winrateColor(combinedOverall.winrate) : "text-muted-foreground"}`}>
                  {combinedOverall.count > 0 ? combinedOverall.winrate.toFixed(1) + "%" : "—"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Avg R</p>
                <p className={`text-2xl font-bold mt-1 ${combinedOverall.avgR !== null ? rrColor(combinedOverall.avgR) : "text-muted-foreground"}`}>
                  {combinedOverall.avgR !== null ? combinedOverall.avgR.toFixed(2) + "R" : "—"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground">Total R</p>
                <p className={`text-2xl font-bold mt-1 ${combinedOverall.totalR !== null ? rrColor(combinedOverall.totalR) : "text-muted-foreground"}`}>
                  {combinedOverall.totalR !== null ? combinedOverall.totalR.toFixed(2) + "R" : "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Split by selector + breakdown table */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Breakdown</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground whitespace-nowrap">Split by</span>
                  <div className="w-44">
                    <Select value={splitBy} onValueChange={(v) => setSplitBy(v as SplitKey)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SPLIT_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {combinedData.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No data for this combination. Try adjusting your filters.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{SPLIT_OPTIONS.find((o) => o.value === splitBy)?.label}</TableHead>
                      <TableHead className="text-right">Trades</TableHead>
                      <TableHead className="text-right">W / L</TableHead>
                      <TableHead className="text-right">Winrate</TableHead>
                      <TableHead className="text-right">Avg R</TableHead>
                      <TableHead className="text-right">Total R</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {combinedData.map((row) => (
                      <TableRow key={row.label}>
                        <TableCell className="font-medium">{row.label}</TableCell>
                        <TableCell className="text-right">{row.count}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.wins} / {row.count - row.wins}</TableCell>
                        <TableCell className={`text-right font-medium ${winrateColor(row.winrate)}`}>{row.winrate.toFixed(1)}%</TableCell>
                        <TableCell className={`text-right ${row.avgR !== null ? rrColor(row.avgR) : "text-muted-foreground"}`}>{row.avgR !== null ? row.avgR.toFixed(2) + "R" : "—"}</TableCell>
                        <TableCell className={`text-right ${row.totalR !== null ? rrColor(row.totalR) : "text-muted-foreground"}`}>{row.totalR !== null ? row.totalR.toFixed(2) + "R" : "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
