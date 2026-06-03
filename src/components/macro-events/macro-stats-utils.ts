// ─── Types ────────────────────────────────────────────────────────────────────

export interface MacroEventRecord {
  id: string;
  date: string | Date;
  eventName: string;
  category: string;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  unit: string | null;
  surprise: string | null;
  surpriseMag: number | null;
  btcPreMove: number | null;
  spxPreMove: number | null;
  btcT5m: number | null;
  btcT15m: number | null;
  btcT30m: number | null;
  btcT1h: number | null;
  btcT4h: number | null;
  btcT24h: number | null;
  btcT48h: number | null;
  spxT5m: number | null;
  spxT15m: number | null;
  spxT30m: number | null;
  spxT1h: number | null;
  spxT4h: number | null;
  spxT24h: number | null;
  spxT48h: number | null;
  notes: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface IntervalStats {
  count: number;
  avg: number | null;
  median: number | null;
  stddev: number | null;
  pctPositive: number | null;
}

export interface TimeSeriesStats {
  t5m: IntervalStats;
  t15m: IntervalStats;
  t30m: IntervalStats;
  t1h: IntervalStats;
  t4h: IntervalStats;
  t24h: IntervalStats;
  t48h: IntervalStats;
  fadeRate30m: number | null;
  contRate30m: number | null;
  avgAbsMove24h: number | null;
}

export interface AssetStats {
  overall: TimeSeriesStats;
  hot: TimeSeriesStats;
  cold: TimeSeriesStats;
  inline: TimeSeriesStats;
}

export interface EventTypeStats {
  eventName: string;
  total: number;
  hotCount: number;
  coldCount: number;
  inlineCount: number;
  btc: AssetStats;
  spx: AssetStats;
}

export interface GlobalStats {
  totalEvents: number;
  hotCount: number;
  coldCount: number;
  inlineCount: number;
  avgBtcMove24h: number | null;
  avgSpxMove24h: number | null;
}

// ─── Math helpers ─────────────────────────────────────────────────────────────

function valid(vals: (number | null)[]): number[] {
  return vals.filter((v): v is number => v !== null && !isNaN(v));
}

function avg(vals: (number | null)[]): number | null {
  const v = valid(vals);
  if (!v.length) return null;
  return v.reduce((a, b) => a + b, 0) / v.length;
}

function median(vals: (number | null)[]): number | null {
  const v = valid(vals).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 0 ? (v[mid - 1] + v[mid]) / 2 : v[mid];
}

function stddev(vals: (number | null)[]): number | null {
  const v = valid(vals);
  if (v.length < 2) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
}

function pctPositive(vals: (number | null)[]): number | null {
  const v = valid(vals);
  if (!v.length) return null;
  return (v.filter((x) => x > 0).length / v.length) * 100;
}

function fadeRate(t5m: (number | null)[], t30m: (number | null)[]): number | null {
  const pairs = t5m
    .map((v, i) => [v, t30m[i]] as [number | null, number | null])
    .filter(([a, b]) => a !== null && b !== null && a !== 0) as [number, number][];
  if (!pairs.length) return null;
  const fades = pairs.filter(([a, b]) => (a > 0 && b <= 0) || (a < 0 && b >= 0));
  return (fades.length / pairs.length) * 100;
}

function intervalStats(vals: (number | null)[]): IntervalStats {
  return {
    count: valid(vals).length,
    avg: avg(vals),
    median: median(vals),
    stddev: stddev(vals),
    pctPositive: pctPositive(vals),
  };
}

// ─── Per-asset stats ──────────────────────────────────────────────────────────

type Prefix = "btc" | "spx";

function getVals(events: MacroEventRecord[], prefix: Prefix, suffix: string): (number | null)[] {
  const key = `${prefix}${suffix}` as keyof MacroEventRecord;
  return events.map((e) => (e[key] as number | null) ?? null);
}

function computeTS(events: MacroEventRecord[], prefix: Prefix): TimeSeriesStats {
  const t5m = getVals(events, prefix, "T5m");
  const t15m = getVals(events, prefix, "T15m");
  const t30m = getVals(events, prefix, "T30m");
  const t1h = getVals(events, prefix, "T1h");
  const t4h = getVals(events, prefix, "T4h");
  const t24h = getVals(events, prefix, "T24h");
  const t48h = getVals(events, prefix, "T48h");
  const fade = fadeRate(t5m, t30m);
  const absMove = valid(t24h).map(Math.abs);
  return {
    t5m: intervalStats(t5m),
    t15m: intervalStats(t15m),
    t30m: intervalStats(t30m),
    t1h: intervalStats(t1h),
    t4h: intervalStats(t4h),
    t24h: intervalStats(t24h),
    t48h: intervalStats(t48h),
    fadeRate30m: fade,
    contRate30m: fade !== null ? 100 - fade : null,
    avgAbsMove24h: absMove.length ? absMove.reduce((a, b) => a + b, 0) / absMove.length : null,
  };
}

function computeAsset(events: MacroEventRecord[], prefix: Prefix): AssetStats {
  return {
    overall: computeTS(events, prefix),
    hot: computeTS(events.filter((e) => e.surprise === "hot"), prefix),
    cold: computeTS(events.filter((e) => e.surprise === "cold"), prefix),
    inline: computeTS(events.filter((e) => e.surprise === "inline"), prefix),
  };
}

// ─── Main export ──────────────────────────────────────────────────────────────

// Only red-folder events shown in analysis
const RED_FOLDER = new Set([
  "CPI", "PCE", "Core PCE", "PPI",
  "NFP", "FOMC Rate Decision",
  "GDP Advance", "Retail Sales",
]);

export function computeAllStats(events: MacroEventRecord[]): {
  byEvent: EventTypeStats[];
  global: GlobalStats;
} {
  // Filter to red-folder events only for analysis
  const filtered = events.filter((e) => RED_FOLDER.has(e.eventName));

  const grouped = new Map<string, MacroEventRecord[]>();
  for (const e of filtered) {
    if (!grouped.has(e.eventName)) grouped.set(e.eventName, []);
    grouped.get(e.eventName)!.push(e);
  }

  // Preserve logical ordering
  const ORDER = ["CPI", "NFP", "FOMC Rate Decision", "PCE", "Core PCE", "PPI", "GDP Advance", "Retail Sales"];
  const byEvent: EventTypeStats[] = ORDER
    .filter((name) => grouped.has(name))
    .map((eventName) => {
      const evts = grouped.get(eventName)!;
      return {
        eventName,
        total: evts.length,
        hotCount: evts.filter((e) => e.surprise === "hot").length,
        coldCount: evts.filter((e) => e.surprise === "cold").length,
        inlineCount: evts.filter((e) => e.surprise === "inline").length,
        btc: computeAsset(evts, "btc"),
        spx: computeAsset(evts, "spx"),
      };
    });

  return {
    byEvent,
    global: {
      totalEvents: filtered.length,
      hotCount: filtered.filter((e) => e.surprise === "hot").length,
      coldCount: filtered.filter((e) => e.surprise === "cold").length,
      inlineCount: filtered.filter((e) => e.surprise === "inline").length,
      avgBtcMove24h: avg(filtered.map((e) => e.btcT24h)),
      avgSpxMove24h: avg(filtered.map((e) => e.spxT24h)),
    },
  };
}

// ─── Formatting ───────────────────────────────────────────────────────────────

export function fmtPct(v: number | null, d = 2): string {
  if (v === null) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(d)}%`;
}

export function moveColor(v: number | null): string {
  if (v === null) return "text-muted-foreground";
  if (v > 0) return "text-profit";
  if (v < 0) return "text-loss";
  return "text-muted-foreground";
}

export function resultArrow(s: string | null): string {
  if (s === "hot") return "↑";
  if (s === "cold") return "↓";
  if (s === "inline") return "→";
  return "—";
}

export function resultLabel(s: string | null): string {
  if (s === "hot") return "Above";
  if (s === "cold") return "Below";
  if (s === "inline") return "In-line";
  return "—";
}

// ─── Detailed result classification ──────────────────────────────────────────

export type ResultIntensity = "inline" | "slight" | "moderate" | "large" | "extreme";

export interface DetailedResult {
  direction: "hot" | "cold" | "inline";
  intensity: ResultIntensity;
  label: string;
  arrow: string;
}

// Absolute deviation thresholds [slight, moderate, large, extreme] in each event's native unit
const RESULT_THRESHOLDS: Record<string, [number, number, number, number]> = {
  CPI:                  [0.05, 0.15, 0.25, 0.35],  // monthly %, user example: 0.1-0.2 = slight, 0.4 = extreme
  PCE:                  [0.05, 0.15, 0.25, 0.35],
  "Core PCE":           [0.05, 0.15, 0.25, 0.35],
  PPI:                  [0.05, 0.15, 0.35, 0.55],
  NFP:                  [20,   60,  125,  200],     // in K
  "GDP Advance":        [0.10, 0.30, 0.70, 1.20],  // quarterly %
  "Retail Sales":       [0.10, 0.30, 0.60, 1.00],  // monthly %
};

export function getDetailedResult(
  actual: number | null,
  forecast: number | null,
  previous: number | null,
  eventName: string
): DetailedResult | null {
  if (actual == null) return null;

  // FOMC: classify by rate delta vs previous (25/50/75 bps)
  if (eventName === "FOMC Rate Decision") {
    if (previous == null) return { direction: "inline", intensity: "inline", label: "Hold", arrow: "→" };
    const bps = Math.round((actual - previous) * 100);
    if (bps === 0) return { direction: "inline", intensity: "inline", label: "Hold", arrow: "→" };
    const abs = Math.abs(bps);
    const intensity: ResultIntensity = abs >= 75 ? "extreme" : abs >= 50 ? "large" : "moderate";
    if (bps < 0) return { direction: "cold", intensity, label: `Cut ${abs}bps`, arrow: "↓" };
    return { direction: "hot", intensity, label: `Hike ${abs}bps`, arrow: "↑" };
  }

  if (forecast == null) {
    // No consensus forecast — fall back to actual vs previous release
    if (previous == null) return null;
    const delta = actual - previous;
    const absDelta = Math.abs(delta);
    if (absDelta < 0.001) return { direction: "inline", intensity: "inline", label: "Unch vs Prior", arrow: "→" };
    const t = RESULT_THRESHOLDS[eventName] ?? [0.1, 0.3, 0.6, 1.0];
    const intensity: ResultIntensity =
      absDelta < t[0] ? "slight"
      : absDelta < t[1] ? "moderate"
      : absDelta < t[2] ? "large"
      : "extreme";
    const direction = delta > 0 ? "hot" as const : "cold" as const;
    const arrow = delta > 0 ? "↑" : "↓";
    const label = delta > 0 ? "↑ vs Prior" : "↓ vs Prior";
    return { direction, intensity, label, arrow };
  }
  const delta = actual - forecast;
  const absDelta = Math.abs(delta);

  if (absDelta < 0.0001) {
    return { direction: "inline", intensity: "inline", label: "In-line", arrow: "→" };
  }

  const t = RESULT_THRESHOLDS[eventName] ?? [0.1, 0.3, 0.6, 1.0];
  const intensity: ResultIntensity =
    absDelta < t[0] ? "inline"
    : absDelta < t[1] ? "slight"
    : absDelta < t[2] ? "moderate"
    : absDelta < t[3] ? "large"
    : "extreme";

  const direction = delta > 0 ? ("hot" as const) : ("cold" as const);
  const arrow = delta > 0 ? "↑" : "↓";
  const labels: Record<ResultIntensity, [string, string]> = {
    inline:   ["In-line",            "In-line"],
    slight:   ["Slightly Above",     "Slightly Below"],
    moderate: ["Above",              "Below"],
    large:    ["Significantly Above","Significantly Below"],
    extreme:  ["Way Above",          "Way Below"],
  };
  const label = labels[intensity][direction === "hot" ? 0 : 1];
  return { direction, intensity, label, arrow };
}

// ─── Event definitions (red-folder only) ─────────────────────────────────────

export const EVENT_DEFINITIONS: Record<string, { category: string; unit: string }> = {
  CPI: { category: "Inflation", unit: "%" },
  PCE: { category: "Inflation", unit: "%" },
  "Core PCE": { category: "Inflation", unit: "%" },
  PPI: { category: "Inflation", unit: "%" },
  NFP: { category: "Labor", unit: "K" },
  "FOMC Rate Decision": { category: "Monetary", unit: "%" },
  "GDP Advance": { category: "Growth", unit: "%" },
  "Retail Sales": { category: "Growth", unit: "%" },
};
