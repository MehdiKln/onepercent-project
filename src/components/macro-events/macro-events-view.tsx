"use client";

import { useState, useMemo } from "react";
import { format } from "date-fns";
import { Plus, Edit2, Trash2, LayoutGrid, AlignLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

import { MacroEventForm } from "./macro-event-form";
import {
  computeAllStats,
  fmtPct,
  moveColor,
  resultArrow,
  resultLabel,
  getDetailedResult,
  EVENT_DEFINITIONS,
  type MacroEventRecord,
  type TimeSeriesStats,
  type EventTypeStats,
  type DetailedResult,
  type ResultIntensity,
} from "./macro-stats-utils";

// ─── Small primitives ─────────────────────────────────────────────────────────

function Num({ v, bold }: { v: number | null; bold?: boolean }) {
  if (v === null) return <span className="text-muted-foreground/40">—</span>;
  return (
    <span className={cn("font-mono tabular-nums", moveColor(v), bold && "font-semibold")}>
      {v > 0 ? "+" : ""}{v.toFixed(2)}%
    </span>
  );
}

function Pct({ v, bold }: { v: number | null; bold?: boolean }) {
  if (v === null) return <span className="text-muted-foreground/40">—</span>;
  return (
    <span className={cn("font-mono tabular-nums", bold && "font-semibold")}>
      {v.toFixed(0)}%
    </span>
  );
}

function ResultCell({ s }: { s: string | null }) {
  const arrow = resultArrow(s);
  const label = resultLabel(s);
  if (!s) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="font-mono text-sm">
      <span className={cn(
        "font-bold mr-1",
        s === "hot" && "text-red-400",
        s === "cold" && "text-blue-400",
        s === "inline" && "text-foreground/60",
      )}>
        {arrow}
      </span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </span>
  );
}

function DetailedResultBadge({ result }: { result: DetailedResult | null }) {
  if (!result) return <span className="text-muted-foreground/40 text-xs">—</span>;
  const { direction, intensity, label, arrow } = result;

  if (direction === "inline") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border bg-muted/40 text-muted-foreground border-border">
        → {label}
      </span>
    );
  }

  const isHot = direction === "hot";
  const colorMap: Record<Exclude<ResultIntensity, "inline">, string> = {
    slight:   isHot ? "bg-red-500/8  text-red-300/50  border-red-500/15"  : "bg-sky-500/8  text-sky-300/50  border-sky-500/15",
    moderate: isHot ? "bg-red-500/12 text-red-300     border-red-500/25"  : "bg-sky-500/12 text-sky-300     border-sky-500/25",
    large:    isHot ? "bg-red-500/18 text-red-400     border-red-500/40"  : "bg-sky-500/18 text-sky-400     border-sky-500/40",
    extreme:  isHot ? "bg-red-500/25 text-red-400     border-red-500/60"  : "bg-sky-500/25 text-sky-400     border-sky-500/60",
  };
  const cls = colorMap[intensity as Exclude<ResultIntensity, "inline">] ?? "";
  const isBold = intensity === "large" || intensity === "extreme";

  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border",
      isBold ? "font-bold" : "font-semibold",
      cls,
    )}>
      <span>{arrow}</span>
      <span>{label}</span>
    </span>
  );
}

// ─── Analysis stats row ───────────────────────────────────────────────────────

function StatRow({
  label,
  arrow,
  ts,
  count,
  dim = false,
}: {
  label: string;
  arrow?: string;
  ts: TimeSeriesStats;
  count: number;
  dim?: boolean;
}) {
  if (count === 0) return null;
  return (
    <tr className={cn("border-b border-border/30 last:border-0", dim && "opacity-50")}>
      <td className="py-1.5 pl-2 pr-4 text-xs whitespace-nowrap font-medium">
        {arrow && (
          <span className={cn(
            "font-bold mr-1.5 text-sm",
            arrow === "↑" && "text-red-400",
            arrow === "↓" && "text-blue-400",
            arrow === "→" && "text-foreground/50",
          )}>
            {arrow}
          </span>
        )}
        {label}
      </td>
      <td className="py-1.5 px-2 text-center text-xs text-muted-foreground tabular-nums">{count}</td>
      {/* BTC */}
      <td className="py-1.5 px-2 text-center text-xs"><Num v={ts.t5m.avg} bold /></td>
      <td className="py-1.5 px-2 text-center text-xs"><Num v={ts.t30m.avg} /></td>
      <td className="py-1.5 px-2 text-center text-xs"><Num v={ts.t24h.avg} /></td>
      <td className="py-1.5 px-2 text-center text-xs"><Pct v={ts.t24h.pctPositive} /></td>
      <td className="py-1.5 px-2 text-center text-xs">
        {ts.fadeRate30m !== null ? (
          <span className={cn("font-mono tabular-nums text-xs", ts.fadeRate30m > 55 && "text-orange-400 font-semibold")}>
            {ts.fadeRate30m.toFixed(0)}%
          </span>
        ) : <span className="text-muted-foreground/40">—</span>}
      </td>
      <td className="py-1.5 px-2 text-center text-xs">
        {ts.contRate30m !== null ? (
          <span className={cn("font-mono tabular-nums text-xs", ts.contRate30m > 55 && "text-profit font-semibold")}>
            {ts.contRate30m.toFixed(0)}%
          </span>
        ) : <span className="text-muted-foreground/40">—</span>}
      </td>
    </tr>
  );
}

// ─── Event analysis card ──────────────────────────────────────────────────────

function EventCard({ evt, asset }: { evt: EventTypeStats; asset: "btc" | "spx" }) {
  const as = evt[asset];
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs min-w-[560px]">
        <thead>
          <tr className="border-b border-border/50">
            <th className="text-left py-1.5 pl-2 pr-4 font-medium text-muted-foreground whitespace-nowrap">Result</th>
            <th className="text-center py-1.5 px-2 font-medium text-muted-foreground">n</th>
            <th className="text-center py-1.5 px-2 font-medium text-muted-foreground font-semibold">+5m</th>
            <th className="text-center py-1.5 px-2 font-medium text-muted-foreground">+30m</th>
            <th className="text-center py-1.5 px-2 font-medium text-muted-foreground">+24h</th>
            <th className="text-center py-1.5 px-2 font-medium text-muted-foreground">%↑</th>
            <th className="text-center py-1.5 px-2 font-medium text-muted-foreground">Fade</th>
            <th className="text-center py-1.5 px-2 font-medium text-muted-foreground">Cont.</th>
          </tr>
        </thead>
        <tbody>
          <StatRow label="All" ts={as.overall} count={evt.total} />
          <StatRow label="Above" arrow="↑" ts={as.hot} count={evt.hotCount} />
          <StatRow label="Below" arrow="↓" ts={as.cold} count={evt.coldCount} />
          <StatRow label="In-line" arrow="→" ts={as.inline} count={evt.inlineCount} dim />
        </tbody>
      </table>
    </div>
  );
}

// ─── Events Log ───────────────────────────────────────────────────────────────

const RED_FOLDER_EVENTS = Object.keys(EVENT_DEFINITIONS);

function EventsTab({
  events,
  onEdit,
  onDelete,
}: {
  events: MacroEventRecord[];
  onEdit: (e: MacroEventRecord) => void;
  onDelete: (id: string) => void;
}) {
  const [evFilter, setEvFilter] = useState("all");
  const [resFilter, setResFilter] = useState("all");

  const filtered = useMemo(
    () =>
      events
        .filter((e) => evFilter === "all" || e.eventName === evFilter)
        .filter((e) => resFilter === "all" || e.surprise === resFilter),
    [events, evFilter, resFilter]
  );

  const redFolderFiltered = filtered.filter((e) => RED_FOLDER_EVENTS.includes(e.eventName));

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="flex items-center gap-2">
        <Select value={evFilter} onValueChange={setEvFilter}>
          <SelectTrigger className="w-44 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Events</SelectItem>
            {RED_FOLDER_EVENTS.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={resFilter} onValueChange={setResFilter}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Results</SelectItem>
            <SelectItem value="hot">↑ Above</SelectItem>
            <SelectItem value="cold">↓ Below</SelectItem>
            <SelectItem value="inline">→ In-line</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground ml-auto">{redFolderFiltered.length} events</span>
      </div>

      {redFolderFiltered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No events match your filters.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-xs min-w-[900px]">
            <thead>
              <tr className="border-b border-border bg-muted/20 text-muted-foreground">
                <th className="text-left py-2 px-3 font-medium">Date</th>
                <th className="text-left py-2 px-3 font-medium">Event</th>
                <th className="text-center py-2 px-3 font-medium">A / F / P</th>
                <th className="text-center py-2 px-3 font-medium">Result</th>
                <th className="text-center py-2 px-3 font-medium">BTC 5m</th>
                <th className="text-center py-2 px-3 font-medium">BTC 30m</th>
                <th className="text-center py-2 px-3 font-medium">BTC 24h</th>
                <th className="text-center py-2 px-3 font-medium">BTC 48h</th>
                <th className="text-center py-2 px-3 font-medium">SPX 1h</th>
                <th className="text-center py-2 px-3 font-medium">SPX 24h</th>
                <th className="py-2 px-3"></th>
              </tr>
            </thead>
            <tbody>
              {redFolderFiltered.map((e) => (
                <tr key={e.id} className="border-b border-border/30 hover:bg-muted/10 transition-colors">
                  <td className="py-2 px-3 text-muted-foreground whitespace-nowrap">
                    {format(new Date(e.date), "MMM d, yy")}
                  </td>
                  <td className="py-2 px-3 font-medium whitespace-nowrap">{e.eventName}</td>
                  <td className="py-2 px-3 text-center font-mono text-muted-foreground whitespace-nowrap">
                    {e.actual ?? "—"} / {e.forecast ?? "—"} / {e.previous ?? "—"}
                    {e.unit ? <span className="ml-0.5">{e.unit}</span> : null}
                  </td>
                  <td className="py-2 px-3 text-center"><ResultCell s={e.surprise} /></td>
                  <td className="py-2 px-3 text-center"><Num v={e.btcT5m} /></td>
                  <td className="py-2 px-3 text-center"><Num v={e.btcT30m} /></td>
                  <td className="py-2 px-3 text-center"><Num v={e.btcT24h} /></td>
                  <td className="py-2 px-3 text-center"><Num v={e.btcT48h} bold /></td>
                  <td className="py-2 px-3 text-center"><Num v={e.spxT1h} /></td>
                  <td className="py-2 px-3 text-center"><Num v={e.spxT24h} /></td>
                  <td className="py-2 px-3">
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground" onClick={() => onEdit(e)}>
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive" onClick={() => onDelete(e.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Analysis tab ─────────────────────────────────────────────────────────────

function AnalysisTab({ byEvent }: { byEvent: EventTypeStats[] }) {
  if (byEvent.length === 0) {
    return <div className="text-center py-16 text-muted-foreground text-sm">No data yet.</div>;
  }

  return (
    <div className="space-y-4">
      {byEvent.map((evt) => (
        <Card key={evt.eventName} className="overflow-hidden">
          {/* Header */}
          <CardHeader className="py-3 px-4 border-b border-border bg-muted/10">
            <div className="flex items-center gap-4">
              <CardTitle className="text-base font-semibold tracking-tight">{evt.eventName}</CardTitle>
              <span className="text-xs text-muted-foreground">n={evt.total}</span>
              <div className="flex items-center gap-3 ml-auto text-xs">
                <span><span className="text-red-400 font-bold mr-1">↑</span><span className="text-muted-foreground">{evt.hotCount}</span></span>
                <span><span className="text-blue-400 font-bold mr-1">↓</span><span className="text-muted-foreground">{evt.coldCount}</span></span>
                <span><span className="text-foreground/50 font-bold mr-1">→</span><span className="text-muted-foreground">{evt.inlineCount}</span></span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="grid grid-cols-2 divide-x divide-border">
              {/* BTC */}
              <div>
                <div className="px-3 py-1.5 border-b border-border/50 bg-muted/5">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">BTC</span>
                </div>
                <div className="p-2">
                  <EventCard evt={evt} asset="btc" />
                </div>
              </div>
              {/* SPX */}
              <div>
                <div className="px-3 py-1.5 border-b border-border/50 bg-muted/5">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">SPX</span>
                </div>
                <div className="p-2">
                  <EventCard evt={evt} asset="spx" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ─── Cross-Market tab ─────────────────────────────────────────────────────────

function CrossMarketTab({ byEvent }: { byEvent: EventTypeStats[] }) {
  if (byEvent.length === 0) {
    return <div className="text-center py-16 text-muted-foreground text-sm">No data yet.</div>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border bg-muted/20 text-muted-foreground">
            <th className="text-left py-2 px-3 font-medium">Event</th>
            <th className="text-center py-2 px-3 font-medium">n</th>
            <th className="text-center py-2 px-3 font-medium">BTC +5m</th>
            <th className="text-center py-2 px-3 font-medium">BTC +24h</th>
            <th className="text-center py-2 px-3 font-medium">BTC %↑</th>
            <th className="text-center py-2 px-3 font-medium">BTC Fade</th>
            <th className="text-center py-2 px-3 font-medium border-l border-border">SPX +1h</th>
            <th className="text-center py-2 px-3 font-medium">SPX +24h</th>
            <th className="text-center py-2 px-3 font-medium">SPX %↑</th>
            <th className="text-center py-2 px-3 font-medium">SPX Fade</th>
            <th className="text-center py-2 px-3 font-medium border-l border-border">Bigger</th>
          </tr>
        </thead>
        <tbody>
          {byEvent.map((evt) => {
            const b = evt.btc.overall;
            const s = evt.spx.overall;
            const btcVol = b.avgAbsMove24h;
            const spxVol = s.avgAbsMove24h;
            const bigger =
              btcVol !== null && spxVol !== null
                ? btcVol > spxVol ? "BTC" : spxVol > btcVol ? "SPX" : "="
                : "—";
            return (
              <tr key={evt.eventName} className="border-b border-border/30 hover:bg-muted/10">
                <td className="py-2 px-3 font-medium whitespace-nowrap">{evt.eventName}</td>
                <td className="py-2 px-3 text-center text-muted-foreground">{evt.total}</td>
                <td className="py-2 px-3 text-center"><Num v={b.t5m.avg} /></td>
                <td className="py-2 px-3 text-center"><Num v={b.t24h.avg} /></td>
                <td className="py-2 px-3 text-center"><Pct v={b.t24h.pctPositive} /></td>
                <td className="py-2 px-3 text-center"><Pct v={b.fadeRate30m} /></td>
                <td className="py-2 px-3 text-center border-l border-border"><Num v={s.t1h.avg} /></td>
                <td className="py-2 px-3 text-center"><Num v={s.t24h.avg} /></td>
                <td className="py-2 px-3 text-center"><Pct v={s.t24h.pctPositive} /></td>
                <td className="py-2 px-3 text-center"><Pct v={s.fadeRate30m} /></td>
                <td className={cn(
                  "py-2 px-3 text-center text-xs font-bold border-l border-border",
                  bigger === "BTC" ? "text-orange-400" : bigger === "SPX" ? "text-blue-400" : "text-muted-foreground"
                )}>
                  {bigger}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Patterns tab ─────────────────────────────────────────────────────────────

function PatternsTab({ byEvent }: { byEvent: EventTypeStats[] }) {
  const MIN_N = 5;

  const setups: { text: string; rate: number; n: number; type: "fade" | "cont" }[] = [];

  for (const evt of byEvent) {
    for (const [key, label] of [["hot", "↑ Above"], ["cold", "↓ Below"]] as const) {
      for (const [asset] of [["btc"], ["spx"]] as const) {
        const ts = evt[asset][key];
        const n = key === "hot" ? evt.hotCount : evt.coldCount;
        if (n < MIN_N) continue;
        if (ts.fadeRate30m !== null && ts.fadeRate30m >= 58) {
          setups.push({ text: `Fade ${asset.toUpperCase()} after ${label} ${evt.eventName}`, rate: ts.fadeRate30m, n, type: "fade" });
        }
        if (ts.contRate30m !== null && ts.contRate30m >= 58) {
          setups.push({ text: `Follow ${asset.toUpperCase()} after ${label} ${evt.eventName}`, rate: ts.contRate30m, n, type: "cont" });
        }
      }
    }
  }

  setups.sort((a, b) => b.rate - a.rate);

  const volRanked = [...byEvent]
    .filter((e) => e.btc.overall.avgAbsMove24h !== null)
    .sort((a, b) => (b.btc.overall.avgAbsMove24h ?? 0) - (a.btc.overall.avgAbsMove24h ?? 0));

  if (byEvent.length === 0) {
    return <div className="text-center py-16 text-muted-foreground text-sm">Need ≥{MIN_N} events per result type to surface patterns.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Top setups */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">High-Probability Setups</CardTitle>
        </CardHeader>
        <CardContent>
          {setups.length === 0 ? (
            <p className="text-xs text-muted-foreground">Need more data (≥{MIN_N} events per result type per event).</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="text-left py-1.5 px-1 font-medium">#</th>
                  <th className="text-left py-1.5 px-2 font-medium">Setup</th>
                  <th className="text-center py-1.5 px-2 font-medium">Rate</th>
                  <th className="text-center py-1.5 px-2 font-medium">n</th>
                </tr>
              </thead>
              <tbody>
                {setups.slice(0, 12).map((s, i) => (
                  <tr key={i} className="border-b border-border/30 last:border-0 hover:bg-muted/10">
                    <td className="py-1.5 px-1 text-muted-foreground">{i + 1}</td>
                    <td className="py-1.5 px-2">
                      <span className={cn("font-medium", s.type === "fade" ? "text-orange-400" : "text-profit")}>
                        {s.type === "fade" ? "↩ " : "→ "}{s.text}
                      </span>
                    </td>
                    <td className={cn("py-1.5 px-2 text-center font-mono font-bold", s.type === "fade" ? "text-orange-400" : "text-profit")}>
                      {s.rate.toFixed(0)}%
                    </td>
                    <td className="py-1.5 px-2 text-center text-muted-foreground">{s.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Volatility ranking */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Volatility Ranking — avg |BTC 24h|</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="text-left py-1.5 px-1 font-medium">#</th>
                <th className="text-left py-1.5 px-2 font-medium">Event</th>
                <th className="text-center py-1.5 px-2 font-medium">BTC |24h|</th>
                <th className="text-center py-1.5 px-2 font-medium">SPX |24h|</th>
                <th className="text-center py-1.5 px-2 font-medium">n</th>
              </tr>
            </thead>
            <tbody>
              {volRanked.map((e, i) => (
                <tr key={e.eventName} className="border-b border-border/30 last:border-0 hover:bg-muted/10">
                  <td className="py-1.5 px-1 text-muted-foreground">{i + 1}</td>
                  <td className="py-1.5 px-2 font-medium">{e.eventName}</td>
                  <td className="py-1.5 px-2 text-center font-mono">
                    {e.btc.overall.avgAbsMove24h !== null ? `${e.btc.overall.avgAbsMove24h.toFixed(2)}%` : "—"}
                  </td>
                  <td className="py-1.5 px-2 text-center font-mono text-muted-foreground">
                    {e.spx.overall.avgAbsMove24h !== null ? `${e.spx.overall.avgAbsMove24h.toFixed(2)}%` : "—"}
                  </td>
                  <td className="py-1.5 px-2 text-center text-muted-foreground">{e.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── 48h bar chart (all events) ──────────────────────────────────────────────

const CHART_ORDER = [
  "CPI", "NFP", "FOMC Rate Decision",
  "PCE", "Core PCE", "PPI", "GDP Advance", "Retail Sales",
];

type Horizon = "5m" | "15m" | "30m" | "1h" | "24h" | "48h";
const HORIZONS: Horizon[] = ["5m", "15m", "30m", "1h", "24h", "48h"];
const HORIZON_FIELD: Record<Horizon, keyof MacroEventRecord> = {
  "5m": "btcT5m", "15m": "btcT15m", "30m": "btcT30m",
  "1h": "btcT1h", "24h": "btcT24h", "48h": "btcT48h",
};
const HORIZON_LABEL: Record<Horizon, string> = {
  "5m": "+5m", "15m": "+15m", "30m": "+30m",
  "1h": "+1h", "24h": "+24h", "48h": "+48h",
};

function EventBarChart({ eventName, evts, horizon }: { eventName: string; evts: MacroEventRecord[]; horizon: Horizon }) {
  const field = HORIZON_FIELD[horizon];
  const withData = evts.filter((e) => (e[field] as number | null) !== null);
  const maxAbs = Math.max(1, ...withData.map((e) => Math.abs(e[field] as number)));
  const sellOffCount = withData.filter((e) => ((e[field] as number) ?? 0) < 0).length;

  const vals = withData.map((e) => e[field] as number);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;

  // Group by year, newest first
  const byYear = new Map<number, MacroEventRecord[]>();
  for (const e of evts) {
    const y = new Date(e.date).getFullYear();
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(e);
  }
  const sortedYears = [...byYear.keys()].sort((a, b) => b - a);

  return (
    <Card className="overflow-hidden">
      {/* Card header */}
      <CardHeader className="py-3 px-4 border-b border-border bg-muted/10">
        <div className="flex items-center gap-3">
          <CardTitle className="text-base font-semibold tracking-tight">{eventName}</CardTitle>
          <span className="inline-flex items-center justify-center min-w-[2rem] px-1.5 py-0.5 rounded-md bg-white/5 border border-white/8 text-xs font-mono text-muted-foreground/60">
            {withData.length}
          </span>
          <div className="ml-auto flex items-center gap-4 text-xs">
            {avg !== null && (
              <span className={cn("font-mono font-semibold", moveColor(avg))}>
                avg {avg > 0 ? "+" : ""}{avg.toFixed(1)}%
              </span>
            )}
            {withData.length > 0 && (
              <span className="text-muted-foreground">
                <span className="text-red-400 font-semibold">{sellOffCount}</span>
                <span className="text-muted-foreground/60">/{withData.length} sold off</span>
              </span>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Column headers */}
        <div className="grid grid-cols-[130px_110px_1fr_64px] px-4 py-1.5 border-b border-border/50 bg-muted/5">
          <span className="text-[10px] tracking-widest font-semibold text-muted-foreground/50 uppercase">Date</span>
          <span className="text-[10px] tracking-widest font-semibold text-muted-foreground/50 uppercase">Result</span>
          <span className="text-[10px] tracking-widest font-semibold text-muted-foreground/50 uppercase">BTC {HORIZON_LABEL[horizon]}</span>
          <span className="text-[10px] tracking-widest font-semibold text-muted-foreground/50 uppercase text-right" />
        </div>

        {sortedYears.map((year) => (
          <div key={year}>
            <div className="px-4 py-1 bg-muted/5 border-b border-border/30">
              <span className="text-[11px] font-semibold tracking-widest text-muted-foreground/40">{year}</span>
            </div>

            {byYear.get(year)!.map((e) => {
              const pct = e[field] as number | null;
              const isPos = (pct ?? 0) >= 0;
              const isPending = pct === null;
              const barW = pct !== null ? Math.round((Math.abs(pct) / maxAbs) * 100) : 0;

              return (
                <div
                  key={e.id}
                  className="grid grid-cols-[130px_110px_1fr_64px] items-center px-4 py-2 border-b border-border/20 last:border-0 hover:bg-muted/5 transition-colors"
                >
                  {/* Date */}
                  <span className="text-sm font-medium text-foreground/80">
                    {format(new Date(e.date), "MMM d, yyyy")}
                  </span>

                  {/* Badge */}
                  <span className="flex items-center">
                    <DetailedResultBadge
                      result={getDetailedResult(e.actual, e.forecast, e.previous, e.eventName)}
                    />
                  </span>

                  {/* Bar */}
                  <div className="flex items-center pr-4">
                    {isPending ? (
                      <span className="text-xs text-muted-foreground/40 italic">Pending</span>
                    ) : (
                      <div
                        className={cn("h-5 rounded-[3px]", isPos ? "bg-emerald-500" : "bg-red-500")}
                        style={{ width: `${barW}%`, minWidth: barW > 0 ? "3px" : "0" }}
                      />
                    )}
                  </div>

                  {/* Value */}
                  <span className={cn(
                    "text-sm font-mono font-bold text-right tabular-nums",
                    isPending ? "text-muted-foreground/30" : isPos ? "text-emerald-400" : "text-red-400",
                  )}>
                    {pct !== null ? `${isPos ? "+" : ""}${pct.toFixed(1)}%` : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// ─── Card grid view (Breakout-style) ─────────────────────────────────────────

function EventCardGrid({ eventName, evts, horizon }: { eventName: string; evts: MacroEventRecord[]; horizon: Horizon }) {
  const field = HORIZON_FIELD[horizon];
  const withData = evts.filter((e) => (e[field] as number | null) !== null);
  const sellOffCount = withData.filter((e) => ((e[field] as number) ?? 0) < 0).length;
  const vals = withData.map((e) => e[field] as number);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  // Scale thresholds relative to this dataset's range so color/font adapts per timeframe
  const maxAbsVal = vals.length ? Math.max(...vals.map(Math.abs)) : 1;

  // Adaptive formatting: avoid "+0%" for small intraday values
  const fmtVal = (v: number) => {
    const abs = Math.abs(v);
    const d = abs >= 10 ? 0 : abs >= 0.5 ? 1 : 2;
    return `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`;
  };

  const sorted = [...evts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <Card className="overflow-hidden">
      <CardHeader className="py-3 px-4 border-b border-border bg-muted/10">
        <div className="flex items-center gap-3">
          <CardTitle className="text-base font-semibold tracking-tight">{eventName}</CardTitle>
          <span className="inline-flex items-center justify-center min-w-[2rem] px-1.5 py-0.5 rounded-md bg-white/5 border border-white/8 text-xs font-mono text-muted-foreground/60">
            {withData.length}
          </span>
          <div className="ml-auto flex items-center gap-4 text-xs">
            {avg !== null && (
              <span className={cn("font-mono font-semibold", moveColor(avg))}>
                avg {fmtVal(avg)}
              </span>
            )}
            {withData.length > 0 && (
              <span className="text-muted-foreground">
                <span className="text-red-400 font-semibold">{sellOffCount}</span>
                <span className="text-muted-foreground/60">/{withData.length} sold off</span>
              </span>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {sorted.map((e) => {
            const pct = e[field] as number | null;
            const result = getDetailedResult(e.actual, e.forecast, e.previous, e.eventName);
            const isPos = (pct ?? 0) >= 0;
            const isPending = pct === null;
            const absVal = Math.abs(pct ?? 0);
            const year = new Date(e.date).getFullYear();
            const month = format(new Date(e.date), "MMM");
            const isOutlier = !isPending && isPos && avg !== null && avg < -(maxAbsVal * 0.15);

            // Color intensity and font size scale relative to dataset's max value
            const relVal = maxAbsVal > 0 ? absVal / maxAbsVal : 0;
            const bgCls = isPending
              ? "bg-muted/10 border-border/30"
              : isPos
              ? "bg-emerald-950/60 border-emerald-700/25"
              : relVal > 0.65
              ? "bg-red-950/80 border-red-600/40"
              : relVal > 0.40
              ? "bg-red-950/60 border-red-700/30"
              : relVal > 0.20
              ? "bg-red-950/45 border-red-800/25"
              : "bg-red-950/25 border-red-900/20";

            const fontSizeCls = relVal > 0.65 ? "text-4xl" : relVal > 0.30 ? "text-3xl" : "text-2xl";

            return (
              <div
                key={e.id}
                className={cn("relative rounded-xl p-4 border transition-transform hover:scale-[1.02]", bgCls)}
              >
                {isOutlier && (
                  <span className="absolute top-2 right-2 text-[9px] border border-emerald-500/40 text-emerald-400 px-1.5 py-0.5 rounded uppercase font-bold tracking-widest">
                    Outlier
                  </span>
                )}
                <div className="text-[10px] font-semibold tracking-widest text-muted-foreground/50 uppercase mb-0.5">
                  {year}
                </div>
                <div className="text-xl font-bold text-foreground/90 mb-2">{month}</div>
                <div
                  className={cn(
                    "font-black tabular-nums mb-3 leading-none",
                    fontSizeCls,
                    isPending ? "text-muted-foreground/25" : isPos ? "text-emerald-400" : "text-red-400",
                  )}
                >
                  {pct !== null ? fmtVal(pct) : "—"}
                </div>
                <div>
                  {isPending ? (
                    <span className="text-[10px] text-muted-foreground/40 font-medium uppercase tracking-wide">Pending</span>
                  ) : (
                    <DetailedResultBadge result={result} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function ChartTab({ events }: { events: MacroEventRecord[] }) {
  const [evFilter, setEvFilter] = useState("");
  const [resFilter, setResFilter] = useState("all");
  const [view, setView] = useState<"cards" | "bars">("cards");
  const [horizon, setHorizon] = useState<Horizon>("48h");

  const grouped = useMemo(() => {
    if (evFilter === "") return new Map<string, MacroEventRecord[]>();
    const map = new Map<string, MacroEventRecord[]>();
    for (const name of CHART_ORDER) {
      if (evFilter !== "all" && evFilter !== name) continue;
      const evts = events
        .filter((e) => e.eventName === name)
        .filter((e) => resFilter === "all" || e.surprise === resFilter)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      if (evts.length > 0) map.set(name, evts);
    }
    return map;
  }, [events, evFilter, resFilter]);

  const totalShown = [...grouped.values()].reduce((acc, evts) => acc + evts.length, 0);

  return (
    <div className="space-y-4">
      {/* Filters + horizon + view toggle */}
      <div className="flex items-center gap-2 flex-wrap">
        <Select value={evFilter} onValueChange={setEvFilter}>
          <SelectTrigger className="w-44 h-8 text-xs">
            <SelectValue placeholder="Select event…" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Events</SelectItem>
            {CHART_ORDER.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={resFilter} onValueChange={setResFilter}>
          <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Results</SelectItem>
            <SelectItem value="hot">↑ Above</SelectItem>
            <SelectItem value="cold">↓ Below</SelectItem>
            <SelectItem value="inline">→ In-line</SelectItem>
          </SelectContent>
        </Select>
        {evFilter !== "" && <span className="text-xs text-muted-foreground">{totalShown} events</span>}
        <div className="ml-auto flex items-center gap-2">
          {/* Horizon buttons */}
          <div className="flex items-center rounded-lg border border-border bg-muted/20 p-0.5">
            {HORIZONS.map((h) => (
              <button
                key={h}
                onClick={() => setHorizon(h)}
                className={cn(
                  "rounded-md px-2 py-1 text-xs font-medium transition-all",
                  horizon === h
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {HORIZON_LABEL[h]}
              </button>
            ))}
          </div>
          {/* View toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/20 p-0.5">
            <button
              onClick={() => setView("cards")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all",
                view === "cards"
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="h-3 w-3" />Cards
            </button>
            <button
              onClick={() => setView("bars")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all",
                view === "bars"
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <AlignLeft className="h-3 w-3" />Bars
            </button>
          </div>
        </div>
      </div>

      {evFilter === "" ? (
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground/50 text-sm">Select an event to view data</p>
        </div>
      ) : grouped.size === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">No events match your filters.</div>
      ) : (
        <div className="space-y-5">
          {[...grouped.entries()].map(([name, evts]) =>
            view === "cards"
              ? <EventCardGrid key={name} eventName={name} evts={evts} horizon={horizon} />
              : <EventBarChart key={name} eventName={name} evts={evts} horizon={horizon} />
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function MacroEventsView({ initialEvents }: { initialEvents: MacroEventRecord[] }) {
  const [events, setEvents] = useState<MacroEventRecord[]>(initialEvents);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MacroEventRecord | null>(null);

  const stats = useMemo(() => computeAllStats(events), [events]);
  const { global: g } = stats;

  function handleFormSuccess(event: MacroEventRecord) {
    setEvents((prev) => {
      const idx = prev.findIndex((e) => e.id === event.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = event; return n; }
      return [event, ...prev];
    });
    setDialogOpen(false);
    setEditing(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this event?")) return;
    try {
      await fetch(`/api/macro-events/${id}`, { method: "DELETE" });
      setEvents((prev) => prev.filter((e) => e.id !== id));
      toast.success("Deleted");
    } catch { toast.error("Failed to delete"); }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Economic Events</h1>
          <p className="text-muted-foreground text-sm mt-0.5">BTC &amp; SPX statistical reactions to macro releases</p>
        </div>
        <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="mr-1.5 h-4 w-4" />Add Event
        </Button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-6 gap-2">
        {[
          { label: "Total Events", value: g.totalEvents, cls: "" },
          { label: "↑ Above", value: g.hotCount, cls: "text-red-400" },
          { label: "↓ Below", value: g.coldCount, cls: "text-blue-400" },
          { label: "→ In-line", value: g.inlineCount, cls: "text-muted-foreground" },
          { label: "Avg BTC 24h", value: g.avgBtcMove24h !== null ? fmtPct(g.avgBtcMove24h) : "—", cls: moveColor(g.avgBtcMove24h) },
          { label: "Avg SPX 24h", value: g.avgSpxMove24h !== null ? fmtPct(g.avgSpxMove24h) : "—", cls: moveColor(g.avgSpxMove24h) },
        ].map(({ label, value, cls }) => (
          <Card key={label}>
            <CardContent className="py-3 px-4">
              <div className={cn("text-xl font-bold font-mono tabular-nums", cls)}>{value}</div>
              <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="chart">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="chart">Events</TabsTrigger>
          <TabsTrigger value="events">Log</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="cross">Cross-Market</TabsTrigger>
          <TabsTrigger value="patterns">Patterns</TabsTrigger>
        </TabsList>

        <TabsContent value="chart" className="mt-4">
          <ChartTab events={events} />
        </TabsContent>
        <TabsContent value="events" className="mt-4">
          <EventsTab events={events} onEdit={(e) => { setEditing(e); setDialogOpen(true); }} onDelete={handleDelete} />
        </TabsContent>
        <TabsContent value="analysis" className="mt-4">
          <AnalysisTab byEvent={stats.byEvent} />
        </TabsContent>
        <TabsContent value="cross" className="mt-4">
          <CrossMarketTab byEvent={stats.byEvent} />
        </TabsContent>
        <TabsContent value="patterns" className="mt-4">
          <PatternsTab byEvent={stats.byEvent} />
        </TabsContent>
      </Tabs>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditing(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Event" : "Add Macro Event"}</DialogTitle>
          </DialogHeader>
          <MacroEventForm
            initialData={editing ?? undefined}
            onSuccess={handleFormSuccess}
            onCancel={() => { setDialogOpen(false); setEditing(null); }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
