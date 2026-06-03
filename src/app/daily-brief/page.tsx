"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextarea, prepareRichHtmlForDisplay, stripGeneratedSpacers } from "@/components/ui/rich-textarea";
import { Plus, Trash2, Pencil, Check, X, FileText, Calendar, ClipboardList } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface DailyBrief {
  id: string;
  title: string | null;
  content: string;
  source: string;
  briefDate: string;
  createdAt: string;
  updatedAt: string;
}

function isEmptyHtml(html: string): boolean {
  return !html || html === "<p></p>" || !html.replace(/<[^>]+>/g, "").trim();
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

function todayLocalISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getISOWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function getISOWeekYear(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  return d.getUTCFullYear();
}

interface DayGroup {
  date: string;
  briefs: DailyBrief[];
}
interface WeekGroup {
  weekNumber: number;
  weekYear: number;
  days: DayGroup[];
}
interface MonthGroup {
  monthKey: string;
  monthLabel: string;
  weeks: WeekGroup[];
}

export default function DailyBriefPage() {
  const [briefs, setBriefs] = useState<DailyBrief[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [draftDate, setDraftDate] = useState(todayLocalISO());
  const [draftSource, setDraftSource] = useState("gina");

  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string | null>(null);

  const loadBriefs = async () => {
    setLoading(true);
    const res = await fetch("/api/daily-brief");
    const data: DailyBrief[] = await res.json();
    setBriefs(data);
    if (!selectedId && data.length > 0) setSelectedId(data[0].id);
    setLoading(false);
  };

  useEffect(() => {
    loadBriefs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = useMemo(
    () => briefs.find((b) => b.id === selectedId) || null,
    [briefs, selectedId]
  );

  const renderedHtml = useMemo(() => {
    if (!selected) return "";
    // Preserve empty paragraphs (spacers) — TipTap's getHTML() strips the
    // internal <br> ProseMirror uses, so browsers collapse them to zero height.
    return prepareRichHtmlForDisplay(stripGeneratedSpacers(selected.content));
  }, [selected]);

  const openNew = () => {
    setCreating(true);
    setEditing(false);
    setDraftTitle("");
    setDraftContent("");
    setDraftDate(todayLocalISO());
    setDraftSource("gina");
  };

  const openEdit = () => {
    if (!selected) return;
    setEditing(true);
    setCreating(false);
    setDraftTitle(selected.title || "");
    setDraftContent(stripGeneratedSpacers(selected.content));
    setDraftDate(selected.briefDate.slice(0, 10));
    setDraftSource(selected.source);
  };

  const cancelDraft = () => {
    setCreating(false);
    setEditing(false);
  };

  const saveDraft = async () => {
    if (isEmptyHtml(draftContent)) return;
    const payload = {
      title: draftTitle.trim() || null,
      content: stripGeneratedSpacers(draftContent),
      source: draftSource,
      briefDate: new Date(draftDate).toISOString(),
    };
    if (creating) {
      const res = await fetch("/api/daily-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const created: DailyBrief = await res.json();
      setBriefs((prev) => [created, ...prev]);
      setSelectedId(created.id);
      jumpToBriefDate(created.briefDate);
    } else if (editing && selected) {
      const res = await fetch(`/api/daily-brief/${selected.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const updated: DailyBrief = await res.json();
      setBriefs((prev) =>
        prev
          .map((b) => (b.id === updated.id ? updated : b))
          .sort((a, b) => new Date(b.briefDate).getTime() - new Date(a.briefDate).getTime())
      );
      jumpToBriefDate(updated.briefDate);
    }
    setCreating(false);
    setEditing(false);
  };

  const deleteBrief = async () => {
    if (!selected) return;
    if (!confirm("Delete this brief?")) return;
    await fetch(`/api/daily-brief/${selected.id}`, { method: "DELETE" });
    setBriefs((prev) => prev.filter((b) => b.id !== selected.id));
    setSelectedId(null);
  };

  // Group briefs hierarchically: Month → ISO Week → Day
  const groupedBriefs = useMemo<MonthGroup[]>(() => {
    const monthsMap = new Map<string, MonthGroup>();

    briefs.forEach((b) => {
      const date = new Date(b.briefDate);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const weekNumber = getISOWeek(date);
      const weekYear = getISOWeekYear(date);
      const dayKey = b.briefDate.slice(0, 10);

      if (!monthsMap.has(monthKey)) {
        monthsMap.set(monthKey, {
          monthKey,
          monthLabel: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
          weeks: [],
        });
      }
      const month = monthsMap.get(monthKey)!;

      let week = month.weeks.find((w) => w.weekNumber === weekNumber && w.weekYear === weekYear);
      if (!week) {
        week = { weekNumber, weekYear, days: [] };
        month.weeks.push(week);
      }

      let day = week.days.find((d) => d.date === dayKey);
      if (!day) {
        day = { date: dayKey, briefs: [] };
        week.days.push(day);
      }
      day.briefs.push(b);
    });

    const result = Array.from(monthsMap.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    result.forEach((m) => {
      m.weeks.sort((a, b) => b.weekNumber - a.weekNumber);
      m.weeks.forEach((w) => w.days.sort((a, b) => b.date.localeCompare(a.date)));
    });
    return result;
  }, [briefs]);

  // Default selection: current week if present, otherwise most recent week with data
  useEffect(() => {
    if (groupedBriefs.length === 0) return;
    if (selectedMonthKey && selectedWeekKey) return;

    const today = new Date();
    const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
    const currentWeekKey = `${getISOWeekYear(today)}-W${getISOWeek(today)}`;

    const currentMonth = groupedBriefs.find((m) => m.monthKey === currentMonthKey);
    const currentWeek = currentMonth?.weeks.find(
      (w) => `${w.weekYear}-W${w.weekNumber}` === currentWeekKey
    );
    if (currentMonth && currentWeek) {
      setSelectedMonthKey(currentMonthKey);
      setSelectedWeekKey(currentWeekKey);
      return;
    }

    const mostRecentMonth = groupedBriefs[0];
    const mostRecentWeek = mostRecentMonth?.weeks[0];
    if (mostRecentMonth && mostRecentWeek) {
      setSelectedMonthKey(mostRecentMonth.monthKey);
      setSelectedWeekKey(`${mostRecentWeek.weekYear}-W${mostRecentWeek.weekNumber}`);
    }
  }, [groupedBriefs, selectedMonthKey, selectedWeekKey]);

  const selectedMonth = useMemo(
    () => groupedBriefs.find((m) => m.monthKey === selectedMonthKey) || null,
    [groupedBriefs, selectedMonthKey]
  );

  const selectedWeek = useMemo(
    () =>
      selectedMonth?.weeks.find(
        (w) => `${w.weekYear}-W${w.weekNumber}` === selectedWeekKey
      ) || null,
    [selectedMonth, selectedWeekKey]
  );

  const handleMonthChange = (monthKey: string) => {
    setSelectedMonthKey(monthKey);
    const month = groupedBriefs.find((m) => m.monthKey === monthKey);
    const firstWeek = month?.weeks[0];
    if (firstWeek) {
      setSelectedWeekKey(`${firstWeek.weekYear}-W${firstWeek.weekNumber}`);
    } else {
      setSelectedWeekKey(null);
    }
  };

  const jumpToBriefDate = (isoDate: string) => {
    const d = new Date(isoDate);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const wk = `${getISOWeekYear(d)}-W${getISOWeek(d)}`;
    setSelectedMonthKey(mk);
    setSelectedWeekKey(wk);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Daily Brief</h1>
          <p className="text-muted-foreground">
            Market recap agents · Import from Gina or paste manually
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/marketplans/current-day">
            <Button variant="outline">
              <ClipboardList className="mr-2 h-4 w-4" />
              Current Day
            </Button>
          </Link>
          <Button onClick={openNew}>
            <Plus className="mr-2 h-4 w-4" />
            New Brief
          </Button>
        </div>
      </div>

      {/* Composer */}
      {(creating || editing) && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {creating ? "New brief" : "Edit brief"}
            </h2>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={cancelDraft}>
                <X className="mr-2 h-4 w-4" /> Cancel
              </Button>
              <Button size="sm" onClick={saveDraft} disabled={isEmptyHtml(draftContent)}>
                <Check className="mr-2 h-4 w-4" /> Save
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Title</label>
              <Input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Optional title (e.g. Morning recap)"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Date</label>
              <Input
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Source</label>
            <select
              value={draftSource}
              onChange={(e) => setDraftSource(e.target.value)}
              className="h-9 rounded-md border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="gina">Gina</option>
              <option value="openclaw">OpenClaw</option>
              <option value="xavier-fenaux">Xavier Fenaux</option>
              <option value="manual">Manual</option>
              <option value="webhook">Webhook</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">
              Content
            </label>
            <RichTextarea
              value={draftContent}
              onChange={setDraftContent}
              placeholder="Paste the brief from Gina here — tables, headings and formatting are supported..."
              uploadContext="daily-brief"
              className="min-h-[320px]"
            />
          </div>
        </div>
      )}

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        {/* Sidebar list */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  History
                </h2>
                <p className="text-xs text-muted-foreground">
                  {(() => {
                    const count = selectedWeek
                      ? selectedWeek.days.reduce((n, d) => n + d.briefs.length, 0)
                      : briefs.length;
                    return `${count} ${count === 1 ? "brief" : "briefs"}`;
                  })()}
                </p>
              </div>
              {groupedBriefs.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={selectedMonthKey || ""}
                    onChange={(e) => handleMonthChange(e.target.value)}
                    className="h-8 rounded-md border border-border bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {groupedBriefs.map((m) => (
                      <option key={m.monthKey} value={m.monthKey}>
                        {m.monthLabel}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedWeekKey || ""}
                    onChange={(e) => setSelectedWeekKey(e.target.value)}
                    disabled={!selectedMonth || selectedMonth.weeks.length === 0}
                    className="h-8 rounded-md border border-border bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
                  >
                    {selectedMonth?.weeks.map((w) => (
                      <option
                        key={`${w.weekYear}-W${w.weekNumber}`}
                        value={`${w.weekYear}-W${w.weekNumber}`}
                      >
                        Week {w.weekNumber}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="max-h-[calc(100vh-300px)] overflow-y-auto p-2 space-y-3">
              {loading && <p className="text-sm text-muted-foreground px-3 py-4">Loading...</p>}
              {!loading && briefs.length === 0 && (
                <div className="px-3 py-8 text-center">
                  <FileText className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">No briefs yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Click &quot;New Brief&quot; to add one</p>
                </div>
              )}
              {!loading && selectedWeek &&
                selectedWeek.days.map((day) => (
                  <div key={day.date}>
                    <div className="px-2 py-1 text-[10px] uppercase tracking-wider font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" />
                      {fmtDate(day.date)}
                    </div>
                    <div className="space-y-0.5">
                      {day.briefs.map((b) => {
                        const isSelected = b.id === selectedId;
                        return (
                          <button
                            key={b.id}
                            onClick={() => setSelectedId(b.id)}
                            className={cn(
                              "w-full text-left px-3 py-2 rounded-md transition-colors",
                              isSelected
                                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                                : "hover:bg-muted/40"
                            )}
                          >
                            <div className="text-sm font-medium truncate">
                              {b.title || "Untitled brief"}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                {b.source}
                              </span>
                              <span className="text-[10px] text-muted-foreground">·</span>
                              <span className="text-[10px] text-muted-foreground">
                                {fmtTime(b.createdAt)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              {!loading && briefs.length > 0 && !selectedWeek && (
                <p className="text-sm text-muted-foreground px-3 py-4">
                  No briefs for the selected period
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* Detail */}
        <main className="min-w-0">
          {!selected && !creating && !editing && (
            <div className="rounded-xl border border-dashed border-border bg-card/40 p-16 flex flex-col items-center justify-center text-center">
              <FileText className="h-10 w-10 text-muted-foreground mb-3" />
              <p className="text-muted-foreground">Select a brief to view it</p>
              <p className="text-xs text-muted-foreground mt-1">or create a new one</p>
            </div>
          )}
          {selected && !creating && !editing && (
            <div className="rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-5 py-3 gap-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold truncate">
                    {selected.title || "Untitled brief"}
                  </h2>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted-foreground">{fmtDate(selected.briefDate)}</span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      {selected.source}
                    </span>
                    <span className="text-xs text-muted-foreground">·</span>
                    <span className="text-xs text-muted-foreground">Added {fmtTime(selected.createdAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" onClick={openEdit} title="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="destructive" size="icon" onClick={deleteBrief} title="Delete">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="p-6">
                <div
                  className="rich-editor-content"
                  dangerouslySetInnerHTML={{ __html: renderedHtml }}
                />
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
