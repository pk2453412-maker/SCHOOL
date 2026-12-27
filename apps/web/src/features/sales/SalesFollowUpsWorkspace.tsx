"use client";

import { salesDay, salesInstant } from "./sales-time";
import { SalesContact } from "./SalesContact";
import { SalesLeadPicker } from "./SalesLeadPicker";
import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
  PageSkeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@arclivo/ui";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, ListChecks, Plus, RotateCcw } from "lucide-react";
import {
  formatSalesDate,
  formatSalesDateTime,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
  toDateTimeLocalValue,
} from "./sales-ui-helpers";

interface FollowUpItem {
  id: string;
  leadId: string;
  prospectId: string | null;
  title: string;
  followUpType: string;
  priority: string;
  status: string;
  notes: string | null;
  outcomeNotes: string | null;
  dueAt: string;
  completedAt: string | null;
  lead: {
    id: string;
    referenceCode: string;
    schoolName: string;
    contactName: string | null;
    status: string;
    phone: string;
    email: string | null;
  };
  prospect: { id: string; referenceCode: string; stage: string } | null;
}

interface FollowUpsResponse {
  canManage: boolean;
  counts: { overdue: number; today: number; upcoming: number; completed: number; cancelled: number };
  page: number; pageSize: number; total: number;
  groups: {
    overdue: FollowUpItem[];
    today: FollowUpItem[];
    upcoming: FollowUpItem[];
    completed: FollowUpItem[];
    cancelled: FollowUpItem[];
  };
  items: FollowUpItem[];
}



export function SalesFollowUpsWorkspace() {
  const [data, setData] = useState<FollowUpsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"queue" | "calendar">("queue");
  const [bucket, setBucket] = useState<"overdue" | "today" | "upcoming" | "completed" | "cancelled">("today");
  const [page, setPage] = useState(0);
  const request = useRef(0);
  const [q, setQ] = useState("");
  const [priority, setPriority] = useState("");
  const [selectedDay, setSelectedDay] = useState(() => salesDay());

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    leadId: "",
    title: "",
    followUpType: "CALL",
    priority: "MEDIUM",
    dueAt: "",
    notes: "",
  });

  const [actionTask, setActionTask] = useState<{ mode: "complete" | "reschedule"; task: FollowUpItem } | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState("");
  const [rescheduleDueAt, setRescheduleDueAt] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const current = ++request.current;
    const params = new URLSearchParams({ page: String(page) });
    if (viewMode === "queue") params.set("bucket", bucket);
    else {
      params.set("dateFrom", selectedDay);
      params.set("dateTo", selectedDay);
    }
    if (q.trim()) params.set("q", q.trim());
    if (priority) params.set("priority", priority);

    try {
      const res = await salesApiFetch<FollowUpsResponse>(
        `/api/v1/platform/sales/follow-ups?${params.toString()}`,
      );
      if (current === request.current) {
        setData(res);
        setPage(res.page);
      }
    } catch (err) {
      if (current === request.current) { setError(err); setData(null); }
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [priority, q, bucket, selectedDay, page, viewMode]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  function openCreateModal() { setCreateForm(form => ({ ...form, leadId: "" })); setCreateOpen(true); }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/follow-ups", {
        method: "POST",
        body: JSON.stringify({
          leadId: createForm.leadId,
          title: createForm.title,
          followUpType: createForm.followUpType,
          priority: createForm.priority,
          dueAt: salesInstant(createForm.dueAt),
          notes: createForm.notes || undefined,
        }),
      });
      setCreateOpen(false);
      setCreateForm((c) => ({ ...c, title: "", dueAt: "", notes: "" }));
      setFeedback("Follow-up scheduled.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setCreating(false);
    }
  }

  async function handleTaskMutation(e: FormEvent) {
    e.preventDefault();
    if (!actionTask) return;
    setSavingAction(true);
    setError(null);
    setFeedback(null);
    try {
      if (actionTask.mode === "complete") {
        await salesApiFetch(`/api/v1/platform/sales/follow-ups/${actionTask.task.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "COMPLETED",
            outcomeNotes: outcomeNotes.trim() || null,
          }),
        });
        setFeedback("Follow-up marked completed.");
      } else {
        await salesApiFetch(`/api/v1/platform/sales/follow-ups/${actionTask.task.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            dueAt: salesInstant(rescheduleDueAt),
            status: "PENDING",
          }),
        });
        setFeedback("Follow-up rescheduled.");
      }
      setActionTask(null);
      setOutcomeNotes("");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setSavingAction(false);
    }
  }

  async function handleCancelTask(taskId: string) {
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/follow-ups/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      setFeedback("Follow-up cancelled.");
      await load();
    } catch (err) {
      setError(err);
    }
  }

  function shiftDay(delta: number) {
    const d = new Date(`${selectedDay}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + delta);
    setPage(0); setSelectedDay(d.toISOString().slice(0, 10));
  }

  const dayTasks = data?.items ?? [];

  if (loading && !data) return <PageSkeleton />;

  const counts = data?.counts ?? { overdue: 0, today: 0, upcoming: 0, completed: 0, cancelled: 0 };
  const groups = data?.groups ?? { overdue: [], today: [], upcoming: [], completed: [], cancelled: [] };

  function renderTaskList(items: FollowUpItem[], emptyMessage: string) {
    if (loading) return <p role="status">Loading follow-ups…</p>;
    if (items.length === 0) {
      return (
        <Card>
          <CardContent className="py-8">
            <EmptyState title={emptyMessage} description="Tasks in this queue appear automatically based on scheduled due dates." />
          </CardContent>
        </Card>
      );
    }
    return (
      <div className="space-y-3">
        {items.map((task) => (
          <Card key={task.id} className="sales-task" data-priority={task.priority}>
            <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm">{task.title}</span>
                  <SalesStatusBadge status={task.priority} />
                  <SalesStatusBadge status={task.status} />
                  <Badge variant="outline">{task.followUpType}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  School:{" "}
                  <Link href={`/admin/sales/leads/${task.lead.id}`} className="font-medium text-primary hover:underline">
                    {task.lead.schoolName}
                  </Link>{" "}
                  ({task.lead.contactName || "Contact not added"}) · Due: {formatSalesDateTime(task.dueAt)}
                  {task.prospect ? (
                    <>
                      {" · "}
                      <Link href={`/admin/sales/prospects/${task.prospect.id}`} className="text-primary hover:underline">
                        Prospect {task.prospect.referenceCode}
                      </Link>
                    </>
                  ) : null}
                </p>
                <SalesContact phone={task.lead.phone} />
                {task.notes && <p className="text-xs text-muted-foreground">Notes: {task.notes}</p>}
                {task.outcomeNotes && <p className="text-xs text-foreground">Outcome: {task.outcomeNotes}</p>}
              </div>
              {data?.canManage && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {task.status === "PENDING" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => {
                          setActionTask({ mode: "complete", task });
                          setOutcomeNotes("");
                        }}
                      >
                        <CheckCircle2 aria-hidden="true" className="mr-1 size-3.5" />
                        Complete
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActionTask({ mode: "reschedule", task });
                          setRescheduleDueAt(toDateTimeLocalValue(task.dueAt));
                        }}
                      >
                        <Clock aria-hidden="true" className="mr-1 size-3.5" />
                        Reschedule
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleCancelTask(task.id)}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/sales/leads/${task.lead.id}`}>Open Lead</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="sales-list sales-followups space-y-5">
      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="sales-totals flex flex-wrap items-center gap-2">
          <Badge variant={counts.overdue > 0 ? "destructive" : "secondary"}>
            Overdue: {counts.overdue}
          </Badge>
          <Badge variant="warning">Today: {counts.today}</Badge>
          <Badge variant="outline">Upcoming: {counts.upcoming}</Badge>
          <Badge variant="success">Completed: {counts.completed}</Badge>
        </div>
        {data?.canManage && (
          <Button size="sm" onClick={() => void openCreateModal()}>
            <Plus aria-hidden="true" className="mr-1.5 size-4" />
            New Follow-up
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="sales-filters grid gap-3 pt-5 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="fu-search" className="text-xs">Search</Label>
            <Input
              id="fu-search"
              placeholder="Title, school, or contact..."
              value={q}
              onChange={(e) => { setPage(0); setQ(e.target.value); }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fu-priority" className="text-xs">Priority</Label>
            <NativeSelect id="fu-priority" value={priority} onChange={(e) => { setPage(0); setPriority(e.target.value); }}>
              <option value="">All priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </NativeSelect>
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              size="sm"
              disabled={!q && !priority}
              onClick={() => {
                setPage(0); setQ("");
                setPriority("");
              }}
            >
              <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs value={viewMode} onValueChange={(v) => { setPage(0); setViewMode(v as "queue" | "calendar"); }}>
        <TabsList>
          <TabsTrigger value="queue">
            <ListChecks aria-hidden="true" className="mr-1.5 size-4" />
            Daily Queue
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <CalendarDays aria-hidden="true" className="mr-1.5 size-4" />
            Follow-up Calendar
          </TabsTrigger>
        </TabsList>

        <TabsContent value="queue" className="mt-4">
          <Tabs value={bucket} onValueChange={(v) => { setPage(0); setBucket(v as typeof bucket); }}>
            <TabsList className="h-auto max-w-full flex-wrap">
              <TabsTrigger value="overdue">Overdue ({counts.overdue})</TabsTrigger>
              <TabsTrigger value="today">Today ({counts.today})</TabsTrigger>
              <TabsTrigger value="upcoming">Upcoming ({counts.upcoming})</TabsTrigger>
              <TabsTrigger value="completed">Completed ({counts.completed})</TabsTrigger>
              <TabsTrigger value="cancelled">Cancelled ({counts.cancelled})</TabsTrigger>
            </TabsList>
            <TabsContent value="cancelled" className="mt-4">{renderTaskList(groups.cancelled, "No cancelled follow-ups")}</TabsContent>
            <TabsContent value="overdue" className="mt-4">
              {renderTaskList(groups.overdue, "No overdue follow-ups")}
            </TabsContent>
            <TabsContent value="today" className="mt-4">
              {renderTaskList(groups.today, "No follow-ups due today")}
            </TabsContent>
            <TabsContent value="upcoming" className="mt-4">
              {renderTaskList(groups.upcoming, "No upcoming follow-ups")}
            </TabsContent>
            <TabsContent value="completed" className="mt-4">
              {renderTaskList(groups.completed, "No completed follow-ups yet")}
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="calendar" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">
                Tasks for {formatSalesDate(selectedDay)}
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" aria-label="Previous day" onClick={() => shiftDay(-1)}>
                  <ChevronLeft aria-hidden="true" className="size-4" />
                </Button>
                <Input
                  type="date"
                  aria-label="Select follow-up date"
                  className="w-auto"
                  value={selectedDay}
                  onChange={(e) => { if (e.target.value) { setPage(0); setSelectedDay(e.target.value); } }}
                />
                <Button size="sm" variant="outline" onClick={() => { setPage(0); setSelectedDay(salesDay()); }}>
                  Today
                </Button>
                <Button size="sm" variant="outline" aria-label="Next day" onClick={() => shiftDay(1)}>
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </CardHeader>
          </Card>
          {renderTaskList(dayTasks, `No follow-ups scheduled on ${formatSalesDate(selectedDay)}`)}
        </TabsContent>
      </Tabs>

      {data && data.total > data.pageSize && <div className="flex items-center justify-between gap-2 text-sm">
        <Button variant="outline" disabled={loading || !page} onClick={() => setPage(page - 1)}>Previous</Button>
        <span>{data.page + 1} / {Math.ceil(data.total / data.pageSize)} · {data.total} tasks</span>
        <Button variant="outline" disabled={loading || (page + 1) * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Follow-up</DialogTitle>
            <DialogDescription>
              Assign a follow-up call, email, or meeting on one of your assigned leads.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="cf-lead">Lead *</Label>
              <SalesLeadPicker value={createForm.leadId} change={leadId=>setCreateForm(current=>({...current,leadId}))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cf-title">Title *</Label>
              <Input id="cf-title" required value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="cf-type">Type</Label>
                <NativeSelect id="cf-type" value={createForm.followUpType} onChange={(e) => setCreateForm({ ...createForm, followUpType: e.target.value })}>
                  <option value="CALL">Call</option>
                  <option value="EMAIL">Email</option>
                  <option value="MEETING">Meeting</option>
                  <option value="DEMO_FOLLOW_UP">Demo Follow-up</option>
                  <option value="PROPOSAL_REVIEW">Proposal Review</option>
                  <option value="ONBOARDING_CHECK">Onboarding Check</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="cf-prio">Priority</Label>
                <NativeSelect id="cf-prio" value={createForm.priority} onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label htmlFor="cf-due">Due date *</Label>
                <Input id="cf-due" type="datetime-local" required value={createForm.dueAt} onChange={(e) => setCreateForm({ ...createForm, dueAt: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="cf-notes">Notes</Label>
              <Textarea id="cf-notes" rows={2} value={createForm.notes} onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" loading={creating} loadingLabel="Saving...">Schedule</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(actionTask)} onOpenChange={(o) => !o && setActionTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionTask?.mode === "complete" ? "Complete Follow-up" : "Reschedule Follow-up"}
            </DialogTitle>
            <DialogDescription>{actionTask?.task.title}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleTaskMutation} className="space-y-3">
            {actionTask?.mode === "complete" ? (
              <div className="space-y-1">
                <Label htmlFor="fu-outcome">Outcome summary</Label>
                <Textarea
                  id="fu-outcome"
                  rows={3}
                  placeholder="Summarize the call/meeting result..."
                  value={outcomeNotes}
                  onChange={(e) => setOutcomeNotes(e.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-1">
                <Label htmlFor="fu-resched">New due date &amp; time *</Label>
                <Input
                  id="fu-resched"
                  type="datetime-local"
                  required
                  value={rescheduleDueAt}
                  onChange={(e) => setRescheduleDueAt(e.target.value)}
                />
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setActionTask(null)}>Cancel</Button>
              <Button type="submit" loading={savingAction} loadingLabel="Updating...">
                {actionTask?.mode === "complete" ? "Mark Completed" : "Save New Date"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
