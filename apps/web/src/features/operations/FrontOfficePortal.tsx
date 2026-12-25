"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, InlineAlert, Input } from "@arclivo/ui";
import { formatSchoolDateTime, getSchoolDateIso, toSchoolDateTimeIso } from "@arclivo/operations/front-office";

type Visitor = {
  id: string;
  visitorName: string;
  organization: string | null;
  hostEmployeeId: string | null;
  hostName?: string | null;
  purpose: string;
  visitorCount: number;
  status: string;
  checkedInAt: string;
  passExpiresAt: string;
  checkedOutAt: string | null;
  passExpired?: boolean;
};
type Appointment = {
  id: string;
  visitorName: string;
  hostEmployeeId: string | null;
  hostName?: string | null;
  purpose: string;
  scheduledAt: string;
  status: string;
};
type Pickup = {
  id: string;
  studentId: string;
  studentName?: string | null;
  admissionNumber?: string | null;
  guardianName?: string | null;
  relationshipType?: string | null;
  authorizationValid?: boolean;
  pickupPersonName: string;
  reason: string;
  status: string;
  guardianConsentAt: string;
  identityVerifiedAt: string | null;
  releasedAt: string | null;
};
type HostelGatePassSummary = {
  id: string;
  passNumber: string;
  studentName?: string | null;
  admissionNumber?: string | null;
  pickupPersonName: string;
  purpose: string;
  status: string;
  validUntil: string;
  passExpired?: boolean;
};
type FoundItem = {
  id: string;
  reference: string;
  description: string;
  foundAt: string;
  storageLocation: string;
  status: string;
  claimNotes: string | null;
};
type Data = {
  visitors: Visitor[];
  appointments: Appointment[];
  pickupReleases: Pickup[];
  lostFound: FoundItem[];
  hostelGatePasses?: HostelGatePassSummary[];
};
type VerifyPassResult = {
  verified: boolean;
  state: "ACTIVE" | "EXPIRED" | "CHECKED_OUT" | "NOT_FOUND";
  visitor: Visitor | null;
};
type ApiResult = { data?: Record<string, unknown>; error?: { message?: string } };

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = (await response.json()) as ApiResult;
  if (!response.ok) throw new Error(result.error?.message ?? "Front-office request failed.");
  return result.data as T;
}

function key() {
  return crypto.randomUUID();
}

export function FrontOfficePortal({ timezone }: { timezone: string }) {
  const [data, setData] = useState<Data>({
    visitors: [],
    appointments: [],
    pickupReleases: [],
    lostFound: [],
    hostelGatePasses: [],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [passToken, setPassToken] = useState<string | null>(null);
  const [visitorSearch, setVisitorSearch] = useState("");
  const [visitorFilter, setVisitorFilter] = useState<"ALL" | "CHECKED_IN" | "EXPIRED" | "CHECKED_OUT">("ALL");
  const [appointmentSearch, setAppointmentSearch] = useState("");
  const [appointmentFilter, setAppointmentFilter] = useState<
    "ALL" | "TODAY" | "REQUESTED" | "CONFIRMED" | "COMPLETED" | "CLOSED"
  >("ALL");
  const [verifyTokenInput, setVerifyTokenInput] = useState("");
  const [verifyResult, setVerifyResult] = useState<VerifyPassResult | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const result = await api<Data>("/api/v1/school/front-office?limit=100");
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load front-office records.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  function schoolDateTime(value: FormDataEntryValue | null, label: string) {
    const converted = toSchoolDateTimeIso(String(value ?? ""), timezone);
    if (!converted) throw new Error(`Enter a valid ${label} in the school's timezone.`);
    return converted;
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
    path: string,
    method: string,
    body: (data: FormData) => unknown,
    success: string,
    captureToken = false,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api<Record<string, unknown>>(path, method, body(new FormData(form)));
      if (captureToken && typeof result.visitor === "object" && result.visitor && "passToken" in result.visitor) {
        setPassToken(String((result.visitor as { passToken: string }).passToken));
      }
      form.reset();
      setNotice(success);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Front-office update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function action(path: string, method: string, body?: unknown, success = "Front-office record updated.") {
    setBusy(true);
    setError(null);
    try {
      await api(path, method, body);
      setNotice(success);
      setVerifyResult(null);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Front-office update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyPass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verifyTokenInput.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<VerifyPassResult>("/api/v1/school/front-office/visitors/verify", "POST", {
        token: verifyTokenInput.trim(),
      });
      setVerifyResult(result);
    } catch (cause) {
      setVerifyResult(null);
      setError(cause instanceof Error ? cause.message : "Unable to verify visitor pass.");
    } finally {
      setBusy(false);
    }
  }

  const nowMs = Date.now();
  const filteredVisitors = useMemo(() => {
    const q = visitorSearch.trim().toLowerCase();
    return data.visitors.filter((v) => {
      const expired = v.passExpired ?? (v.status === "CHECKED_IN" && Date.parse(v.passExpiresAt) < nowMs);
      if (visitorFilter === "CHECKED_IN" && v.status !== "CHECKED_IN") return false;
      if (visitorFilter === "EXPIRED" && !expired) return false;
      if (visitorFilter === "CHECKED_OUT" && v.status !== "CHECKED_OUT") return false;
      if (!q) return true;
      return (
        v.visitorName.toLowerCase().includes(q) ||
        (v.organization ?? "").toLowerCase().includes(q) ||
        (v.hostName ?? "").toLowerCase().includes(q) ||
        v.purpose.toLowerCase().includes(q)
      );
    });
  }, [data.visitors, visitorFilter, visitorSearch, nowMs]);

  const todaySchoolIso = getSchoolDateIso(new Date(), timezone);
  const filteredAppointments = useMemo(() => {
    const q = appointmentSearch.trim().toLowerCase();
    return data.appointments.filter((a) => {
      if (appointmentFilter === "TODAY" && getSchoolDateIso(new Date(a.scheduledAt), timezone) !== todaySchoolIso) {
        return false;
      }
      if (appointmentFilter === "REQUESTED" && a.status !== "REQUESTED") return false;
      if (appointmentFilter === "CONFIRMED" && a.status !== "CONFIRMED") return false;
      if (appointmentFilter === "COMPLETED" && a.status !== "COMPLETED") return false;
      if (appointmentFilter === "CLOSED" && !["CANCELLED", "NO_SHOW"].includes(a.status)) return false;
      if (!q) return true;
      return (
        a.visitorName.toLowerCase().includes(q) ||
        (a.hostName ?? "").toLowerCase().includes(q) ||
        a.purpose.toLowerCase().includes(q)
      );
    });
  }, [data.appointments, appointmentFilter, appointmentSearch, timezone, todaySchoolIso]);

  const activeVisitorsCount = data.visitors.filter((v) => v.status === "CHECKED_IN").length;
  const expiredPassesCount = data.visitors.filter(
    (v) => v.passExpired ?? (v.status === "CHECKED_IN" && Date.parse(v.passExpiresAt) < nowMs),
  ).length;
  const pendingPickupsCount = data.pickupReleases.filter((p) => p.status === "REQUESTED").length;
  const hostelPasses = data.hostelGatePasses ?? [];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header>
        <p className="text-sm text-muted-foreground">
          <Link href="/portal/operations" className="underline">
            School operations
          </Link>{" "}
          / Front office & Security gate
        </p>
        <h1 className="text-2xl font-semibold">Front office and security gate desk</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Keep visitor passes opaque, verify expired/active passes cleanly, and release students only after a linked guardian request and an independent staff identity check.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Checked-in visitors</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{activeVisitorsCount}</p>
            <p className="text-xs text-muted-foreground">
              {expiredPassesCount > 0 ? `${expiredPassesCount} expired pass(es) need checkout` : "All active passes valid"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending pickups</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{pendingPickupsCount}</p>
            <p className="text-xs text-muted-foreground">Guardian consent + ID verification required</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Active hostel gate passes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{hostelPasses.length}</p>
            <p className="text-xs text-muted-foreground">Approved / checked-out hostel leaves</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Found property</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.lostFound.filter((i) => i.status !== "RETURNED").length}</p>
            <p className="text-xs text-muted-foreground">Awaiting claim verification</p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <InlineAlert variant="destructive" title="Front-office request failed">
          {error}
        </InlineAlert>
      )}
      {notice && (
        <InlineAlert variant="success" title="Front-office updated">
          {notice}
        </InlineAlert>
      )}
      {passToken && (
        <InlineAlert variant="info" title="Private visitor pass token">
          {`VISITOR:${passToken}`}
          <Button className="ml-3" size="sm" variant="outline" onClick={() => setPassToken(null)}>
            Dismiss
          </Button>
        </InlineAlert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Verify visitor pass token</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => void verifyPass(e)}>
            <Input
              value={verifyTokenInput}
              onChange={(e) => setVerifyTokenInput(e.target.value)}
              placeholder="Paste VISITOR:<uuid> or pass token UUID"
              aria-label="Visitor pass token"
              className="flex-1"
            />
            <Button type="submit" disabled={busy || !verifyTokenInput.trim()}>
              Verify pass
            </Button>
          </form>
          {verifyResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm">
              <div className="space-y-1">
                <p className="font-medium">
                  {verifyResult.visitor ? verifyResult.visitor.visitorName : "No matching pass in branch scope"}
                </p>
                {verifyResult.visitor && (
                  <p className="text-xs text-muted-foreground">
                    {verifyResult.visitor.purpose} • Pass expires{" "}
                    {formatSchoolDateTime(verifyResult.visitor.passExpiresAt, timezone) ?? verifyResult.visitor.passExpiresAt}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={verifyResult.verified ? "default" : "outline"}>{verifyResult.state}</Badge>
                {verifyResult.visitor?.status === "CHECKED_IN" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void action(
                        `/api/v1/school/front-office/visitors/${verifyResult.visitor!.id}/checkout`,
                        "PATCH",
                        { idempotencyKey: key() },
                        "Visitor checkout recorded.",
                      )
                    }
                  >
                    Check out
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]">
        <Card>
          <CardHeader className="space-y-3">
            <CardTitle>Visitor register</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={visitorSearch}
                onChange={(e) => setVisitorSearch(e.target.value)}
                placeholder="Search visitor, organization, host, or purpose"
                aria-label="Search visitors"
                className="max-w-xs"
              />
              {(["ALL", "CHECKED_IN", "EXPIRED", "CHECKED_OUT"] as const).map((f) => (
                <Button
                  key={f}
                  type="button"
                  size="sm"
                  variant={visitorFilter === f ? "default" : "outline"}
                  onClick={() => setVisitorFilter(f)}
                >
                  {f === "ALL" ? "All" : f === "CHECKED_IN" ? "Checked in" : f === "EXPIRED" ? "Expired" : "Checked out"}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <DataTable
              columns={[
                { accessorKey: "visitorName", header: "Visitor" },
                { accessorKey: "organization", header: "Organization" },
                { accessorKey: "hostLabel", header: "Host employee" },
                { accessorKey: "purpose", header: "Purpose" },
                { accessorKey: "visitorCount", header: "People" },
                { accessorKey: "checkedInAt", header: "Arrived" },
                { accessorKey: "passExpiresAt", header: "Pass expires" },
                { accessorKey: "statusLabel", header: "Status" },
              ]}
              data={filteredVisitors.map((visitor) => {
                const isExpired = visitor.passExpired ?? (visitor.status === "CHECKED_IN" && Date.parse(visitor.passExpiresAt) < nowMs);
                return {
                  ...visitor,
                  hostLabel: visitor.hostName ?? visitor.hostEmployeeId ?? "General",
                  checkedInAt: formatSchoolDateTime(visitor.checkedInAt, timezone) ?? visitor.checkedInAt,
                  passExpiresAt: formatSchoolDateTime(visitor.passExpiresAt, timezone) ?? visitor.passExpiresAt,
                  statusLabel: isExpired ? "CHECKED_IN (EXPIRED)" : visitor.status,
                };
              })}
              emptyTitle="No visitor records"
              emptyDescription="Visitor passes contain only an opaque token; the register remains access controlled."
              renderRowActions={(visitor) =>
                visitor.status === "CHECKED_IN" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void action(
                        `/api/v1/school/front-office/visitors/${visitor.id}/checkout`,
                        "PATCH",
                        { idempotencyKey: key() },
                        "Visitor checkout recorded.",
                      )
                    }
                  >
                    Check out
                  </Button>
                ) : null
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Check in a visitor</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-3"
              onSubmit={(event) =>
                void submit(
                  event,
                  "/api/v1/school/front-office/visitors",
                  "POST",
                  (form) => ({
                    visitorName: form.get("visitorName"),
                    organization: form.get("organization") || undefined,
                    contactPhone: form.get("contactPhone") || undefined,
                    hostEmployeeId: form.get("hostEmployeeId") || undefined,
                    purpose: form.get("purpose"),
                    visitorCount: Number(form.get("visitorCount") || 1),
                    idempotencyKey: key(),
                  }),
                  "Visitor checked in. Give the displayed opaque pass token to the visitor.",
                  true,
                )
              }
            >
              <Input name="visitorName" required placeholder="Visitor name" aria-label="Visitor name" />
              <Input name="organization" placeholder="Organization (optional)" aria-label="Organization" />
              <Input name="contactPhone" placeholder="Contact phone (optional)" aria-label="Contact phone" />
              <Input name="hostEmployeeId" placeholder="Host employee ID (optional)" aria-label="Host employee" />
              <Input name="purpose" required placeholder="Purpose of visit" aria-label="Purpose" />
              <Input name="visitorCount" type="number" min="1" max="20" defaultValue="1" aria-label="Visitor count" />
              <Button type="submit" disabled={busy}>
                Check in
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="space-y-3">
            <CardTitle>Appointments</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={appointmentSearch}
                onChange={(e) => setAppointmentSearch(e.target.value)}
                placeholder="Search visitor, host, or purpose"
                aria-label="Search appointments"
                className="max-w-xs"
              />
              {(
                [
                  ["ALL", "All"],
                  ["TODAY", "Today"],
                  ["REQUESTED", "Requested"],
                  ["CONFIRMED", "Confirmed"],
                  ["COMPLETED", "Completed"],
                  ["CLOSED", "Cancelled / No show"],
                ] as const
              ).map(([keyValue, label]) => (
                <Button
                  key={keyValue}
                  type="button"
                  size="sm"
                  variant={appointmentFilter === keyValue ? "default" : "outline"}
                  onClick={() => setAppointmentFilter(keyValue)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <DataTable
              columns={[
                { accessorKey: "visitorName", header: "Visitor" },
                { accessorKey: "hostLabel", header: "Host" },
                { accessorKey: "purpose", header: "Purpose" },
                { accessorKey: "scheduledAt", header: "Scheduled" },
                { accessorKey: "status", header: "Status" },
              ]}
              data={filteredAppointments.map((appointment) => ({
                ...appointment,
                hostLabel: appointment.hostName ?? appointment.hostEmployeeId ?? "General",
                scheduledAt: formatSchoolDateTime(appointment.scheduledAt, timezone) ?? appointment.scheduledAt,
              }))}
              emptyTitle="No appointments"
              emptyDescription="Front-office appointments are recorded separately from visitor check-in."
              renderRowActions={(appointment) =>
                appointment.status === "REQUESTED" ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          `/api/v1/school/front-office/appointments/${appointment.id}`,
                          "PATCH",
                          { status: "CONFIRMED" },
                          "Appointment confirmed.",
                        )
                      }
                    >
                      Confirm
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          `/api/v1/school/front-office/appointments/${appointment.id}`,
                          "PATCH",
                          { status: "CANCELLED", reason: "Cancelled by front office." },
                          "Appointment cancelled.",
                        )
                      }
                    >
                      Cancel
                    </Button>
                  </div>
                ) : appointment.status === "CONFIRMED" ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          `/api/v1/school/front-office/appointments/${appointment.id}`,
                          "PATCH",
                          { status: "COMPLETED" },
                          "Appointment completed.",
                        )
                      }
                    >
                      Complete
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          `/api/v1/school/front-office/appointments/${appointment.id}`,
                          "PATCH",
                          { status: "NO_SHOW", reason: "Visitor did not attend the confirmed appointment." },
                          "Appointment marked no show.",
                        )
                      }
                    >
                      No show
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          `/api/v1/school/front-office/appointments/${appointment.id}`,
                          "PATCH",
                          { status: "CANCELLED", reason: "Cancelled by front office." },
                          "Appointment cancelled.",
                        )
                      }
                    >
                      Cancel
                    </Button>
                  </div>
                ) : null
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Schedule an appointment</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-3"
              onSubmit={(event) =>
                void submit(
                  event,
                  "/api/v1/school/front-office/appointments",
                  "POST",
                  (form) => ({
                    visitorName: form.get("visitorName"),
                    contactPhone: form.get("contactPhone") || undefined,
                    hostEmployeeId: form.get("hostEmployeeId") || undefined,
                    purpose: form.get("purpose"),
                    scheduledAt: schoolDateTime(form.get("scheduledAt"), "appointment time"),
                    idempotencyKey: key(),
                  }),
                  "Appointment scheduled.",
                )
              }
            >
              <Input name="visitorName" required placeholder="Visitor name" aria-label="Appointment visitor" />
              <Input name="contactPhone" placeholder="Contact phone (optional)" aria-label="Appointment contact" />
              <Input name="hostEmployeeId" placeholder="Host employee ID (optional)" aria-label="Appointment host" />
              <Input name="purpose" required placeholder="Purpose" aria-label="Appointment purpose" />
              <Input name="scheduledAt" type="datetime-local" required aria-label="Appointment time" />
              <Button type="submit" disabled={busy}>
                Schedule appointment
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Student pickup release desk</CardTitle>
          <p className="text-sm text-muted-foreground">
            Requests are initiated by a linked, verified guardian. Staff must check the pickup person in person. Guardian authorization must remain active at release time.
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <DataTable
            columns={[
              { accessorKey: "studentLabel", header: "Student" },
              { accessorKey: "guardianLabel", header: "Authorized guardian" },
              { accessorKey: "pickupPersonName", header: "Pickup person" },
              { accessorKey: "reason", header: "Reason" },
              { accessorKey: "consentFormatted", header: "Guardian confirmed" },
              { accessorKey: "authLabel", header: "Guardian status" },
              { accessorKey: "status", header: "Status" },
            ]}
            data={data.pickupReleases.map((p) => ({
              ...p,
              studentLabel: p.studentName
                ? `${p.studentName}${p.admissionNumber ? ` (${p.admissionNumber})` : ""}`
                : p.studentId,
              guardianLabel: p.guardianName
                ? `${p.guardianName}${p.relationshipType ? ` (${p.relationshipType})` : ""}`
                : "Verified Guardian",
              consentFormatted: formatSchoolDateTime(p.guardianConsentAt, timezone) ?? p.guardianConsentAt,
              authLabel: p.authorizationValid === false ? "REVOKED — HOLD" : "VALID",
            }))}
            emptyTitle="No pickup requests"
            emptyDescription="Guardian requests appear here after authenticated consent."
            renderRowActions={(pickup) =>
              pickup.status === "REQUESTED" ? (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={busy || pickup.authorizationValid === false}
                    onClick={() =>
                      void action(
                        `/api/v1/school/front-office/pickup-releases/${pickup.id}/release`,
                        "POST",
                        { identityVerified: true, idempotencyKey: key() },
                        "Student release recorded after identity verification.",
                      )
                    }
                  >
                    Verify and release
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void action(
                        `/api/v1/school/front-office/pickup-releases/${pickup.id}/decision`,
                        "PATCH",
                        {
                          decision: "REJECT",
                          reason:
                            pickup.authorizationValid === false
                              ? "Guardian pickup authorization is revoked or inactive."
                              : "Pickup identity or school requirements could not be verified.",
                        },
                        "Pickup request rejected.",
                      )
                    }
                  >
                    Reject
                  </Button>
                </div>
              ) : null
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Hostel gate passes (Security gate reference)</CardTitle>
          <p className="text-sm text-muted-foreground">
            Read-only gate summary of approved/checked-out hostel passes. Gate release actions remain restricted to authorized hostel wardens on{" "}
            <Link href="/portal/hostel/gate-passes" className="underline">
              Hostel Gate Passes
            </Link>
            .
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <DataTable
            columns={[
              { accessorKey: "passNumber", header: "Pass #" },
              { accessorKey: "studentLabel", header: "Resident student" },
              { accessorKey: "pickupPersonName", header: "Authorized pickup person" },
              { accessorKey: "purpose", header: "Purpose" },
              { accessorKey: "validUntilFormatted", header: "Valid until" },
              { accessorKey: "statusLabel", header: "Status" },
            ]}
            data={hostelPasses.map((gp) => ({
              ...gp,
              studentLabel: gp.studentName
                ? `${gp.studentName}${gp.admissionNumber ? ` (${gp.admissionNumber})` : ""}`
                : gp.passNumber,
              validUntilFormatted: formatSchoolDateTime(gp.validUntil, timezone) ?? gp.validUntil,
              statusLabel: gp.passExpired ? "EXPIRED" : gp.status,
            }))}
            emptyTitle="No active hostel gate passes"
            emptyDescription="Warden-approved hostel passes appear here for gate verification."
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Lost and found</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <DataTable
              columns={[
                { accessorKey: "reference", header: "Record" },
                { accessorKey: "description", header: "Item description" },
                { accessorKey: "storageLocation", header: "Stored at" },
                { accessorKey: "foundAt", header: "Found" },
                { accessorKey: "claimNotes", header: "Claim details" },
                { accessorKey: "status", header: "Status" },
              ]}
              data={data.lostFound.map((item) => ({
                ...item,
                foundAt: formatSchoolDateTime(item.foundAt, timezone) ?? item.foundAt,
              }))}
              emptyTitle="No found property"
              emptyDescription="Keep belongings in secure school storage and verify the claimant against private details."
              renderRowActions={(item) =>
                item.status === "FOUND" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      const notes = window.prompt("Record private claimant verification details.");
                      if (notes?.trim()) {
                        void action(
                          `/api/v1/school/front-office/lost-found/${item.id}/claim`,
                          "POST",
                          { claimNotes: notes.trim() },
                          "Claim request recorded for staff review.",
                        );
                      }
                    }}
                  >
                    Record claim
                  </Button>
                ) : item.status === "CLAIM_REQUESTED" ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          `/api/v1/school/front-office/lost-found/${item.id}/decision`,
                          "PATCH",
                          { decision: "RETURN", reason: "Claimant identity and item ownership were verified." },
                          "Property return recorded.",
                        )
                      }
                    >
                      Verify and return
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void action(
                          `/api/v1/school/front-office/lost-found/${item.id}/decision`,
                          "PATCH",
                          { decision: "REJECT", reason: "Claim did not meet verification requirements." },
                          "Claim rejected.",
                        )
                      }
                    >
                      Reject claim
                    </Button>
                  </div>
                ) : null
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Record found property</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-3"
              onSubmit={(event) =>
                void submit(
                  event,
                  "/api/v1/school/front-office/lost-found",
                  "POST",
                  (form) => ({
                    description: form.get("description"),
                    storageLocation: form.get("storageLocation"),
                    foundAt: schoolDateTime(form.get("foundAt"), "found date and time"),
                    idempotencyKey: key(),
                  }),
                  "Found property recorded.",
                )
              }
            >
              <Input name="description" required placeholder="Description, omit sensitive identity details" aria-label="Found item description" />
              <Input name="storageLocation" required placeholder="Secure storage location" aria-label="Storage location" />
              <Input name="foundAt" type="datetime-local" required aria-label="Found date and time" />
              <Button type="submit" disabled={busy}>
                Record property
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
