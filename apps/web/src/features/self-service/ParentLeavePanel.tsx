"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { portalApi } from "@arclivo/api-client";
import { canWithdrawLeave, parentLeaveError, studentSchoolDate } from "@arclivo/portal-core";
import { useParentContext } from "@/features/parent-portal/ParentContextProvider";
import {
  ParentSection,
  ParentEmptyState,
  ParentErrorState,
  ParentSkeleton,
  ParentStatusIndicator,
  useParentT,
} from "@/features/parent-portal/ParentPrimitives";
import { formatParentDate } from "@/features/parent-portal/parent-portal-config";
import { Button } from "@arclivo/ui/components/button";

type Child = { id: string; name: string; admissionNumber: string };
type LeaveType = { id: string; name: string; allowHalfDay: boolean };
type Application = {
  id: string;
  student: { id: string; name: string } | null;
  leaveType: string;
  startDate: string;
  endDate: string;
  calculatedDays: number;
  status: string;
  reason: string;
  schoolResponse?: string | null;
  unitDuration?: string;
};

type LeaveOverview = { children: Child[]; leaveTypes: LeaveType[]; applications: Application[] };

const endpoint = "/api/v1/school/self-service/parent/leave";

export function ParentLeavePanel() {
  const { activeChild, parentContext } = useParentContext();
  if (!activeChild?.permissions.attendance)
    return <ParentEmptyState title="Leave access unavailable" />;
  return (
    <LeaveRequests
      key={activeChild.id}
      id={activeChild.id}
      name={activeChild.name}
      today={studentSchoolDate(new Date(), parentContext?.schoolTimezone)}
    />
  );
}

function LeaveRequests({ id, name, today }: { id: string; name: string; today: string }) {
  const { t, locale } = useParentT();
  const [overview, setOverview] = useState<LeaveOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [type, setType] = useState("");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [duration, setDuration] = useState("FULL_DAY");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [withdraw, setWithdraw] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    portalApi
      .get<LeaveOverview>(endpoint + "?studentId=" + encodeURIComponent(id), {
        signal: controller.signal,
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          setOverview(data);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [id, reload]);
  const category =
    overview?.leaveTypes.find((option) => option.id === type) ?? overview?.leaveTypes[0];
  const half = Boolean(category?.allowHalfDay && start === end);
  const history = overview?.applications.filter((item) => item.student?.id === id) ?? [];
  const pending = history.filter((item) => canWithdrawLeave(item.status));
  const rows = pendingOnly ? pending : history;
  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (lock.current || !overview) return;
    const applicationId = event ? null : withdraw;
    if (!event && !applicationId) return;
    const unitDuration = half ? duration : "FULL_DAY";
    if (event) {
      const error = parentLeaveError(start, end, unitDuration, reason, half);
      if (!category || error) {
        setMessage({ error: true, text: error ?? "Select a leave type." });
        return;
      }
    }
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      if (applicationId) {
        await portalApi.patch(endpoint, { studentId: id, applicationId, action: "WITHDRAW" });
        setMessage({ error: false, text: "Leave request withdrawn." });
      } else {
        await portalApi.post(endpoint, {
          studentId: id,
          leaveTypeId: category!.id,
          startDate: start,
          endDate: end,
          unitDuration,
          generalReason: reason.trim(),
          handoverNotes: notes.trim(),
        });
        setReason("");
        setNotes("");
        setDuration("FULL_DAY");
        setMessage({ error: false, text: "Leave request submitted." });
      }
      setOverview(null);
      setReload((n) => n + 1);
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not update the request.",
      });
    } finally {
      lock.current = false;
      setBusy(false);
      setWithdraw(null);
    }
  }

  return (
    <div className="space-y-4">
      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={
            message.error
              ? "text-destructive text-sm"
              : "bg-accent text-accent-foreground rounded-lg p-3 text-sm"
          }
        >
          {t(message.text)}
        </p>
      )}
      {failed ? (
        <ParentErrorState
          message={t("Could not refresh leave requests.")}
          onRetry={() => {
            setFailed(false);
            setReload((n) => n + 1);
          }}
        />
      ) : !overview ? (
        <ParentSkeleton rows={5} />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <ParentSection title={t("New Leave Request")} meta={name}>
            {!category ? (
              <ParentEmptyState title={t("No student leave types are configured.")} />
            ) : (
              <form className="parent-leave-form grid min-w-0 gap-4 text-sm" onSubmit={save}>
                <label>
                  {t("Leave Type")}
                  <select
                    value={category.id}
                    onChange={(e) => {
                      setType(e.target.value);
                      setDuration("FULL_DAY");
                    }}
                  >
                    {overview.leaveTypes.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                  <label>
                    {t("Start date")}
                    <input
                      type="date"
                      required
                      value={start}
                      onChange={(e) => {
                        const next = e.target.value;
                        setStart(next);
                        if (next > end || duration !== "FULL_DAY") setEnd(next);
                      }}
                    />
                  </label>
                  <label>
                    {t("End date")}
                    <input
                      type="date"
                      required
                      min={start}
                      value={end}
                      onChange={(e) => {
                        setEnd(e.target.value);
                        if (start !== e.target.value) setDuration("FULL_DAY");
                      }}
                    />
                  </label>
                </div>
                {half && (
                  <label>
                    {t("Duration")}
                    <select value={duration} onChange={(e) => setDuration(e.target.value)}>
                      <option value="FULL_DAY">{t("Full Day")}</option>
                      <option value="FIRST_HALF">{t("First Half")}</option>
                      <option value="SECOND_HALF">{t("Second Half")}</option>
                    </select>
                  </label>
                )}
                <label>
                  {t("Reason")}
                  <textarea
                    required
                    minLength={2}
                    maxLength={500}
                    value={reason}
                    rows={3}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <label>
                  {t("Handover notes (optional)")}
                  <textarea
                    maxLength={400}
                    value={notes}
                    rows={2}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
                <Button type="submit" disabled={busy}>
                  {t(busy ? "Please wait…" : "Submit Leave")}
                </Button>
              </form>
            )}
          </ParentSection>
          <ParentSection title={t("Request History")}>
            <div className="parent-academic-tabs">
              <button
                type="button"
                aria-pressed={!pendingOnly}
                onClick={() => setPendingOnly(false)}
              >
                {t("All")} <span>{history.length}</span>
              </button>
              <button type="button" aria-pressed={pendingOnly} onClick={() => setPendingOnly(true)}>
                {t("Pending")} <span>{pending.length}</span>
              </button>
            </div>
            {!rows.length ? (
              <ParentEmptyState title={t("No leave requests")} />
            ) : (
              <ul className="divide-border divide-y">
                {rows.map((item) => (
                  <li className="space-y-2 py-4 text-sm" key={item.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{item.leaveType}</strong>
                      <ParentStatusIndicator
                        label={t(item.status.replaceAll("_", " "))}
                        tone={
                          item.status === "APPROVED"
                            ? "success"
                            : item.status === "REJECTED"
                              ? "error"
                              : canWithdrawLeave(item.status)
                                ? "warning"
                                : "neutral"
                        }
                      />
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {formatParentDate(item.startDate, locale)} –{" "}
                      {formatParentDate(item.endDate, locale)} · {item.calculatedDays} {t("days")}
                    </p>
                    <p className="break-words">{item.reason}</p>
                    {item.schoolResponse && (
                      <p className="bg-muted rounded-lg p-2">
                        {t("School note")} · {item.schoolResponse}
                      </p>
                    )}
                    {canWithdrawLeave(item.status) &&
                      (withdraw === item.id ? (
                        <div className="flex flex-wrap items-center gap-3">
                          <Button type="button" disabled={busy} onClick={() => void save()}>
                            {t("Confirm withdrawal")}
                          </Button>
                          <button type="button" disabled={busy} onClick={() => setWithdraw(null)}>
                            {t("Keep request")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          className="text-primary min-h-10 font-medium underline"
                          onClick={() => setWithdraw(item.id)}
                        >
                          {t("Withdraw")}
                        </button>
                      ))}
                  </li>
                ))}
              </ul>
            )}
          </ParentSection>
        </div>
      )}
    </div>
  );
}
