"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  EmptyState,
  NativeSelect,
} from "@arclivo/ui";
import type { CalendarEventItem } from "@/server/school/school-erp.service";

export function SchoolCalendar({
  initialMonthIso,
  initialNow,
  initialItems,
  plannedSources,
  authorizedBranches,
}: {
  initialMonthIso: string;
  initialNow: number;
  initialItems: CalendarEventItem[];
  plannedSources: Array<{ key: string; label: string; phase: string }>;
  authorizedBranches: Array<{ id: string; name: string }>;
}) {
  const [view, setView] = useState<"month" | "week" | "list">("month");
  const [now, setNow] = useState(initialNow);
  const [monthIso, setMonthIso] = useState(initialMonthIso);
  const [items, setItems] = useState(initialItems);
  const [branchId, setBranchId] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventItem | null>(null);

  const todayIso = new Date(now).toISOString().slice(0, 10);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const loadMonth = async (nextMonth: string, branch = branchId, cat = categoryFilter) => {
    const params = new URLSearchParams({ month: nextMonth });
    if (branch) params.set("branchId", branch);
    if (cat) params.set("category", cat);
    const res = await fetch(`/api/v1/school/calendar?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      setMonthIso(json.data?.monthIso ?? nextMonth);
      setItems(json.data?.items ?? []);
    }
  };

  const shiftMonth = (delta: number) => {
    const [yStr, mStr] = monthIso.split("-");
    const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
    const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    void loadMonth(next);
  };

  const daysInMonthGrid = useMemo(() => {
    const [yStr, mStr] = monthIso.split("-");
    const year = Number(yStr);
    const monthIndex = Number(mStr) - 1;
    const first = new Date(Date.UTC(year, monthIndex, 1));
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const startPad = first.getUTCDay();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startPad; i += 1) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= lastDay; d += 1) {
      cells.push({
        iso: `${monthIso}-${String(d).padStart(2, "0")}`,
        dayNum: d,
      });
    }
    return cells;
  }, [monthIso]);

  const categories = useMemo(
    () => [...new Set(items.map((i) => i.category))],
    [items],
  );

  const visibleItems = useMemo(() => {
    if (view === "week") {
      return items.filter((i) => Math.abs(new Date(i.startAt).getTime() - now) <= 7 * 86_400_000);
    }
    return items;
  }, [items, now, view]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-28 text-center text-sm font-semibold">{monthIso}</span>
          <Button type="button" size="sm" variant="outline" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {authorizedBranches.length > 1 && (
            <NativeSelect
              aria-label="Filter calendar by branch"
              value={branchId}
              onChange={(e) => {
                const next = e.currentTarget.value;
                setBranchId(next);
                void loadMonth(monthIso, next, categoryFilter);
              }}
              className="h-8 w-40 text-xs"
            >
              <option value="">All authorized campuses</option>
              {authorizedBranches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </NativeSelect>
          )}
          <NativeSelect
            aria-label="Filter calendar by category"
            value={categoryFilter}
            onChange={(e) => {
              const next = e.currentTarget.value;
              setCategoryFilter(next);
              void loadMonth(monthIso, branchId, next);
            }}
            className="h-8 w-36 text-xs"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </NativeSelect>
          <div className="inline-flex rounded-md border border-border p-0.5 text-xs">
            {(["month", "week", "list"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`rounded px-2.5 py-1 capitalize ${
                  view === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === "month" ? (
        <Card>
          <CardContent className="p-3">
            <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[11px] font-semibold text-muted-foreground">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {daysInMonthGrid.map((cell, idx) => {
                if (!cell.iso) {
                  return <div key={`pad-${idx}`} className="min-h-20 rounded bg-muted/20" />;
                }
                const dayEvents = items.filter((e) => e.startAt.slice(0, 10) === cell.iso);
                const isToday = cell.iso === todayIso;
                return (
                  <div
                    key={cell.iso}
                    className={`min-h-20 rounded border p-1.5 text-xs ${
                      isToday ? "border-primary bg-primary/5" : "border-border bg-card"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-medium ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                        {cell.dayNum}
                      </span>
                      {isToday && <span className="size-1.5 rounded-full bg-primary" aria-label="Today" />}
                    </div>
                    <div className="mt-1 space-y-0.5">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className="block w-full truncate rounded bg-primary/10 px-1 py-0.5 text-left text-[10px] font-medium text-primary hover:bg-primary/20"
                        >
                          {ev.title}
                        </button>
                      ))}
                      {dayEvents.length > 2 && (
                        <p className="text-[10px] text-muted-foreground">+{dayEvents.length - 2} more</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title="No scheduled school events"
          description="Published public events and academic calendar milestones for your authorized branches will appear here."
        />
      ) : (
        <div className="space-y-2">
          {visibleItems.map((ev) => (
            <Card key={ev.id}>
              <CardContent className="flex items-center justify-between gap-3 p-4 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{ev.category}</Badge>
                    <span className="font-medium text-muted-foreground">{ev.startAt.slice(0, 10)}</span>
                    {ev.branchName && <span className="text-muted-foreground">· {ev.branchName}</span>}
                  </div>
                  <p className="text-sm font-semibold text-foreground">{ev.title}</p>
                  {ev.venue && (
                    <p className="flex items-center gap-1 text-muted-foreground">
                      <MapPin className="size-3" aria-hidden="true" /> {ev.venue}
                    </p>
                  )}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => setSelectedEvent(ev)}>
                  Details
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="border-dashed">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Registered future internal calendar sources
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {plannedSources.map((src) => (
            <Badge key={src.key} variant="outline" className="text-xs text-muted-foreground">
              {src.label} ({src.phase})
            </Badge>
          ))}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selectedEvent)} onOpenChange={(open) => !open && setSelectedEvent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedEvent?.title}</DialogTitle>
            <DialogDescription>
              {selectedEvent?.category} · {selectedEvent?.startAt.slice(0, 10)}
              {selectedEvent?.branchName ? ` · ${selectedEvent.branchName}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm text-muted-foreground">
            {selectedEvent?.venue && <p>Venue: {selectedEvent.venue}</p>}
            <p>{selectedEvent?.description || "No additional summary description provided."}</p>
            <Badge variant="secondary">{selectedEvent?.status}</Badge>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
