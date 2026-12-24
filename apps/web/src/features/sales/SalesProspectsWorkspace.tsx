"use client";

import { SalesLink as Link } from "./sales-link";
import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  InlineAlert,
  Input,
  Label,
  NativeSelect,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type DataTableProps,
} from "@arclivo/ui";
import type { OnChangeFn, PaginationState } from "@tanstack/react-table";
import { Columns3, RotateCcw, Table2 } from "lucide-react";
import {
  ALLOWED_PROSPECT_TRANSITIONS,
  formatEnumLabel,
  formatSalesDate,
  SalesErrorBanner,
  SalesStatusBadge,
  salesApiFetch,
} from "./sales-ui-helpers";

interface ProspectItem {
  id: string;
  referenceCode: string;
  leadId: string;
  stage: string;
  schoolName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  requirementsSummary: string | null;
  productInterests: string[];
  estimatedStudentCount: number | null;
  estimatedBranches: number;
  targetTimeline: string | null;
  lastInteractionAt: string | null;
  nextFollowUpAt: string | null;
  convertedAt: string;
  lead: {
    id: string;
    referenceCode: string;
    city: string;
    stateProvince: string | null;
    status: string;
  };
  demoRequests: Array<{ id: string; status: string; confirmedAt: string | null; requestedDate: string | null }>;
  onboarding: { id: string; referenceCode: string; stage: string } | null;
}

interface ProspectsResponse {
  items: ProspectItem[];
  total: number;
  page: number;
  pageSize: number;
  canManage: boolean;
  canManageOnboarding: boolean;
  stageCounts: Array<{ stage: string; count: number }>;
}

const PROSPECT_STAGES = [
  "QUALIFIED",
  "DEMO_SCHEDULED",
  "DEMO_COMPLETED",
  "PROPOSAL_SENT",
  "NEGOTIATION",
  "WON",
  "ON_HOLD",
  "LOST",
] as const;

export function SalesProspectsWorkspace() {
  const [data, setData] = useState<ProspectsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "board">("table");

  const [q, setQ] = useState("");
  const [stage, setStage] = useState("");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.set("page", String(viewMode === "board" ? 0 : page));
    params.set("pageSize", String(viewMode === "board" ? 50 : pageSize));
    params.set("sortBy", sortBy);
    params.set("sortDir", sortDir);
    if (q.trim()) params.set("q", q.trim());
    if (stage) params.set("stage", stage);

    try {
      const res = await salesApiFetch<ProspectsResponse>(
        `/api/v1/platform/sales/prospects?${params.toString()}`,
      );
      setData(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, q, sortBy, sortDir, stage, viewMode]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  const handleStageChange = useCallback(
    async (prospectId: string, nextStage: string) => {
      setUpdatingId(prospectId);
      setError(null);
      setFeedback(null);
      try {
        await salesApiFetch(`/api/v1/platform/sales/prospects/${prospectId}`, {
          method: "PATCH",
          body: JSON.stringify({ stage: nextStage }),
        });
        setFeedback(`Prospect moved to ${formatEnumLabel(nextStage)}.`);
        await load();
      } catch (err) {
        setError(err);
      } finally {
        setUpdatingId(null);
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

  const columns = useMemo<DataTableProps<ProspectItem>["columns"]>(
    () => [
      {
        accessorKey: "schoolName",
        header: "School",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-44">
            <Link
              href={`/admin/sales/prospects/${row.original.id}`}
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
        accessorKey: "contactName",
        header: "Contact",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="text-sm font-medium">{row.original.contactName}</p>
            <p className="text-muted-foreground">{row.original.contactEmail}</p>
          </div>
        ),
      },
      {
        id: "requirements",
        header: "Requirements",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="max-w-56 text-xs">
            <p className="line-clamp-2 text-foreground">
              {row.original.requirementsSummary || row.original.productInterests.join(", ")}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "stage",
        header: "Prospect stage",
        enableSorting: false,
        cell: ({ row }) => <SalesStatusBadge status={row.original.stage} />,
      },
      {
        id: "lastInteraction",
        header: "Last interaction",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatSalesDate(row.original.lastInteractionAt ?? row.original.convertedAt)}
          </span>
        ),
      },
      {
        id: "nextFollowUp",
        header: "Next follow-up",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs">{formatSalesDate(row.original.nextFollowUpAt)}</span>
        ),
      },
      {
        id: "demoStatus",
        header: "Demo status",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.demoRequests[0] ? (
            <SalesStatusBadge status={row.original.demoRequests[0].status} />
          ) : (
            <span className="text-xs text-muted-foreground">None</span>
          ),
      },
      {
        id: "onboardingStatus",
        header: "Onboarding",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.onboarding ? (
            <Link href={`/admin/sales/onboarding/${row.original.onboarding.id}`}>
              <SalesStatusBadge status={row.original.onboarding.stage} />
            </Link>
          ) : (
            <span className="text-xs text-muted-foreground">Not started</span>
          ),
      },
    ],
    [],
  );

  const items = data?.items ?? [];
  const stageCountMap = new Map((data?.stageCounts ?? []).map((s) => [s.stage, s.count]));
  const hasFilters = Boolean(q || stage);

  return (
    <div className="space-y-5">
      {error ? <SalesErrorBanner error={error} onRetry={() => void load()} /> : null}
      {feedback ? <InlineAlert variant="success">{feedback}</InlineAlert> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={stage === "" ? "default" : "outline"}
            onClick={() => {
              setStage("");
              setPage(0);
            }}
          >
            All ({data?.total ?? 0})
          </Button>
          {PROSPECT_STAGES.map((st) => {
            const count = stageCountMap.get(st) ?? 0;
            return (
              <Button
                key={st}
                size="sm"
                variant={stage === st ? "default" : "outline"}
                onClick={() => {
                  setStage(st === stage ? "" : st);
                  setPage(0);
                }}
              >
                {formatEnumLabel(st)} ({count})
              </Button>
            );
          })}
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="pros-search" className="text-xs">Search</Label>
            <Input
              id="pros-search"
              placeholder="School, contact, or ARC-PRS code..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pros-sort" className="text-xs">Sort by</Label>
            <NativeSelect
              id="pros-sort"
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [f, d] = e.target.value.split(":");
                setSortBy(f ?? "updatedAt");
                setSortDir(d ?? "desc");
              }}
            >
              <option value="updatedAt:desc">Recently updated</option>
              <option value="convertedAt:desc">Recently converted</option>
              <option value="nextFollowUpAt:asc">Earliest follow-up</option>
              <option value="schoolName:asc">School name (A-Z)</option>
            </NativeSelect>
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQ("");
                setStage("");
                setPage(0);
              }}
              disabled={!hasFilters}
            >
              <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
              Reset filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "table" | "board")}>
        <TabsList>
          <TabsTrigger value="table">
            <Table2 aria-hidden="true" className="mr-1.5 size-4" />
            Table view
          </TabsTrigger>
          <TabsTrigger value="board">
            <Columns3 aria-hidden="true" className="mr-1.5 size-4" />
            Pipeline board
          </TabsTrigger>
        </TabsList>

        <TabsContent value="table" className="mt-4">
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
            emptyTitle={hasFilters ? "No matching prospects" : "No prospects yet"}
            emptyDescription={
              hasFilters
                ? "Reset filters to view all assigned qualified prospects."
                : "Convert qualified leads to prospects from the Leads workspace."
            }
            renderRowActions={(row) => (
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/sales/prospects/${row.id}`}>Open</Link>
              </Button>
            )}
          />
        </TabsContent>

        <TabsContent value="board" className="mt-4">
          {items.length === 0 && !loading ? (
            <Card>
              <CardContent className="py-8">
                <EmptyState
                  title="No prospects in pipeline"
                  description="Convert qualified leads from the Leads page to populate pipeline stages."
                />
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {PROSPECT_STAGES.map((colStage) => {
                const colItems = items.filter((item) => item.stage === colStage);
                return (
                  <Card key={colStage} className="flex flex-col">
                    <CardHeader className="border-b border-border py-3">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold">
                          {formatEnumLabel(colStage)}
                        </CardTitle>
                        <Badge variant="secondary">{colItems.length}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 pt-3">
                      {colItems.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No opportunities</p>
                      ) : (
                        colItems.map((item) => {
                          const transitions = ALLOWED_PROSPECT_TRANSITIONS[item.stage] ?? [];
                          return (
                            <div
                              key={item.id}
                              className="space-y-2 rounded-lg border border-border bg-background p-3"
                            >
                              <div>
                                <Link
                                  href={`/admin/sales/prospects/${item.id}`}
                                  className="text-sm font-semibold text-primary hover:underline"
                                >
                                  {item.schoolName}
                                </Link>
                                <p className="text-xs text-muted-foreground">
                                  {item.contactName} · {item.lead.city}
                                </p>
                              </div>
                              <p className="font-mono text-[11px] text-muted-foreground">
                                {item.referenceCode}
                              </p>
                              {data?.canManage && transitions.length > 0 && (
                                <div className="pt-1">
                                  <label
                                    htmlFor={`stage-move-${item.id}`}
                                    className="sr-only"
                                  >
                                    Move {item.schoolName} to stage
                                  </label>
                                  <NativeSelect
                                    id={`stage-move-${item.id}`}
                                    disabled={updatingId === item.id}
                                    value={item.stage}
                                    onChange={(e) => {
                                      if (e.target.value !== item.stage) {
                                        void handleStageChange(item.id, e.target.value);
                                      }
                                    }}
                                  >
                                    <option value={item.stage}>
                                      Stage: {formatEnumLabel(item.stage)}
                                    </option>
                                    {transitions.map((next) => (
                                      <option key={next} value={next}>
                                        Move to {formatEnumLabel(next)}
                                      </option>
                                    ))}
                                  </NativeSelect>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
