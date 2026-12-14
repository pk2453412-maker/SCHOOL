"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineAlert, Input } from "@arclivo/ui";

interface SalesLeadItem {
  id: string;
  referenceCode: string;
  inquiryType: string;
  status: string;
  contactName: string;
  email: string;
  schoolName: string;
  city: string;
  stateProvince: string;
  estimatedStudentCount: number | null;
  estimatedBranches: number;
  selectedPlanCode: string | null;
  selectedTemplateSlug: string | null;
  leadSource: string;
  assignedToUserId: string | null;
  createdAt: string;
}

export function SalesPipelineConsole() {
  const [leads, setLeads] = useState<SalesLeadItem[]>([]);
  const [analytics, setAnalytics] = useState<{
    byStatus: { status: string; count: number }[];
    overdueFollowUps: number;
  } | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load(qVal = query, stVal = statusFilter) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (stVal) params.set("status", stVal);

      const [leadsRes, analyticsRes] = await Promise.all([
        fetch(`/api/v1/platform/sales/leads?${params.toString()}`),
        fetch("/api/v1/platform/sales/analytics"),
      ]);

      if (!leadsRes.ok) {
        const body = await leadsRes.json().catch(() => ({}));
        setError(body.error?.message ?? "Unable to load sales leads.");
        return;
      }
      const leadsData = await leadsRes.json();
      setLeads(leadsData.data?.items ?? []);

      if (analyticsRes.ok) {
        const anaData = await analyticsRes.json();
        setAnalytics(anaData.data ?? null);
      }
    } catch {
      setError("Network or database connection unavailable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/v1/platform/sales/leads?"),
      fetch("/api/v1/platform/sales/analytics"),
    ])
      .then(async ([leadsRes, analyticsRes]) => {
        if (!active) return;
        if (!leadsRes.ok) {
          const body = await leadsRes.json().catch(() => ({}));
          setError(body.error?.message ?? "Unable to load sales leads.");
          setLoading(false);
          return;
        }
        const leadsData = await leadsRes.json();
        if (active) setLeads(leadsData.data?.items ?? []);
        if (analyticsRes.ok) {
          const anaData = await analyticsRes.json();
          if (active) setAnalytics(anaData.data ?? null);
        }
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("Network or database connection unavailable.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {error && <InlineAlert variant="warning">{error}</InlineAlert>}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader><CardTitle className="text-sm">Total Visible Leads</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold tabular-nums">{leads.length}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Demo Requests Pending</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold tabular-nums">
            {analytics?.byStatus.find((b) => b.status === "DEMO_REQUESTED")?.count ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Won Conversions</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold tabular-nums">
            {analytics?.byStatus.find((b) => b.status === "WON")?.count ?? 0}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Overdue Follow-ups</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold tabular-nums">
            {analytics?.overdueFollowUps ?? 0}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">School Inquiry &amp; Demo Queue</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Search school, contact, or ARC-INQ code..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-64"
            />
            <select
              aria-label="Filter by lead status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void load(query, e.target.value);
              }}
              className="h-9 rounded-md border border-border bg-background px-3 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="NEW">NEW</option>
              <option value="DEMO_REQUESTED">DEMO_REQUESTED</option>
              <option value="ASSIGNED">ASSIGNED</option>
              <option value="CONTACTED">CONTACTED</option>
              <option value="QUALIFIED">QUALIFIED</option>
              <option value="DEMO_SCHEDULED">DEMO_SCHEDULED</option>
              <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
              <option value="WON">WON</option>
              <option value="LOST">LOST</option>
            </select>
            <Button onClick={() => void load(query, statusFilter)} variant="outline" size="sm">
              Filter
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading leads...</p>
          ) : leads.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No school inquiries matched current filters. Demo requests submitted via `/book-demo` and `/contact` appear here upon database persistence.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {leads.map((lead) => (
                <div key={lead.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{lead.referenceCode}</span>
                      <span className="font-semibold">{lead.schoolName}</span>
                      <Badge variant="secondary">{lead.status}</Badge>
                      <Badge variant="outline">{lead.leadSource}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {lead.contactName} ({lead.email}) · {lead.city}, {lead.stateProvince} ·{" "}
                      {lead.estimatedStudentCount ? `${lead.estimatedStudentCount} students` : "Student count optional"}
                      {lead.selectedTemplateSlug ? ` · Template: ${lead.selectedTemplateSlug}` : ""}
                      {lead.selectedPlanCode ? ` · Plan: ${lead.selectedPlanCode}` : ""}
                    </p>
                  </div>
                  <Link
                    href={`/admin/sales/leads/${lead.id}`}
                    className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
                  >
                    Open Lead
                  </Link>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
