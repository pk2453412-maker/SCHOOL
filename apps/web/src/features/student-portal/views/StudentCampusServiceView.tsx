"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MessageSquareText } from "lucide-react";
import { Button } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentPageHeader,
  StudentSearchInput,
  StudentSection,
  StudentSkeleton,
  StudentTabs,
  useStudentT,
} from "../StudentPrimitives";

interface CampusPayload {
  library?: {
    memberId: string | null;
    loans: Array<{
      id: string;
      title: string;
      barcode: string;
      issuedAt: string;
      dueAt: string;
      status: string;
      isOverdue: boolean;
      renewalCount?: number;
      maxRenewals?: number;
      canRenew: boolean;
    }>;
    reservations?: Array<{
      id: string;
      editionId: string;
      title: string;
      status: string;
      queuePosition: number;
      createdAt: string;
    }>;
    catalog?: Array<{
      id: string;
      title: string;
      authors: string | null;
      categoryName: string | null;
      isbn13: string | null;
      editionId: string | null;
      libraryId: string | null;
      totalCopies: number;
      availableCopies: number;
      canReserve: boolean;
    }>;
  };
  transport?: {
    routeName: string;
    routeCode: string;
    vehicleNo: string | null;
    vehicleName: string | null;
    serviceMode: string;
    pickupStopName: string | null;
    dropStopName: string | null;
    pickupTime: string | null;
    dropTime: string | null;
    recentTrips?: Array<{
      id: string;
      tripDate: string;
      direction: string;
      status: string;
    }>;
    lastTrackingUpdate?: string | null;
  } | null;
  hostel?: {
    hostelName: string;
    roomNumber: string;
    bedCode: string;
    leaveRequests: Array<{
      id: string;
      reason: string;
      status: string;
      departureAt: string;
      returnBy: string;
    }>;
    attendanceSummary?: Array<{ date: string; session: string; status: string }>;
    messMenu?: Array<{ id: string; title: string; date: string | null; meal: string | null; items: string | null }>;
    hostelNotices?: Array<{ id: string; title: string; createdAt: string; priority: string }>;
  } | null;
}

export function StudentCampusServiceView({
  kind,
}: {
  kind: "library" | "transport" | "hostel";
}) {
  const { t, locale } = useStudentT();
  const [data, setData] = useState<CampusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [libraryTab, setLibraryTab] = useState<"loans" | "catalog" | "reservations">("loans");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<"all" | "available">("all");

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<CampusPayload>(
        "/api/v1/mobile/student/campus",
        { signal },
      );
      setData(payload);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load service details.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const handleRenew = async (loanId: string) => {
    setBusyId(loanId);
    setNotice(null);
    setError(null);
    try {
      await portalApi.post(
        `/api/v1/school/self-service/student/library/loans/${encodeURIComponent(loanId)}/renew`,
        {},
      );
      setNotice("Loan renewed and confirmed by the library server.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not renew loan.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReserve = async (editionId: string, libraryId: string, title: string) => {
    setBusyId(editionId);
    setNotice(null);
    setError(null);
    try {
      await portalApi.post("/api/v1/school/self-service/student/library/reserve", {
        editionId,
        libraryId,
      });
      setNotice(`Reservation submitted for "${title}".`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reserve book.");
    } finally {
      setBusyId(null);
    }
  };

  const filteredCatalog = useMemo(() => {
    const list = data?.library?.catalog ?? [];
    const q = catalogQuery.trim().toLowerCase();
    return list
      .filter((b) => (availabilityFilter === "available" ? b.availableCopies > 0 : true))
      .filter((b) =>
        q ? `${b.title} ${b.authors ?? ""} ${b.categoryName ?? ""} ${b.isbn13 ?? ""}`.toLowerCase().includes(q) : true,
      );
  }, [data?.library?.catalog, catalogQuery, availabilityFilter]);

  const titles = {
    library: { title: t("Library"), subtitle: "Borrowed books, return dates, catalog search, reservations, and renewals." },
    transport: { title: t("Transport"), subtitle: "Assigned school route, stops, timings, and recent trip status." },
    hostel: { title: t("Hostel"), subtitle: "Assigned hostel room, bed allocation, and leave history." },
  }[kind];

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={titles.title}
        subtitle={titles.subtitle}
        action={
          kind !== "library" ? (
            <Link
              href="/portal/account/requests"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <MessageSquareText className="size-3.5 text-muted-foreground" aria-hidden="true" />
              {kind === "transport" ? "Request route change" : "Submit hostel request"}
            </Link>
          ) : undefined
        }
      />

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-md border border-[var(--success)]/30 bg-[var(--success)]/10 px-3.5 py-2.5 text-sm text-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      {loading ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={4} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load()} />
      ) : kind === "library" ? (
        <div className="space-y-5">
          <StudentTabs
            label="Library sections"
            value={libraryTab}
            onChange={setLibraryTab}
            items={[
              { value: "loans", label: "Borrowed books", count: data?.library?.loans.length ?? 0 },
              { value: "catalog", label: "Catalog", count: data?.library?.catalog?.length ?? 0 },
              { value: "reservations", label: "Reservations", count: data?.library?.reservations?.length ?? 0 },
            ]}
          />

          {libraryTab === "loans" ? (
            <StudentSection title="Borrowed books">
              {!data?.library?.memberId ? (
                <StudentEmptyState
                  title="No active library membership"
                  description="Contact the school librarian to activate your student library card."
                />
              ) : data.library.loans.length === 0 ? (
                <StudentEmptyState title="No books currently borrowed" />
              ) : (
                <ul className="divide-y divide-border">
                  {data.library.loans.map((loan) => (
                    <li key={loan.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{loan.title}</p>
                        <p className="text-xs text-muted-foreground">
                          Issued {formatShortDate(loan.issuedAt, locale)} · Due {formatShortDate(loan.dueAt, locale)} · #{loan.barcode}
                          {loan.maxRenewals ? ` · Renewals ${loan.renewalCount ?? 0}/${loan.maxRenewals}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusIndicator
                          label={loan.isOverdue ? "Overdue" : loan.status.toLowerCase()}
                          tone={loan.isOverdue ? "error" : loan.status === "ACTIVE" ? "accent" : "success"}
                        />
                        {loan.canRenew ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === loan.id}
                            onClick={() => void handleRenew(loan.id)}
                          >
                            {busyId === loan.id ? "Renewing…" : "Renew"}
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </StudentSection>
          ) : libraryTab === "catalog" ? (
            <StudentSection
              title="Library catalog"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by availability"
                    value={availabilityFilter}
                    onChange={(e) => setAvailabilityFilter(e.currentTarget.value as "all" | "available")}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                  >
                    <option value="all">All titles</option>
                    <option value="available">Available only</option>
                  </select>
                  <StudentSearchInput
                    value={catalogQuery}
                    onChange={setCatalogQuery}
                    placeholder="Title, author, ISBN..."
                    label="Search library catalog"
                    className="w-48"
                  />
                </div>
              }
            >
              {filteredCatalog.length === 0 ? (
                <StudentEmptyState title="No matching books in catalog" />
              ) : (
                <ul className="divide-y divide-border">
                  {filteredCatalog.map((book) => (
                    <li key={book.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{book.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[book.authors, book.categoryName, book.isbn13 ? `ISBN ${book.isbn13}` : null]
                            .filter(Boolean)
                            .join(" · ") || "School library title"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <StatusIndicator
                          label={
                            book.availableCopies > 0
                              ? `${book.availableCopies}/${book.totalCopies} available`
                              : "Checked out"
                          }
                          tone={book.availableCopies > 0 ? "success" : "neutral"}
                        />
                        {book.canReserve && book.editionId && book.libraryId ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === book.editionId}
                            onClick={() => void handleReserve(book.editionId!, book.libraryId!, book.title)}
                          >
                            {busyId === book.editionId ? "Reserving…" : "Reserve"}
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </StudentSection>
          ) : (
            <StudentSection title="Your reservations">
              {!data?.library?.reservations?.length ? (
                <StudentEmptyState title="No active book reservations" />
              ) : (
                <ul className="divide-y divide-border">
                  {data.library.reservations.map((res) => (
                    <li key={res.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{res.title}</p>
                        <p className="text-xs text-muted-foreground">
                          Requested {formatShortDate(res.createdAt, locale)} · Queue #{res.queuePosition}
                        </p>
                      </div>
                      <StatusIndicator
                        label={res.status.toLowerCase()}
                        tone={res.status === "READY" ? "success" : res.status === "CANCELLED" ? "error" : "accent"}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </StudentSection>
          )}
        </div>
      ) : kind === "transport" ? (
        <div className="space-y-5">
          <StudentSection
            title="Assigned route"
            meta={
              data?.transport?.lastTrackingUpdate
                ? `Last GPS update: ${formatShortDate(data.transport.lastTrackingUpdate, locale)}`
                : "Live GPS tracking unavailable (scheduled timings shown)"
            }
          >
            {!data?.transport ? (
              <StudentEmptyState
                title="No active transport allocation"
                description="If you use school transport, contact the transport office or submit a request."
              />
            ) : (
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Route</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">
                    {data.transport.routeName} ({data.transport.routeCode})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Vehicle</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">
                    {data.transport.vehicleNo ?? data.transport.vehicleName ?? "Assigned"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Service mode</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">
                    {data.transport.serviceMode.replaceAll("_", " ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Pickup stop</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">
                    {data.transport.pickupStopName ?? "—"}
                    {data.transport.pickupTime ? ` · ${data.transport.pickupTime}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Drop-off stop</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">
                    {data.transport.dropStopName ?? "—"}
                    {data.transport.dropTime ? ` · ${data.transport.dropTime}` : ""}
                  </dd>
                </div>
              </dl>
            )}
          </StudentSection>

          {data?.transport?.recentTrips && data.transport.recentTrips.length > 0 ? (
            <StudentSection title="Recent trips">
              <ul className="divide-y divide-border">
                {data.transport.recentTrips.map((trip) => (
                  <li key={trip.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                    <span className="tabular-nums font-medium text-foreground">
                      {formatShortDate(trip.tripDate, locale)} · {trip.direction.replaceAll("_", " ")}
                    </span>
                    <StatusIndicator label={trip.status.replaceAll("_", " ").toLowerCase()} tone="neutral" />
                  </li>
                ))}
              </ul>
            </StudentSection>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5">
          <StudentSection title="Room allocation">
            {!data?.hostel ? (
              <StudentEmptyState
                title="No active hostel allocation"
                description="Hostel details appear only for enrolled boarding students."
              />
            ) : (
              <dl className="grid gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Hostel</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">{data.hostel.hostelName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Room</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">{data.hostel.roomNumber}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Bed</dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">{data.hostel.bedCode}</dd>
                </div>
              </dl>
            )}
          </StudentSection>

          {data?.hostel?.leaveRequests && data.hostel.leaveRequests.length > 0 ? (
            <StudentSection title="Hostel leave requests">
              <ul className="divide-y divide-border">
                {data.hostel.leaveRequests.map((lv) => (
                  <li key={lv.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{lv.reason}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatShortDate(lv.departureAt, locale)} – {formatShortDate(lv.returnBy, locale)}
                      </p>
                    </div>
                    <StatusIndicator
                      label={lv.status.replaceAll("_", " ").toLowerCase()}
                      tone={lv.status === "APPROVED" ? "success" : lv.status === "REJECTED" ? "error" : "warning"}
                    />
                  </li>
                ))}
              </ul>
            </StudentSection>
          ) : null}

          {data?.hostel?.attendanceSummary && data.hostel.attendanceSummary.length > 0 ? (
            <StudentSection title="Hostel attendance log">
              <ul className="divide-y divide-border">
                {data.hostel.attendanceSummary.slice(0, 7).map((obs, idx) => (
                  <li key={`${obs.date}-${obs.session}-${idx}`} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                    <span className="tabular-nums text-foreground">
                      {formatShortDate(obs.date, locale)} · {obs.session}
                    </span>
                    <StatusIndicator
                      label={obs.status.replaceAll("_", " ").toLowerCase()}
                      tone={obs.status === "PRESENT" ? "success" : obs.status === "ABSENT" ? "error" : "neutral"}
                    />
                  </li>
                ))}
              </ul>
            </StudentSection>
          ) : null}

          {data?.hostel?.messMenu && data.hostel.messMenu.length > 0 ? (
            <StudentSection title="Published mess menu">
              <ul className="divide-y divide-border">
                {data.hostel.messMenu.map((menu) => (
                  <li key={menu.id} className="py-2.5 first:pt-0 last:pb-0 text-sm">
                    <p className="font-medium text-foreground">
                      {menu.meal ?? menu.title} {menu.date ? `· ${formatShortDate(menu.date, locale)}` : ""}
                    </p>
                    {menu.items ? <p className="text-xs text-muted-foreground">{menu.items}</p> : null}
                  </li>
                ))}
              </ul>
            </StudentSection>
          ) : null}

          {data?.hostel?.hostelNotices && data.hostel.hostelNotices.length > 0 ? (
            <StudentSection title="Hostel announcements">
              <ul className="divide-y divide-border">
                {data.hostel.hostelNotices.map((nt) => (
                  <li key={nt.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                    <span className="font-medium text-foreground">{nt.title}</span>
                    <span className="text-xs text-muted-foreground">{formatShortDate(nt.createdAt, locale)}</span>
                  </li>
                ))}
              </ul>
            </StudentSection>
          ) : null}
        </div>
      )}
    </div>
  );
}
