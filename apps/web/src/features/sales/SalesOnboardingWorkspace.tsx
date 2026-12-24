"use client";

import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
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
import { Plus, RotateCcw, ShieldAlert } from "lucide-react";
import {
  formatEnumLabel,
  formatSalesDate,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface OnboardingItem {
  id: string;
  referenceCode: string;
  leadId: string;
  stage: string;
  responsibleDepartment: string;
  schoolName: string;
  checklistJson: Record<string, boolean>;
  pendingRequirements: string | null;
  updatedAt: string;
  lead: {
    id: string;
    referenceCode: string;
    contactName: string | null;
    email: string | null;
    city: string;
    stateProvince: string | null;
  };
  prospect: { id: string; referenceCode: string; stage: string } | null;
  school: { id: string; schoolCode: string; status: string } | null;
}

interface OnboardingListResponse {
  items: OnboardingItem[];
  canProvisionSchools: boolean;
}

interface LeadCandidate {
  id: string;
  schoolName: string;
  status: string;
  onboarding: { id: string } | null;
}

export function SalesOnboardingWorkspace() {
  const [data, setData] = useState<OnboardingListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [stage, setStage] = useState("");

  const [startOpen, setStartOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [candidates, setCandidates] = useState<LeadCandidate[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [pendingRequirements, setPendingRequirements] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (stage) params.set("stage", stage);
    try {
      const res = await salesApiFetch<OnboardingListResponse>(
        `/api/v1/platform/sales/onboarding?${params.toString()}`,
      );
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [q, stage]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  async function openStartModal() {
    setStartOpen(true);
    try {
      const res = await salesApiFetch<{ items: Array<{ id: string; schoolName: string; status: string; onboarding?: { id: string } | null }> }>(
        "/api/v1/platform/sales/leads?pageSize=50",
      );
      const eligible = res.items.filter(
        (l) => ["PROPOSAL_SENT", "NEGOTIATION", "WON"].includes(l.status) && !l.onboarding,
      ) as LeadCandidate[];
      setCandidates(eligible);
      if (eligible[0]) setSelectedLeadId(eligible[0].id);
    } catch {
      // Handled when submitting
    }
  }

  async function handleStart(e: FormEvent) {
    e.preventDefault();
    setStarting(true);
    setError(null);
    setFeedback(null);
    try {
      await salesApiFetch("/api/v1/platform/sales/onboarding", {
        method: "POST",
        body: JSON.stringify({
          leadId: selectedLeadId,
          pendingRequirements: pendingRequirements || undefined,
          notes: notes || undefined,
        }),
      });
      setStartOpen(false);
      setPendingRequirements("");
      setNotes("");
      setFeedback("School onboarding handoff started.");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setStarting(false);
    }
  }

  const columns = useMemo<DataTableProps<OnboardingItem>["columns"]>(
    () => [
      {
        accessorKey: "schoolName",
        header: "School",
        enableSorting: false,
        cell: ({ row }) => (
          <div>
            <Link
              href={`/admin/sales/onboarding/${row.original.id}`}
              className="font-medium text-primary hover:underline"
            >
              {row.original.schoolName}
            </Link>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.referenceCode} · {[row.original.lead.city, row.original.lead.stateProvince].filter(Boolean).join(", ")}
            </p>
          </div>
        ),
      },
      {
        id: "prospect",
        header: "Linked prospect",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.prospect ? (
            <Link
              href={`/admin/sales/prospects/${row.original.prospect.id}`}
              className="font-mono text-xs text-primary hover:underline"
            >
              {row.original.prospect.referenceCode}
            </Link>
          ) : (
            <span className="text-xs text-muted-foreground">Direct lead</span>
          ),
      },
      {
        accessorKey: "stage",
        header: "Onboarding stage",
        enableSorting: false,
        cell: ({ row }) => <SalesStatusBadge status={row.original.stage} />,
      },
      {
        id: "checklist",
        header: "Sales checklist",
        enableSorting: false,
        cell: ({ row }) => {
          const vals = Object.values(row.original.checklistJson ?? {});
          const done = vals.filter(Boolean).length;
          const total = Math.max(vals.length, 7);
          return <span className="text-xs tabular-nums">{done} / {total} completed</span>;
        },
      },
      {
        accessorKey: "responsibleDepartment",
        header: "Responsible dept",
        enableSorting: false,
        cell: ({ row }) => (
          <Badge variant="outline">{formatEnumLabel(row.original.responsibleDepartment)}</Badge>
        ),
      },
      {
        id: "pending",
        header: "Pending requirements",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="line-clamp-2 max-w-52 text-xs text-muted-foreground">
            {row.original.pendingRequirements || "None noted"}
          </span>
        ),
      },
      {
        accessorKey: "updatedAt",
        header: "Last updated",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">{formatSalesDate(row.original.updatedAt)}</span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <InlineAlert variant="info">
        <div className="flex items-start gap-2.5 text-xs">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-semibold">Role separation boundary</p>
            <p className="mt-0.5">
              Sales Executives collect institutional requirements and submit onboarding handoffs for administrative review. Production tenant provisioning, billing activation, custom domains, website publication, and signed Android builds remain strictly restricted to Super Admin, Billing Manager, and Website Design roles.
            </p>
          </div>
        </div>
      </InlineAlert>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Showing authorized onboarding handoffs assigned to your account.
        </p>
        <Button size="sm" onClick={() => void openStartModal()}>
          <Plus aria-hidden="true" className="mr-1.5 size-4" />
          Start Onboarding Handoff
        </Button>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="onb-search" className="text-xs">Search</Label>
            <Input
              id="onb-search"
              placeholder="School, contact, or ARC-ONB code..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="onb-stage" className="text-xs">Stage</Label>
            <NativeSelect id="onb-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">All stages</option>
              <option value="REQUIREMENTS_RECORDED">Requirements recorded</option>
              <option value="SCHOOL_INFO_COLLECTED">School info collected</option>
              <option value="ADMINISTRATIVE_REVIEW">Administrative review</option>
              <option value="PROVISIONING_PENDING">Provisioning pending</option>
              <option value="SCHOOL_CONFIGURATION">School configuration</option>
              <option value="WEBSITE_PREPARATION">Website preparation</option>
              <option value="TRAINING">Training</option>
              <option value="IMPLEMENTATION_COMPLETED">Implementation completed</option>
            </NativeSelect>
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              size="sm"
              disabled={!q && !stage}
              onClick={() => {
                setQ("");
                setStage("");
              }}
            >
              <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={loading}
        showSearch={false}
        emptyTitle="No onboarding handoffs found"
        emptyDescription="Initiate an onboarding handoff from a Won, Negotiation, or Proposal Sent opportunity."
        renderRowActions={(row) => (
          <Button asChild size="sm" variant="outline">
            <Link href={`/admin/sales/onboarding/${row.id}`}>Open</Link>
          </Button>
        )}
      />

      <Dialog open={startOpen} onOpenChange={setStartOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Start School Onboarding Handoff</DialogTitle>
            <DialogDescription>
              Prepare the institutional requirements packet for an eligible lead/prospect.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleStart} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="so-lead">Eligible lead *</Label>
              <NativeSelect
                id="so-lead"
                required
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
              >
                <option value="">Select eligible lead...</option>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.schoolName} ({c.status})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label htmlFor="so-pend">Pending requirements</Label>
              <Textarea
                id="so-pend"
                rows={2}
                placeholder="Documents, logo assets, campus codes, or board affiliation details..."
                value={pendingRequirements}
                onChange={(e) => setPendingRequirements(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="so-notes">Handoff notes</Label>
              <Textarea
                id="so-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStartOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!selectedLeadId} loading={starting} loadingLabel="Starting...">
                Create Handoff
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
