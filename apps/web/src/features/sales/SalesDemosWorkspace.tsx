"use client";

import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  type DataTableProps,
} from "@arclivo/ui";
import type { OnChangeFn, PaginationState } from "@tanstack/react-table";
import { CalendarDays, List, Plus, RotateCcw } from "lucide-react";
import {
  formatEnumLabel,
  formatSalesDate,
  formatSalesDateTime,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface DemoItem {
  id: string;
  referenceCode: string;
  leadId: string;
  demoType: string;
  status: string;
  requestedDate: string | null;
  preferredTimeSlot: string | null;
  timezone: string;
  confirmedAt: string | null;
  notes: string | null;
  lead: {
    id: string;
    referenceCode: string;
    schoolName: string;
    contactName: string | null;
    email: string | null;
    phone: string;
    city: string;
    stateProvince: string | null;
  };
  prospect: { id: string; referenceCode: string; stage: string } | null;
}

interface DemosResponse {
  items: DemoItem[];
  total: number;
  page: number;
  pageSize: number;
  canBookDemos: boolean;
}

interface LeadOption {
  id: string;
  schoolName: string;
  contactName: string | null;
  referenceCode: string;
}

export function SalesDemosWorkspace({ initialCreate = false }: { initialCreate?: boolean } = {}) {
  const [data, setData] = useState<DemosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [demoType, setDemoType] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const [bookOpen, setBookOpen] = useState(initialCreate);
  const [booking, setBooking] = useState(false);
  const [leadOptions, setLeadOptions] = useState<LeadOption[]>([]);
  const [bookForm, setBookForm] = useState({
    leadId: "",
    demoType: "PLATFORM_WALKTHROUGH",
    requestedDate: "",
    preferredTimeSlot: "11:00 AM - 11:45 AM",
    timezone: "Asia/Kolkata",
    notes: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.set("page", String(viewMode === "calendar" ? 0 : page));
    params.set("pageSize", String(viewMode === "calendar" ? 50 : pageSize));
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", status);
    if (demoType) params.set("demoType", demoType);

    try {
      const res = await salesApiFetch<DemosResponse>(
        `/api/v1/platform/sales/demos?${params.toString()}`,
      );
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [demoType, page, pageSize, q, status, viewMode]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  useEffect(() => {
    if (!bookOpen) return;
    let active = true;
    async function loadLeads() {
      try {
        const res = await salesApiFetch<{ items: LeadOption[] }>(
          "/api/v1/platform/sales/leads?pageSize=50",
        );
        if (!active) return;
        setLeadOptions(res.items);
        const firstLead = res.items[0];
        if (firstLead) setBookForm((current) => current.leadId ? current : { ...current, leadId: firstLead.id });
      } catch (error) {
        if (active) setError(error);
      }
    }
    void loadLeads();
    return () => { active = false; };
  }, [bookOpen]);

  async function handleBookDemo(e: FormEvent) {
    e.preventDefault();
    setBooking(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/demos", {
        method: "POST",
        body: JSON.stringify({
          leadId: bookForm.leadId,
          demoType: bookForm.demoType,
          requestedDate: bookForm.requestedDate
            ? new Date(bookForm.requestedDate).toISOString()
            : undefined,
          preferredTimeSlot: bookForm.preferredTimeSlot || undefined,
          timezone: bookForm.timezone,
          notes: bookForm.notes || undefined,
        }),
      });
      setBookOpen(false);
      setFeedback("Demo request recorded cleanly.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBooking(false);
    }
  }

  const onPaginationChange = useCallback<OnChangeFn<PaginationState>>(
    (updater) => {
      const next = typeof updater === "function" ? updater({ pageIndex: page, pageSize }) : updater;
      setPage(next.pageIndex);
      setPageSize(next.pageSize);
    },
    [page, pageSize],
  );

  const columns = useMemo<DataTableProps<DemoItem>["columns"]>(
    () => [
      {
        accessorKey: "referenceCode",
        header: "School & Request",
        enableSorting: false,
        cell: ({ row }) => (
          <div>
            <Link
              href={`/admin/sales/demos/${row.original.id}`}
              className="font-medium text-primary hover:underline"
            >
              {row.original.lead.schoolName}
            </Link>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.referenceCode} · {row.original.lead.city}
            </p>
          </div>
        ),
      },
      {
        id: "contact",
        header: "Contact person",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="text-sm font-medium">{row.original.lead.contactName || "Contact not added"}</p>
            <p className="text-muted-foreground">{row.original.lead.phone}</p>
          </div>
        ),
      },
      {
        accessorKey: "demoType",
        header: "Demo type",
        enableSorting: false,
        cell: ({ row }) => <Badge variant="outline">{formatEnumLabel(row.original.demoType)}</Badge>,
      },
      {
        id: "requested",
        header: "Requested slot (unconfirmed)",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-xs">
            <p>{formatSalesDate(row.original.requestedDate)}</p>
            <p className="text-muted-foreground">
              {row.original.preferredTimeSlot ?? "Flexible"} · {row.original.timezone}
            </p>
          </div>
        ),
      },
      {
        id: "confirmed",
        header: "Confirmed appointment",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.confirmedAt ? (
            <span className="text-xs font-medium text-foreground">
              {formatSalesDateTime(row.original.confirmedAt)}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Awaiting confirmation</span>
          ),
      },
      {
        accessorKey: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => <SalesStatusBadge status={row.original.status} />,
      },
    ],
    [],
  );

  const items = data?.items ?? [];
  const hasFilters = Boolean(q || status || demoType);

  const calendarGrouped = useMemo(() => {
    const groups = new Map<string, DemoItem[]>();
    for (const demo of items) {
      const dt = demo.confirmedAt ?? demo.requestedDate;
      const key = dt ? dt.slice(0, 10) : "Unscheduled";
      const list = groups.get(key) ?? [];
      list.push(demo);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [items]);

  return (
    <div className="space-y-5">
      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Requested slots remain unconfirmed until explicitly confirmed with the institution. No external invitations are transmitted in local mode.
        </p>
        {data?.canBookDemos && (
          <Button size="sm" onClick={() => setBookOpen(true)}>
            <Plus aria-hidden="true" className="mr-1.5 size-4" />
            Book Demo
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="demo-search" className="text-xs">Search</Label>
            <Input
              id="demo-search"
              placeholder="School, contact, or ARC-DEM code..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="demo-status" className="text-xs">Status</Label>
            <NativeSelect
              id="demo-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All statuses</option>
              <option value="REQUESTED">Requested</option>
              <option value="PENDING_CONFIRMATION">Pending confirmation</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="RESCHEDULED">Rescheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="demo-type" className="text-xs">Demo type</Label>
            <NativeSelect
              id="demo-type"
              value={demoType}
              onChange={(e) => {
                setDemoType(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All demo types</option>
              <option value="PLATFORM_WALKTHROUGH">Platform Walkthrough</option>
              <option value="ERP_DEEP_DIVE">ERP Deep Dive</option>
              <option value="WEBSITE_BUILDER">Website Builder</option>
              <option value="MOBILE_APPS">Mobile Apps</option>
              <option value="MULTI_BRANCH">Multi-Branch</option>
            </NativeSelect>
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              size="sm"
              disabled={!hasFilters}
              onClick={() => {
                setQ("");
                setStatus("");
                setDemoType("");
                setPage(0);
              }}
            >
              <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
              Reset filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "list" | "calendar")}>
        <TabsList>
          <TabsTrigger value="list">
            <List aria-hidden="true" className="mr-1.5 size-4" />
            List view
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <CalendarDays aria-hidden="true" className="mr-1.5 size-4" />
            Calendar agenda
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-4">
          <DataTable
            key={`${page}-${pageSize}`}
            columns={columns}
            data={items}
            loading={loading}
            showSearch={false}
            manualPagination
            manualFiltering
            pageCount={Math.max(1, Math.ceil((data?.total ?? 0) / pageSize))}
            rowCount={data?.total ?? 0}
            initialPageIndex={page}
            initialPageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPaginationChange={onPaginationChange}
            emptyTitle={hasFilters ? "No matching demo requests" : "No demo requests"}
            emptyDescription="Demo requests from your assigned leads or manual bookings appear here."
            renderRowActions={(row) => (
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/sales/demos/${row.id}`}>Manage</Link>
              </Button>
            )}
          />
        </TabsContent>

        <TabsContent value="calendar" className="mt-4 space-y-4">
          {calendarGrouped.length === 0 ? (
            <Card>
              <CardContent className="py-8">
                <EmptyState title="No scheduled or requested demos" description="No demo appointments match the current filter." />
              </CardContent>
            </Card>
          ) : (
            calendarGrouped.map(([dateKey, group]) => (
              <Card key={dateKey}>
                <CardHeader className="border-b border-border py-3">
                  <CardTitle className="text-sm font-semibold">
                    {dateKey === "Unscheduled" ? "Unscheduled Requests" : formatSalesDate(dateKey)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-border pt-3">
                  {group.map((demo) => (
                    <div key={demo.id} className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <Link href={`/admin/sales/demos/${demo.id}`} className="font-medium text-primary hover:underline">
                          {demo.lead.schoolName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {demo.confirmedAt
                            ? `Confirmed: ${formatSalesDateTime(demo.confirmedAt)}`
                            : `Requested slot: ${demo.preferredTimeSlot ?? "Flexible"} (Pending confirmation)`}{" "}
                          · {formatEnumLabel(demo.demoType)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <SalesStatusBadge status={demo.status} />
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/admin/sales/demos/${demo.id}`}>Open</Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={bookOpen} onOpenChange={setBookOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Demo Request</DialogTitle>
            <DialogDescription>
              Create a demo request for an assigned lead. Requested dates remain unconfirmed until explicitly confirmed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBookDemo} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="demo-lead">Assigned school lead *</Label>
              <NativeSelect
                id="demo-lead"
                required
                value={bookForm.leadId}
                onChange={(e) => setBookForm({ ...bookForm, leadId: e.target.value })}
              >
                <option value="">Select lead...</option>
                {leadOptions.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.schoolName} ({l.contactName || "Contact not added"})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label htmlFor="demo-type-input">Demo type</Label>
              <NativeSelect
                id="demo-type-input"
                value={bookForm.demoType}
                onChange={(e) => setBookForm({ ...bookForm, demoType: e.target.value })}
              >
                <option value="PLATFORM_WALKTHROUGH">Platform Walkthrough</option>
                <option value="ERP_DEEP_DIVE">ERP Deep Dive</option>
                <option value="WEBSITE_BUILDER">Website Builder</option>
                <option value="MOBILE_APPS">Mobile Apps</option>
                <option value="MULTI_BRANCH">Multi-Branch</option>
              </NativeSelect>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="demo-req-date">Requested date</Label>
                <Input
                  id="demo-req-date"
                  type="datetime-local"
                  value={bookForm.requestedDate}
                  onChange={(e) => setBookForm({ ...bookForm, requestedDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="demo-slot">Preferred time slot</Label>
                <Input
                  id="demo-slot"
                  value={bookForm.preferredTimeSlot}
                  onChange={(e) => setBookForm({ ...bookForm, preferredTimeSlot: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="demo-tz">Timezone</Label>
              <Input
                id="demo-tz"
                value={bookForm.timezone}
                onChange={(e) => setBookForm({ ...bookForm, timezone: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="demo-notes">Notes</Label>
              <Textarea
                id="demo-notes"
                rows={3}
                value={bookForm.notes}
                onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBookOpen(false)}>Cancel</Button>
              <Button type="submit" loading={booking} loadingLabel="Saving...">Book Demo</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
