"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, ExternalLink, Flag, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface EconomicEvent {
  id: string;
  title: string;
  country: string;
  indicator?: string;
  period?: string;
  importance: number;
  date: string;
  actual?: number | null;
  forecast?: number | null;
  previous?: number | null;
  unit?: string;
  scale?: string;
  currency?: string;
}

interface EarningsItem {
  date: string;
  symbol: string;
  name: string;
  marketCap: number | null;
  epsForecast: string | null;
  time: "bmo" | "amc" | "tas";
}

const COUNTRY_FLAG: Record<string, string> = {
  US: "🇺🇸",
  EU: "🇪🇺",
  GB: "🇬🇧",
  DE: "🇩🇪",
  JP: "🇯🇵",
  CN: "🇨🇳",
  CA: "🇨🇦",
  FR: "🇫🇷",
  IT: "🇮🇹",
  AU: "🇦🇺",
  CH: "🇨🇭",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const TOP_TIER_KEYWORDS = [
  "interest rate decision",
  "rate decision",
  "nonfarm payroll",
  "non-farm payroll",
  "consumer price index",
  " cpi ",
  "cpi (",
  "gdp growth",
  "gross domestic product",
  "press conference",
  "core pce",
  "pce price",
  "personal consumption expenditures",
  "unemployment rate",
  "fomc",
  "jackson hole",
  "initial jobless claims",
];

function isTopTierEvent(e: EconomicEvent): boolean {
  const title = e.title.toLowerCase();
  return TOP_TIER_KEYWORDS.some((kw) => title.includes(kw));
}

function startOfWeek(d: Date): Date {
  const day = d.getUTCDay();
  const monOffset = day === 0 ? -6 : 1 - day;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + monOffset));
}

function fmtDateKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function fmtTimeUtc(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function fmtDayLabel(d: Date): string {
  return `${DAY_NAMES[d.getUTCDay()]}, ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
}

const REGIONS: { key: string; label: string; countries: string[] }[] = [
  { key: "us", label: "US", countries: ["US"] },
  { key: "eu", label: "Europe", countries: ["EU", "GB", "DE", "FR", "IT", "CH"] },
  { key: "asia", label: "Asia", countries: ["JP", "CN"] },
  { key: "other", label: "Other", countries: ["CA", "AU"] },
];

const MCAP_OPTIONS = [
  { label: "$500B+", value: 500_000_000_000 },
  { label: "$200B+", value: 200_000_000_000 },
  { label: "$100B+", value: 100_000_000_000 },
  { label: "$50B+", value: 50_000_000_000 },
  { label: "$10B+", value: 10_000_000_000 },
  { label: "$5B+", value: 5_000_000_000 },
  { label: "$1B+", value: 1_000_000_000 },
];

export default function EventsPage() {
  const [activeTab, setActiveTab] = useState<"events" | "earnings">("events");
  const [weekStart, setWeekStart] = useState<Date>(() => startOfWeek(new Date()));
  const [minMcap, setMinMcap] = useState<number>(100_000_000_000);
  const [activeRegions, setActiveRegions] = useState<Set<string>>(
    () => new Set(["us"])
  );
  const [econ, setEcon] = useState<EconomicEvent[] | null>(null);
  const [earnings, setEarnings] = useState<EarningsItem[] | null>(null);
  const [loadingEcon, setLoadingEcon] = useState(false);
  const [loadingEarn, setLoadingEarn] = useState(false);
  const [errorEcon, setErrorEcon] = useState<string | null>(null);
  const [errorEarn, setErrorEarn] = useState<string | null>(null);

  const weekEnd = useMemo(() => {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + 6);
    d.setUTCHours(23, 59, 59, 999);
    return d;
  }, [weekStart]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setUTCDate(weekStart.getUTCDate() + i);
      return d;
    });
  }, [weekStart]);

  const loadAll = async () => {
    setLoadingEcon(true);
    setLoadingEarn(true);
    setErrorEcon(null);
    setErrorEarn(null);

    const fromIso = weekStart.toISOString();
    const toIso = weekEnd.toISOString();

    fetch(`/api/events/economic?from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setEcon(d.events || []);
      })
      .catch((e) => setErrorEcon(String(e)))
      .finally(() => setLoadingEcon(false));

    fetch(`/api/events/earnings?from=${encodeURIComponent(fromIso)}&minMcap=${minMcap}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setEarnings(d.earnings || []);
      })
      .catch((e) => setErrorEarn(String(e)))
      .finally(() => setLoadingEarn(false));
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart.getTime(), minMcap]);

  const shiftWeek = (delta: number) => {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + delta * 7);
    setWeekStart(d);
  };

  const goCurrent = () => setWeekStart(startOfWeek(new Date()));

  const allowedCountries = useMemo(() => {
    const set = new Set<string>();
    REGIONS.forEach((r) => {
      if (activeRegions.has(r.key)) r.countries.forEach((c) => set.add(c));
    });
    return set;
  }, [activeRegions]);

  const econByDay = useMemo(() => {
    const map = new Map<string, EconomicEvent[]>();
    (econ || [])
      .filter((e) => allowedCountries.has(e.country))
      .forEach((e) => {
        const d = new Date(e.date);
        const key = fmtDateKey(d);
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(e);
      });
    return map;
  }, [econ, allowedCountries]);

  const toggleRegion = (key: string) => {
    setActiveRegions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const earnByDay = useMemo(() => {
    const map = new Map<string, { bmo: EarningsItem[]; amc: EarningsItem[]; tas: EarningsItem[] }>();
    (earnings || []).forEach((e) => {
      if (!map.has(e.date)) map.set(e.date, { bmo: [], amc: [], tas: [] });
      map.get(e.date)![e.time].push(e);
    });
    return map;
  }, [earnings]);

  const todayKey = useMemo(() => fmtDateKey(new Date()), []);

  const weekLabel = `${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;

  return (
    <div className="space-y-6">
      {/* Tab switcher + week nav */}
      <div className="flex items-center justify-between gap-3 w-full">
        <div className="flex items-stretch gap-3">
          <button
            onClick={() => setActiveTab("events")}
            className={cn(
              "text-left px-5 py-4 rounded-xl border transition-colors",
              activeTab === "events"
                ? "border-primary/40 bg-primary/5 text-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <p className={cn("text-lg font-bold tracking-tight", activeTab === "events" ? "text-foreground" : "text-muted-foreground")}>Events</p>
            <p className="text-sm mt-0.5 text-muted-foreground">Trading calendar and market newsfeed</p>
          </button>

          <button
            onClick={() => setActiveTab("earnings")}
            className={cn(
              "text-left px-5 py-4 rounded-xl border transition-colors",
              activeTab === "earnings"
                ? "border-primary/40 bg-primary/5 text-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/30"
            )}
          >
            <p className={cn("text-lg font-bold tracking-tight", activeTab === "earnings" ? "text-foreground" : "text-muted-foreground")}>Earnings Calendar</p>
            <p className="text-sm mt-0.5 text-muted-foreground">Weekly earnings reports for major US-listed companies</p>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shiftWeek(-1)} title="Previous week">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goCurrent}>
            {weekLabel}
          </Button>
          <Button variant="outline" size="icon" onClick={() => shiftWeek(1)} title="Next week">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={loadAll} title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Tab 1: Events — two-column layout */}
      {activeTab === "events" && (
        <div className="flex gap-4 items-start">
          {/* Left: Newsfeed */}
          <div className="w-[520px] shrink-0">
            <NewsfeedPanel />
          </div>

          {/* Right: Trading Calendar */}
          <div className="flex-1 min-w-0">
            <section className="rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-5 py-3 gap-4">
                <div>
                  <h2 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">Trading Calendar</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Times shown in UTC · High-impact only</p>
                </div>
                <div className="flex items-center gap-2">
                  {loadingEcon && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                  <div className="flex items-center gap-1">
                    {REGIONS.map((r) => {
                      const active = activeRegions.has(r.key);
                      return (
                        <button
                          key={r.key}
                          onClick={() => toggleRegion(r.key)}
                          className={cn(
                            "h-7 px-2.5 rounded-md border text-xs font-medium transition-colors",
                            active
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border bg-background text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="p-5 space-y-5">
                {errorEcon && <p className="text-sm text-red-500">{errorEcon}</p>}
                {!loadingEcon && econ && econ.length === 0 && (
                  <p className="text-sm text-muted-foreground">No high-impact events this week.</p>
                )}
                {weekDays.map((d) => {
                  const key = fmtDateKey(d);
                  const events = econByDay.get(key) || [];
                  if (events.length === 0) return null;
                  const isToday = key === todayKey;
                  return (
                    <div key={key} className={cn("space-y-2 rounded-lg", isToday && "bg-primary/5 border border-primary/20 px-3 py-2 -mx-3")}>
                      <h3 className={cn("text-xs font-semibold uppercase tracking-wider", isToday ? "text-primary" : "text-muted-foreground")}>
                        {fmtDayLabel(d)}
                        {isToday && <span className="ml-2 normal-case tracking-normal font-medium bg-primary/20 text-primary px-1.5 py-0.5 rounded-full text-[10px]">Today</span>}
                      </h3>
                      <div className="space-y-1">
                        {events.map((e) => {
                          const topTier = isTopTierEvent(e);
                          return (
                            <div
                              key={e.id}
                              className={cn(
                                "flex items-start gap-4 rounded-lg px-3 py-2 hover:bg-muted/40 transition-colors",
                                topTier && "bg-red-500/5 border border-red-500/20 hover:bg-red-500/10"
                              )}
                            >
                              <div className="font-mono text-xs text-muted-foreground w-12 mt-0.5 shrink-0">
                                {fmtTimeUtc(e.date)}
                              </div>
                              <div className="text-base shrink-0 w-6 text-center">
                                {COUNTRY_FLAG[e.country] || e.country}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  {topTier && (
                                    <Flag className="h-3 w-3 shrink-0 fill-red-500 text-red-500" />
                                  )}
                                  <span className={cn("text-sm font-medium truncate", topTier && "font-semibold")}>
                                    {e.title}
                                    {e.period && <span className="text-muted-foreground font-normal ml-1">({e.period})</span>}
                                  </span>
                                </div>
                                {(e.forecast != null || e.previous != null || e.actual != null) && (
                                  <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                                    {e.actual != null && <span>Actual: <span className="text-foreground">{e.actual}{e.unit || ""}</span></span>}
                                    {e.forecast != null && <span>Forecast: {e.forecast}{e.unit || ""}</span>}
                                    {e.previous != null && <span>Prev: {e.previous}{e.unit || ""}</span>}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Tab 2: Earnings Calendar */}
      {activeTab === "earnings" && (
        <section className="rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div>
              <h2 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">Earnings Calendar</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Mon–Fri · Major US-listed companies</p>
            </div>
            <div className="flex items-center gap-2">
              {loadingEarn && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              <select
                value={minMcap}
                onChange={(e) => setMinMcap(Number(e.target.value))}
                className="h-8 rounded-md border border-border bg-background px-2 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-ring"
                title="Minimum market cap filter"
              >
                {MCAP_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="p-5">
            {errorEarn && <p className="text-sm text-red-500 mb-3">{errorEarn}</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              {weekDays.slice(0, 5).map((d) => {
                const key = fmtDateKey(d);
                const groups = earnByDay.get(key);
                const dayLabel = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
                const dateLabel = d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
                const isToday = key === todayKey;
                return (
                  <div key={key} className={cn("rounded-lg border overflow-hidden", isToday ? "border-primary/50 bg-primary/[0.03]" : "border-border bg-muted/20")}>
                    <div className={cn("px-4 py-3 border-b", isToday ? "border-primary/30 bg-primary/10" : "border-border bg-muted/30")}>
                      <div className={cn("text-xs font-semibold uppercase tracking-wider", isToday ? "text-primary" : "text-muted-foreground")}>
                        {dateLabel}
                        {isToday && <span className="ml-1.5 normal-case tracking-normal font-medium bg-primary/20 text-primary px-1.5 py-0.5 rounded-full text-[10px]">Today</span>}
                      </div>
                      <div className="text-base font-semibold">{dayLabel}</div>
                    </div>
                    <div className="p-3 space-y-4 min-h-[140px]">
                      {!groups && !loadingEarn && (
                        <p className="text-xs text-muted-foreground text-center py-4">No earnings</p>
                      )}
                      {groups && (
                        <>
                          {groups.bmo.length > 0 && (
                            <EarningsGroup label="Before Open" items={groups.bmo} />
                          )}
                          {groups.amc.length > 0 && (
                            <EarningsGroup label="After Close" items={groups.amc} />
                          )}
                          {groups.tas.length > 0 && (
                            <EarningsGroup label="Time TBD" items={groups.tas} />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

const LOGO_SOURCES = [
  (s: string) => `https://assets.parqet.com/logos/symbol/${s}`,
  (s: string) => `https://financialmodelingprep.com/image-stock/${s}.png`,
];

function TickerLogo({ symbol }: { symbol: string }) {
  const [srcIdx, setSrcIdx] = useState(0);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="h-9 w-9 shrink-0 rounded-full bg-muted flex items-center justify-center">
        <span className="text-[11px] font-bold text-muted-foreground">{symbol.slice(0, 2)}</span>
      </div>
    );
  }
  return (
    <img
      src={LOGO_SOURCES[srcIdx](symbol)}
      alt={symbol}
      onError={() => {
        if (srcIdx < LOGO_SOURCES.length - 1) setSrcIdx(srcIdx + 1);
        else setFailed(true);
      }}
      className="h-9 w-9 shrink-0 rounded-full object-cover bg-white"
      loading="lazy"
    />
  );
}

function EarningsGroup({ label, items }: { label: string; items: EarningsItem[] }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold px-1 mb-2">
        {label}
      </div>
      <div className="space-y-1">
        {items.map((e) => {
          const mega = e.marketCap != null && e.marketCap >= 1e12;
          return (
            <div
              key={`${e.date}-${e.symbol}`}
              className={cn(
                "flex items-center gap-3 px-2 py-2 rounded-md transition-colors",
                mega
                  ? "bg-red-500/5 border border-red-500/20 hover:bg-red-500/10"
                  : "hover:bg-muted/40"
              )}
              title={`${e.name}${e.epsForecast ? ` · EPS est: ${e.epsForecast}` : ""}`}
            >
              <TickerLogo symbol={e.symbol} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  {mega && <Flag className="h-3 w-3 shrink-0 fill-red-500 text-red-500" />}
                  <span className={cn("text-sm font-mono font-bold", mega && "text-foreground")}>{e.symbol}</span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {fmtMcap(e.marketCap)}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground truncate leading-tight mt-0.5">{e.name}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function fmtMcap(n: number | null): string {
  if (n == null) return "—";
  if (n >= 1e12) return `$${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(0)}M`;
  return `$${n.toLocaleString()}`;
}

// ─── Newsfeed ────────────────────────────────────────────────────────────────

const FEED_ACCOUNTS = [
  { handle: "zerohedge", name: "ZeroHedge" },
  { handle: "solidintel_x", name: "Solid Intel" },
  { handle: "WatcherGuru", name: "Watcher.Guru" },
  { handle: "KobeissLetter", name: "Kobeiss Letter" },
  { handle: "DeItaone", name: "Walter Bloomberg" },
];

interface TweetItem {
  id: string;
  handle: string;
  name: string;
  text: string;
  date: string;
  url: string;
}

function timeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (h < 24) return `${h}h`;
  return `${d}d`;
}

interface DebugInfo { handle: string; count: number; source: string | null; error: string | null }

const AVATAR_CACHE_KEY = "onepercent_avatars_v1";

function loadCachedAvatars(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(AVATAR_CACHE_KEY) ?? "{}"); } catch { return {}; }
}

function saveCachedAvatars(avatars: Record<string, string>) {
  try { localStorage.setItem(AVATAR_CACHE_KEY, JSON.stringify(avatars)); } catch {}
}

const AVATAR_FALLBACKS = [
  (h: string) => `https://unavatar.io/x/${h}`,
  (h: string) => `https://unavatar.io/twitter/${h}`,
];

function AccountAvatar({ handle, name, src }: { handle: string; name: string; src?: string }) {
  const sources = [src, ...AVATAR_FALLBACKS.map((f) => f(handle))].filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  if (failed) {
    return (
      <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0">
        <span className="text-[11px] font-bold text-muted-foreground">{initials}</span>
      </div>
    );
  }
  return (
    <img
      src={sources[idx]}
      alt={name}
      onError={() => {
        if (idx < sources.length - 1) setIdx(idx + 1);
        else setFailed(true);
      }}
      className="h-9 w-9 rounded-full object-cover bg-muted shrink-0"
    />
  );
}

const CACHE_KEY = "onepercent_newsfeed_v1";
const CACHE_TTL_MS = 5 * 60 * 1000;

function NewsfeedPanel() {
  const [tweets, setTweets] = useState<TweetItem[]>([]);
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [debug, setDebug] = useState<DebugInfo[]>([]);

  const fetchFresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/newsfeed");
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      const incoming: TweetItem[] = data.tweets || [];
      const incomingAvatars: Record<string, string> = data.avatars || {};
      setTweets(incoming);
      setDebug(data.debug || []);
      setStale(false);
      const now = Date.now();
      setLastUpdated(new Date(now));
      const merged = { ...loadCachedAvatars(), ...incomingAvatars };
      setAvatars(merged);
      saveCachedAvatars(merged);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ tweets: incoming, ts: now, debug: data.debug || [] }));
      } catch {}
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setAvatars(loadCachedAvatars());
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const { tweets: cached, ts, debug: cachedDebug } = JSON.parse(raw);
        if (cached?.length) {
          setTweets(cached);
          setDebug(cachedDebug || []);
          setLastUpdated(new Date(ts));
          setStale(Date.now() - ts > CACHE_TTL_MS);
        }
      }
    } catch {}
    fetchFresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayed = filter ? tweets.filter((t) => t.handle === filter) : tweets;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">Newsfeed</h2>
        <div className="flex items-center gap-2 shrink-0">
          {lastUpdated && (
            <span className={cn("text-xs", stale ? "text-amber-500" : "text-muted-foreground")}>
              {loading ? "Refreshing…" : `${timeAgo(lastUpdated)}${stale ? " · stale" : ""}`}
            </span>
          )}
          <button
            onClick={fetchFresh}
            disabled={loading}
            className="h-7 w-7 rounded-full flex items-center justify-center border border-border hover:bg-muted/50 transition-colors disabled:opacity-50"
            title="Refresh"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Account filters */}
      <div className="flex items-center gap-1 flex-wrap">
        <button
          onClick={() => setFilter(null)}
          className={cn(
            "h-6 px-2.5 rounded-full text-xs font-medium transition-colors",
            !filter ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          )}
        >
          All
        </button>
        {FEED_ACCOUNTS.map((a) => (
          <button
            key={a.handle}
            onClick={() => setFilter(filter === a.handle ? null : a.handle)}
            className={cn(
              "h-6 px-2.5 rounded-full text-xs font-medium transition-colors",
              filter === a.handle ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            {a.name}
          </button>
        ))}
      </div>

      {/* Scrollable feed */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-y-auto max-h-[calc(100vh-280px)]">
          {loading && tweets.length === 0 && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {error && (
            <div className="px-4 py-4 text-sm text-red-500">{error}</div>
          )}
          {!loading && !error && tweets.length === 0 && (
            <div className="px-4 py-8 space-y-4">
              <p className="text-center text-sm text-muted-foreground">No tweets loaded.</p>
              {debug.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground mb-2">Source status:</p>
                  {debug.map((d) => (
                    <div key={d.handle} className="flex items-start gap-2 text-xs font-mono">
                      <span className={d.count > 0 ? "text-green-400" : "text-red-400"}>{d.count > 0 ? "✓" : "✗"}</span>
                      <span className="text-muted-foreground w-28 shrink-0">@{d.handle}</span>
                      <span className="text-muted-foreground/60 truncate">{d.error ?? d.source ?? "—"}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {displayed.map((tweet, i) => {
            const account = FEED_ACCOUNTS.find((a) => a.handle === tweet.handle)!;
            return (
              <a
                key={tweet.id}
                href={tweet.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex gap-3 px-4 py-3 hover:bg-muted/20 transition-colors cursor-pointer",
                  i !== 0 && "border-t border-border/60"
                )}
              >
                <AccountAvatar handle={tweet.handle} name={account?.name ?? tweet.handle} src={avatars[tweet.handle]} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-1 mb-0.5">
                    <span className="text-sm font-bold leading-tight truncate">{account?.name ?? tweet.handle}</span>
                    <span className="text-xs text-muted-foreground shrink-0">@{tweet.handle}</span>
                    <span className="text-xs text-muted-foreground shrink-0">· {timeAgo(new Date(tweet.date))}</span>
                  </div>
                  <p className="text-sm leading-snug text-foreground/85">{tweet.text}</p>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
