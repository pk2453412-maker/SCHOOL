"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, CalendarPlus } from "lucide-react";
import { ParentHostelConsent } from "./ParentHostelConsent";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../ParentContextProvider";
import { formatParentDate } from "../parent-portal-config";
import {
  ParentEmptyState,
  ParentErrorState,
  ParentPageHeader,
  ParentSection,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "../ParentPrimitives";

type HostelPayload = {
  studentId: string;
  hostel: {
    available: boolean;
    allocationId: string;
    hostelName: string;
    buildingName: string | null;
    roomNumber: string;
    bedCode: string;
    leaveRequests: Array<{
      id: string;
      destination: string;
      reason: string;
      departureAt: string;
      returnBy: string;
      status: string;
      decisionReason: string | null;
    }>;
    attendanceSummary?: Array<{ date: string; session: string; status: string }>;
    messMenu?: Array<{ id: string; title: string; date: string | null; meal: string | null; items: string | null }>;
    hostelNotices?: Array<{ id: string; title: string; createdAt: string; priority: string }>;
  } | null;
};

export function ParentHostelView() {
  const { t, locale } = useParentT();
  const { activeChild } = useParentContext();
  const [data, setData] = useState<HostelPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [destination, setDestination] = useState("");
  const [reason, setReason] = useState("");
  const [departureAt, setDepartureAt] = useState("");
  const [returnBy, setReturnBy] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => setReloadTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (!activeChild) {
      void Promise.resolve().then(() => {
        if (signal.aborted) return;
        setData(null);
        setLoading(false);
        setError(false);
      });
      return () => controller.abort();
    }

    void Promise.resolve().then(() => {
      if (signal.aborted) return;
      setLoading(true);
      setError(false);
      setFeedback(null);
      portalApi
        .get<HostelPayload>(
          `/api/v1/school/self-service/parent/transport-hostel?studentId=${encodeURIComponent(activeChild.id)}`,
          { signal },
        )
        .then((payload) => {
          if (!signal.aborted) {
            setData(payload);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!signal.aborted) {
            setData(null);
            setError(true);
            setLoading(false);
          }
        });
    });

    return () => controller.abort();
  }, [activeChild, reloadTick]);

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild || submitting) return;
    if (!destination.trim() || !reason.trim() || !departureAt || !returnBy) {
      setFeedback({ kind: "err", text: "Please fill in destination, reason, departure, and return date/time." });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await portalApi.post("/api/v1/school/self-service/parent/hostel/leave", {
        studentId: activeChild.id,
        destination: destination.trim(),
        reason: reason.trim(),
        departureAt: new Date(departureAt).toISOString(),
        returnBy: new Date(returnBy).toISOString(),
      });
      setDestination("");
      setReason("");
      setDepartureAt("");
      setReturnBy("");
      setFeedback({ kind: "ok", text: "Hostel leave request submitted for warden approval." });
      setReloadTick((n) => n + 1);
    } catch (cause) {
      setFeedback({
        kind: "err",
        text: cause instanceof Error ? cause.message : "Could not submit hostel leave request.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const hostel = data?.hostel ?? null;

  return (
    <div className="max-w-4xl space-y-5">
      <ParentPageHeader
        title={t("Hostel")}
        subtitle={activeChild ? `Accommodation details and leave requests for ${activeChild.name}.` : "Hostel information."}
      />

      {loading ? (
        <ParentSection title="Accommodation">
          <ParentSkeleton rows={4} />
        </ParentSection>
      ) : error ? (
        <ParentSection title="Accommodation">
          <ParentErrorState message="Could not load hostel information." onRetry={retry} />
        </ParentSection>
      ) : !hostel ? (
        <ParentSection title="Accommodation">
          <ParentEmptyState
            title="No hostel assignment"
            description="This child is not currently assigned to school hostel accommodation."
          />
        </ParentSection>
      ) : (
        <div className="space-y-5">
          <ParentSection title={hostel.hostelName} meta={hostel.buildingName ?? undefined}>
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-muted-foreground">Hostel</dt>
                  <dd className="font-medium text-foreground">{hostel.hostelName}</dd>
                </div>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Room</dt>
                <dd className="tabular-nums font-medium text-foreground">{hostel.roomNumber}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Bed</dt>
                <dd className="tabular-nums font-medium text-foreground">{hostel.bedCode}</dd>
              </div>
            </dl>
          </ParentSection>

          <ParentSection title="Submit Hostel Leave / Outing Request">
            <form onSubmit={(e) => void handleSubmitLeave(e)} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Destination"
                aria-label="Destination"
                className="min-h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
              />
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for leave"
                aria-label="Reason"
                className="min-h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
              />
              <label className="space-y-1 text-xs text-muted-foreground">
                Departure
                <input
                  type="datetime-local"
                  value={departureAt}
                  onChange={(e) => setDepartureAt(e.target.value)}
                  className="mt-0.5 block min-h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs text-muted-foreground">
                Return by
                <input
                  type="datetime-local"
                  value={returnBy}
                  onChange={(e) => setReturnBy(e.target.value)}
                  className="mt-0.5 block min-h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </label>
              {feedback ? (
                <p
                  role={feedback.kind === "err" ? "alert" : "status"}
                  className={`text-xs font-medium sm:col-span-2 ${
                    feedback.kind === "err" ? "text-[var(--destructive)]" : "text-[var(--success)]"
                  }`}
                >
                  {feedback.text}
                </p>
              ) : null}
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  <CalendarPlus className="size-3.5" aria-hidden="true" />
                  {submitting ? "Submitting…" : "Submit leave request"}
                </button>
              </div>
            </form>
          </ParentSection>

          {activeChild && <ParentHostelConsent key={activeChild.id} studentId={activeChild.id} onChanged={retry} />}

          <ParentSection title="Leave Request History" meta={`${hostel.leaveRequests.length} requests`}>
            {hostel.leaveRequests.length === 0 ? (
              <ParentEmptyState title="No hostel leave requests yet" />
            ) : (
              <ul className="divide-y divide-border">
                {hostel.leaveRequests.map((req) => (
                  <li key={req.id} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-foreground">{req.destination}</p>
                      <p className="text-xs text-muted-foreground">{req.reason}</p>
                      <p className="tabular-nums text-[11px] text-muted-foreground">
                        {formatParentDate(req.departureAt, locale)} – {formatParentDate(req.returnBy, locale)}
                      </p>
                      {req.decisionReason ? (
                        <p className="text-xs text-foreground">Warden note: {req.decisionReason}</p>
                      ) : null}
                    </div>
                    <ParentStatusIndicator
                      label={req.status.replace(/_/g, " ")}
                      tone={req.status === "APPROVED" ? "success" : req.status === "REJECTED" ? "error" : "warning"}
                    />
                  </li>
                ))}
              </ul>
            )}
          </ParentSection>

          {hostel.attendanceSummary && hostel.attendanceSummary.length > 0 ? (
            <ParentSection title="Recent Hostel Attendance" meta={`${hostel.attendanceSummary.length} sessions`}>
              <ul className="divide-y divide-border">
                {hostel.attendanceSummary.slice(0, 7).map((obs, idx) => (
                  <li key={`${obs.date}-${obs.session}-${idx}`} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                    <span className="tabular-nums text-foreground">
                      {formatParentDate(obs.date, locale)} · {obs.session}
                    </span>
                    <ParentStatusIndicator
                      label={obs.status.replace(/_/g, " ")}
                      tone={obs.status === "PRESENT" ? "success" : obs.status === "ABSENT" ? "error" : "neutral"}
                    />
                  </li>
                ))}
              </ul>
            </ParentSection>
          ) : null}

          {hostel.messMenu && hostel.messMenu.length > 0 ? (
            <ParentSection title="Hostel Mess Menu">
              <ul className="divide-y divide-border">
                {hostel.messMenu.map((m) => (
                  <li key={m.id} className="py-2.5 first:pt-0 last:pb-0 text-sm">
                    <p className="font-medium text-foreground">
                      {m.meal ?? m.title} {m.date ? `· ${formatParentDate(m.date, locale)}` : ""}
                    </p>
                    {m.items ? <p className="text-xs text-muted-foreground">{m.items}</p> : null}
                  </li>
                ))}
              </ul>
            </ParentSection>
          ) : null}
        </div>
      )}
    </div>
  );
}
