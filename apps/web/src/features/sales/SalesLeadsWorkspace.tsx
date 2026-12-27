"use client";

import { SalesContact } from "./SalesContact";
import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
  Textarea,
  type DataTableProps,
} from "@arclivo/ui";
import type { OnChangeFn, PaginationState } from "@tanstack/react-table";
import { ArrowUpRight, CalendarClock, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  formatSalesDate,
  PRODUCT_INTEREST_OPTIONS,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface LeadRow {
  id: string;
  referenceCode: string;
  inquiryType: string;
  status: string;
  contactName: string | null;
  email: string | null;
  phone: string;
  contactRole: string | null;
  schoolName: string;
  city: string;
  stateProvince: string | null;
  estimatedStudentCount: number | null;
  estimatedBranches: number;
  leadSource: string;
  followUpAt: string | null;
  createdAt: string;
  prospect: { id: string; referenceCode: string; stage: string } | null;
  activities: Array<{ createdAt: string; summary: string }>;
  tasks: Array<{ id: string; title: string; dueAt: string; priority: string }>;
}

interface LeadsApiResponse {
  items: LeadRow[];
  total: number;
  page: number;
  pageSize: number;
  canAssignAll: boolean;
  canManage: boolean;
  canConvertProspect: boolean;
  facets: { sources: string[]; states: string[] };
}

const LEAD_STATUSES = [
  "NEW",
  "ASSIGNED",
  "CONTACTED",
  "QUALIFIED",
  "DEMO_REQUESTED",
  "DEMO_SCHEDULED",
  "DEMO_COMPLETED",
  "PROPOSAL_SENT",
  "NEGOTIATION",
  "WON",
  "LOST",
  "ON_HOLD",
] as const;

export function SalesLeadsWorkspace({ initialCreate = false, partnerMode = false, initialAssignee = "", initialSearch = "" }: { initialSearch?: string; initialAssignee?: string; initialCreate?: boolean; partnerMode?: boolean } = {}) {
  const [data, setData] = useState<LeadsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [assignee, setAssignee] = useState(initialAssignee);
  const [q, setQ] = useState(initialSearch);
  const [status, setStatus] = useState("");
  const [stateProvince, setStateProvince] = useState("");
  const [city, setCity] = useState("");
  const [leadSource, setLeadSource] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const [createOpen, setCreateOpen] = useState(initialCreate);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const [newLead, setNewLead] = useState({
    schoolName: "",
    contactName: "",
    email: "",
    phone: "",
    contactRole: "Principal",
    city: "",
    stateProvince: "",
    schoolType: "PRIVATE",
    estimatedStudentCount: "",
    estimatedBranches: "1",
    leadSource: "outbound-sales",
    preferredContactMethod: "EMAIL",
    productInterests: ["school-erp"] as string[],
    notes: "",
  });

  const request = useRef(0);
  const load = useCallback(
    async (overrides?: Partial<{ page: number; pageSize: number }>) => {
      setLoading(true);
      setError(null);
      const current = ++request.current;
      const targetPage = overrides?.page ?? page;
      const targetSize = overrides?.pageSize ?? pageSize;
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("pageSize", String(targetSize));
      params.set("sortBy", sortBy);
      params.set("sortDir", sortDir);
      if (q.trim()) params.set("q", q.trim());
      if (assignee) params.set("assignedToUserId", assignee);
      if (status) params.set("status", status);
      if (stateProvince) params.set("stateProvince", stateProvince);
      if (city.trim()) params.set("city", city.trim());
      if (leadSource) params.set("leadSource", leadSource);
      if (followUp) params.set("followUp", followUp);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      try {
        const res = await salesApiFetch<LeadsApiResponse>(
          `/api/v1/platform/sales/leads?${params.toString()}`,
        );
        if (current === request.current) setData(res);
      } catch (err) {
        if (current === request.current) { setError(err); setData(null); }
      } finally {
        if (current === request.current) setLoading(false);
      }
    },
    [assignee, city, dateFrom, dateTo, followUp, leadSource, page, pageSize, q, sortBy, sortDir, stateProvince, status],
  );

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  useEffect(() => {
    const refresh = () => void load();
    window.addEventListener("arclivo:leads-changed",refresh);
    return () => window.removeEventListener("arclivo:leads-changed",refresh);
  },[load]);

  function resetFilters() {
    setQ("");
    setStatus("");
    setAssignee("");
    setStateProvince("");
    setCity("");
    setLeadSource("");
    setFollowUp("");
    setDateFrom("");
    setDateTo("");
    setSortBy("createdAt");
    setSortDir("desc");
    setPage(0);
  }

  async function handleCreateLead(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setCreateError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/leads", {
        method: "POST",
        body: JSON.stringify({
          schoolName: newLead.schoolName,
          contactName: newLead.contactName,
          email: newLead.email,
          phone: newLead.phone,
          contactRole: newLead.contactRole,
          city: newLead.city,
          stateProvince: newLead.stateProvince,
          schoolType: newLead.schoolType || undefined,
          estimatedStudentCount: newLead.estimatedStudentCount
            ? Number(newLead.estimatedStudentCount)
            : undefined,
          estimatedBranches: Number(newLead.estimatedBranches || "1"),
          leadSource: partnerMode ? "self-generated" : newLead.leadSource,
          preferredContactMethod: partnerMode ? "PHONE" : newLead.preferredContactMethod,
          productInterests: newLead.productInterests.length ? newLead.productInterests : ["school-erp"],
          notes: newLead.notes || undefined,
        }),
      });
      setCreateOpen(false);
      setNewLead({
        schoolName: "",
        contactName: "",
        email: "",
        phone: "",
        contactRole: "Principal",
        city: "",
        stateProvince: "",
        schoolType: "PRIVATE",
        estimatedStudentCount: "",
        estimatedBranches: "1",
        leadSource: "outbound-sales",
        preferredContactMethod: "EMAIL",
        productInterests: ["school-erp"],
        notes: "",
      });
      setFeedback("New assigned lead created.");
      setPage(0);
      await load({ page: 0 });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create lead.");
    } finally {
      setCreating(false);
    }
  }

  const handleConvert = useCallback(
    async (leadId: string) => {
      setConvertingId(leadId);
      setFeedback(null);
      setError(null);
      try {
        await salesApiFetch(`/api/v1/platform/sales/leads/${leadId}/convert`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        setFeedback("Lead converted to qualified prospect cleanly.");
        await load();
      } catch (err) {
        setError(err);
      } finally {
        setConvertingId(null);
      }
    },
    [load],
  );

  const onPaginationChange = useCallback<OnChangeFn<PaginationState>>(
    (updater) => {
      const next = typeof updater === "function" ? updater({ pageIndex: page, pageSize }) : updater;
      setPage(next.pageIndex);
      setPageSize(next.pageSize);
    },
    [page, pageSize],
  );

  const columns = useMemo<DataTableProps<LeadRow>["columns"]>(
    () => [
      {
        accessorKey: "schoolName",
        header: "School",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-44">
            <Link
              href={`/admin/sales/leads/${row.original.id}`}
              className="font-medium text-primary hover:underline"
            >
              {row.original.schoolName}
            </Link>
            <p className="font-mono text-xs text-muted-foreground">{row.original.referenceCode}</p>
          </div>
        ),
      },
      {
        accessorKey: "contactName",
        header: "Contact",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-40 text-xs">
            <p className="font-medium text-foreground text-sm">{row.original.contactName || "Contact not added"}</p>
            {row.original.email && <p className="text-muted-foreground">{row.original.email}</p>}
            <p className="text-muted-foreground">{row.original.phone}</p>
          </div>
        ),
      },
      {
        id: "location",
        header: "Location",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs">
            {[row.original.city, row.original.stateProvince].filter(Boolean).join(", ")}
          </span>
        ),
      },
      {
        id: "scale",
        header: "School size",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs tabular-nums">
            {row.original.estimatedStudentCount ? `${row.original.estimatedStudentCount} students` : "Not stated"}
            {" · "}
            {row.original.estimatedBranches} branch(es)
          </span>
        ),
      },
      {
        accessorKey: "leadSource",
        header: "Source",
        enableSorting: false,
        cell: ({ row }) => <Badge variant="outline">{row.original.leadSource}</Badge>,
      },
      {
        accessorKey: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => <SalesStatusBadge status={row.original.status} />,
      },
      {
        id: "lastActivity",
        header: "Last activity",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.activities[0]
              ? formatSalesDate(row.original.activities[0].createdAt)
              : formatSalesDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "nextFollowUp",
        header: "Next follow-up",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.tasks[0]
              ? formatSalesDate(row.original.tasks[0].dueAt)
              : row.original.followUpAt
                ? formatSalesDate(row.original.followUpAt)
                : "None"}
          </span>
        ),
      },
      {
        accessorKey: "createdAt",
        header: "Created",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">{formatSalesDate(row.original.createdAt)}</span>
        ),
      },
    ],
    [],
  );

  const [showFilters, setShowFilters] = useState(false);
  const advancedCount = [stateProvince, city, leadSource, followUp, dateFrom, dateTo, sortBy !== "createdAt" || sortDir !== "desc"].filter(Boolean).length;
  const hasFilters = Boolean(
    assignee || q || status || stateProvince || city || leadSource || followUp || dateFrom || dateTo,
  );

  return (
    <div className="sales-list sales-leads space-y-5">
      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {partnerMode && data ? <><strong className="sp-count">{data.total}</strong> {hasFilters ? "Matching leads" : "Assigned leads"}</> : data?.canAssignAll
            ? (assignee === "unassigned" ? "Leads waiting for an owner" : assignee ? "Leads assigned to the selected partner" : "All platform leads") + " · " + data.total + " results"
            : "Showing only school leads assigned directly to your account."}
        </p>
        {data?.canManage && (partnerMode ? <Button asChild size="sm"><Link href="/partner/leads/new"><Plus size={16} />Add lead</Link></Button> :
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" className="mr-1.5 size-4" />
            Create Lead
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="sales-filters grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          <div className="space-y-1">
            <Label htmlFor="leads-search" className="text-xs">Search</Label>
            <Input
              id="leads-search"
              placeholder="School, contact, email, or code..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
            />
          </div>
          {!partnerMode && data?.canAssignAll && <div className="space-y-1">
            <Label htmlFor="leads-owner" className="text-xs">Assignment</Label>
            <NativeSelect id="leads-owner" value={assignee} onChange={(event) => { setAssignee(event.target.value); setPage(0); }}>
              <option value="">All leads</option>
              <option value="unassigned">Unassigned</option>
              {initialAssignee && initialAssignee !== "unassigned" && <option value={initialAssignee}>Selected partner</option>}
            </NativeSelect>
          </div>}
          <div className="space-y-1">
            <Label htmlFor="leads-status" className="text-xs">Status</Label>
            <NativeSelect
              id="leads-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All statuses</option>
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replaceAll("_", " ")}
                </option>
              ))}
            </NativeSelect>
          </div>
          {partnerMode && <Button variant="outline" size="sm" aria-expanded={showFilters} aria-controls="partner-lead-filters" onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontal size={15} aria-hidden />{showFilters ? "Fewer filters" : "More filters"}{advancedCount > 0 && <span className="sp-count">{advancedCount}</span>}
          </Button>}
          <div id={partnerMode ? "partner-lead-filters" : undefined} className={partnerMode ? "sp-advanced" : "contents"} hidden={partnerMode && !showFilters}>
          <div className="space-y-1">
            <Label htmlFor="leads-state" className="text-xs">State / Province</Label>
            <NativeSelect
              id="leads-state"
              value={stateProvince}
              onChange={(e) => {
                setStateProvince(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All states</option>
              {(data?.facets.states ?? []).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="leads-city" className="text-xs">City</Label>
            <Input
              id="leads-city"
              placeholder="Filter by city..."
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="leads-source" className="text-xs">Lead Source</Label>
            <NativeSelect
              id="leads-source"
              value={leadSource}
              onChange={(e) => {
                setLeadSource(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All sources</option>
              {(data?.facets.sources ?? []).map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="leads-followup" className="text-xs">Follow-up status</Label>
            <NativeSelect
              id="leads-followup"
              value={followUp}
              onChange={(e) => {
                setFollowUp(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Any follow-up</option>
              <option value="overdue">Overdue</option>
              <option value="today">Due today</option>
              <option value="upcoming">Upcoming</option>
              <option value="none">No pending follow-up</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="leads-date-from" className="text-xs">Created from</Label>
            <Input
              id="leads-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="leads-date-to" className="text-xs">Created to</Label>
            <Input
              id="leads-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="leads-sort" className="text-xs">Sort by</Label>
            <NativeSelect
              id="leads-sort"
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [field, dir] = e.target.value.split(":");
                setSortBy(field ?? "createdAt");
                setSortDir(dir ?? "desc");
              }}
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="updatedAt:desc">Recently updated</option>
              <option value="followUpAt:asc">Earliest follow-up</option>
              <option value="schoolName:asc">School name (A-Z)</option>
            </NativeSelect>
          </div>
          </div>
          <div className="flex items-end">
            <Button variant="outline" size="sm" onClick={resetFilters} disabled={!hasFilters && sortBy === "createdAt" && sortDir === "desc"}>
              <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
              Reset filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {partnerMode && <section className="grid gap-3 lg:hidden" aria-label="School leads">
        {loading ? <p role="status">Loading leads…</p> : !data?.items.length ? <p className="partner-panel">No leads found.</p> :
          data.items.map(row => <article key={row.id} className="partner-panel sp-lead space-y-3">
            <Link href={"/partner/leads/" + row.id} className="sp-school-link">{row.schoolName} <ArrowUpRight size={17} aria-hidden /></Link>
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="partner-caption">{row.city} · {row.contactName || row.phone}</span><SalesStatusBadge status={row.status} /></div>
            {row.followUpAt && <p className="sp-identity partner-caption"><CalendarClock aria-hidden size={15}/>Next follow-up · {formatSalesDate(row.followUpAt)}</p>}
            <SalesContact phone={row.phone} />
          </article>)}
        {data && data.total > pageSize && <div className="flex items-center justify-between gap-2">
          <Button variant="outline" disabled={!page} onClick={() => setPage(page-1)}>Previous</Button>
          <span>{page+1} / {Math.ceil(data.total/pageSize)}</span>
          <Button variant="outline" disabled={(page+1)*pageSize >= data.total} onClick={() => setPage(page+1)}>Next</Button>
        </div>}
      </section>}
      <div className={partnerMode ? "hidden lg:block" : undefined}>
      <DataTable
        key={`${page}-${pageSize}`}
        columns={columns}
        data={data?.items ?? []}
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
        emptyTitle={hasFilters ? "No matching leads" : "No leads yet"}
        emptyDescription={
          hasFilters
            ? "Adjust or reset your filters to view other school leads."
            : "Assigned school inquiries or manually created leads will appear here."
        }
        renderRowActions={(row) => (
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/sales/leads/${row.id}`}>Open</Link>
            </Button>
            {data?.canConvertProspect && !row.prospect && row.status !== "LOST" && (
              <Button
                size="sm"
                variant="secondary"
                loading={convertingId === row.id}
                loadingLabel="Converting..."
                onClick={() => void handleConvert(row.id)}
              >
                Convert
              </Button>
            )}
            {row.prospect && (
              <Button asChild size="sm" variant="ghost">
                <Link href={`/admin/sales/prospects/${row.prospect.id}`}>Prospect</Link>
              </Button>
            )}
          </div>
        )}
      />

      </div>
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
        <DialogTitle>{partnerMode ? "Add a school" : "Create School Lead"}</DialogTitle>
            <DialogDescription>
          {partnerMode
            ? "School name, contact phone and city are enough to get started. Add more contact details when you have them."
            : "Create a new qualified school inquiry assigned directly to your workspace. Matching active contacts or schools are detected before creation."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateLead} className="space-y-4">
            {createError && <InlineAlert variant="warning">{createError}</InlineAlert>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="nl-school">School name *</Label>
                <Input
                  id="nl-school"
                  required
                  value={newLead.schoolName}
                  onChange={(e) => setNewLead({ ...newLead, schoolName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nl-contact">Contact person{partnerMode ? " (optional)" : " *"}</Label>
                <Input
                  id="nl-contact"
                  required={!partnerMode}
                  value={newLead.contactName}
                  onChange={(e) => setNewLead({ ...newLead, contactName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nl-role">Role / designation{partnerMode ? " (optional)" : " *"}</Label>
                <Input
                  id="nl-role"
                  required={!partnerMode}
                  value={newLead.contactRole}
                  onChange={(e) => setNewLead({ ...newLead, contactRole: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nl-email">Work email{partnerMode ? " (optional)" : " *"}</Label>
                <Input
                  id="nl-email"
                  type="email"
                  required={!partnerMode}
                  value={newLead.email}
                  onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nl-phone">Phone number *</Label>
                <Input
                  id="nl-phone"
                  required
                  value={newLead.phone}
                  onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nl-city">City *</Label>
                <Input
                  id="nl-city"
                  required
                  value={newLead.city}
                  onChange={(e) => setNewLead({ ...newLead, city: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nl-state">State / province{partnerMode ? " (optional)" : " *"}</Label>
                <Input
                  id="nl-state"
                  required={!partnerMode}
                  value={newLead.stateProvince}
                  onChange={(e) => setNewLead({ ...newLead, stateProvince: e.target.value })}
                />
              </div>
              {!partnerMode && <div className="space-y-1">
                <Label htmlFor="nl-students">Estimated students</Label>
                <Input
                  id="nl-students"
                  type="number"
                  min={10}
                  max={100000}
                  value={newLead.estimatedStudentCount}
                  onChange={(e) => setNewLead({ ...newLead, estimatedStudentCount: e.target.value })}
                />
              </div>}
              {!partnerMode && <div className="space-y-1">
                <Label htmlFor="nl-branches">Branches</Label>
                <Input
                  id="nl-branches"
                  type="number"
                  min={1}
                  max={500}
                  value={newLead.estimatedBranches}
                  onChange={(e) => setNewLead({ ...newLead, estimatedBranches: e.target.value })}
                />
              </div>}
              {!partnerMode && <div className="space-y-1">
                <Label htmlFor="nl-source">Lead source</Label>
                <Input
                  id="nl-source"
                  value={newLead.leadSource}
                  onChange={(e) => setNewLead({ ...newLead, leadSource: e.target.value })}
                />
              </div>}
              {!partnerMode && <div className="space-y-1">
                <Label htmlFor="nl-method">Preferred contact</Label>
                <NativeSelect
                  id="nl-method"
                  value={newLead.preferredContactMethod}
                  onChange={(e) => setNewLead({ ...newLead, preferredContactMethod: e.target.value })}
                >
                  <option value="EMAIL">Email</option>
                  <option value="PHONE">Phone</option>
                  <option value="WHATSAPP_INQUIRY">WhatsApp Inquiry</option>
                </NativeSelect>
              </div>}
              {!partnerMode && <div className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-medium">Product interests</span>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_INTEREST_OPTIONS.map((opt) => {
                    const checked = newLead.productInterests.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className="flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setNewLead((cur) => ({
                              ...cur,
                              productInterests: e.target.checked
                                ? [...cur.productInterests, opt.value]
                                : cur.productInterests.filter((v) => v !== opt.value),
                            }));
                          }}
                        />
                        {opt.label}
                      </label>
                    );
                  })}
                </div>
              </div>}
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="nl-notes">Notes</Label>
                <Textarea
                  id="nl-notes"
                  rows={3}
                  value={newLead.notes}
                  onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={creating} loadingLabel={partnerMode ? "Adding school..." : "Saving lead..."}>
                {partnerMode ? "Add School" : "Create Lead"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
