"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { useParentContext } from "../parent-portal/ParentContextProvider";
import { childMeetings, meetingTimes } from "@arclivo/portal-core";
import { usePortalLocale } from "./PortalLocaleProvider";

type Child = { id: string; name: string; admissionNumber: string };
type MeetingSlot = {
  meetingId: string;
  id: string;
  title: string;
  description: string | null;
  meetingDate: string;
  location: string | null;
  teacherName: string;
  startTime: string;
  endTime: string;
};
type MeetingBooking = MeetingSlot & {
  id: string;
  studentId: string;
  status: string;
  createdAt: string;
  canCancel: boolean;
};
type MeetingOverview = { children: Child[]; slots: MeetingSlot[]; bookings: MeetingBooking[] };

export function SelectedChildMeetings() {
  const { activeChild, parentContext } = useParentContext();
  if (!activeChild?.permissions.academics)
    return <p>Meetings require academic access for this child.</p>;
  return (
    <ParentMeetingsPanel
      key={activeChild.id}
      childId={activeChild.id}
      zone={parentContext?.schoolTimezone}
    />
  );
}

export function ParentMeetingsPanel({
  childId,
  zone = "Asia/Kolkata",
}: { childId?: string; zone?: string } = {}) {
  const { t, locale } = usePortalLocale();
  const [overview, setOverview] = useState<MeetingOverview>({
    children: [],
    slots: [],
    bookings: [],
  });
  const [studentId, setStudentId] = useState("");
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const result = await portalApi.get<MeetingOverview>(
        "/api/v1/school/self-service/parent/meetings",
        {
          signal,
        },
      );
      if (signal?.aborted) return;
      setOverview(result);
      setStudentId((current) =>
        childId
          ? result.children.some((c) => c.id === childId)
            ? childId
            : ""
          : result.children.some((child) => child.id === current)
            ? current
            : (result.children[0]?.id ?? ""),
      );
    },
    [childId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve()
      .then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? t(cause.message) : t("Meetings could not be loaded."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load, t, retry]);

  const { slots, bookings, alternatives } = childMeetings(
    overview.slots,
    overview.bookings,
    studentId,
  );
  async function move(booking: MeetingBooking, slotId: string) {
    if (loading || submittingId || !alternatives(booking).some((s) => s.id === slotId)) return;
    setSubmittingId(slotId);
    setError(null);
    setNotice(null);
    try {
      await portalApi.patch(
        "/api/v1/school/self-service/parent/meetings/" + encodeURIComponent(booking.id),
        { action: "RESCHEDULE", slotId },
      );
      setNotice(t("New time requested. Awaiting school confirmation."));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Could not reschedule."));
    } finally {
      setSubmittingId(null);
    }
  }

  async function book(slot: MeetingSlot) {
    if (submittingId || !studentId || loading) return;
    setSubmittingId(slot.id);
    setError(null);
    setNotice(null);
    try {
      await portalApi.post("/api/v1/school/self-service/parent/meetings", {
        studentId,
        slotId: slot.id,
      });
      setNotice(t("Meeting request sent. The school will confirm the booking."));
      await load();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? t(cause.message) : t("The meeting could not be booked."));
    } finally {
      setSubmittingId(null);
    }
  }

  async function cancel(booking: MeetingBooking) {
    if (submittingId || booking.studentId !== studentId || loading) return;
    setSubmittingId(booking.id);
    setError(null);
    setNotice(null);
    try {
      await portalApi.patch(
        "/api/v1/school/self-service/parent/meetings/" + encodeURIComponent(booking.id),
        { status: "CANCELLED_BY_PARENT" },
      );
      setNotice(t("Meeting booking cancelled."));
      await load();
    } catch (cause: unknown) {
      setError(
        cause instanceof Error ? t(cause.message) : t("The booking could not be cancelled."),
      );
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="parent-meetings space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>
            {t("Available appointments")} · {slots.length} · {zone}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!childId && overview.children.length > 0 ? (
            <label className="grid max-w-md gap-1 text-sm">
              {t("Child")}
              <select
                disabled={!!submittingId}
                aria-label="Meeting child"
                value={studentId}
                onChange={(event) => setStudentId(event.currentTarget.value)}
                className="border-input bg-background min-h-10 rounded-md border px-3"
              >
                {overview.children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name} · {child.admissionNumber}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {loading ? (
            <p role="status" className="text-muted-foreground text-sm">
              {t("Loading available meetings…")}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {t(error)}{" "}
              <button
                type="button"
                className="underline"
                disabled={!!submittingId}
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  setRetry((r) => r + 1);
                }}
              >
                {t("Refresh meetings")}
              </button>
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-primary text-sm">
              {t(notice)}
            </p>
          ) : null}
          {!loading && !error && !studentId ? (
            <p className="text-muted-foreground text-sm">
              {t("No verified child relationship currently allows academic access.")}
            </p>
          ) : null}
          {!loading && !error && studentId && slots.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("There are no available meeting slots open for booking.")}
            </p>
          ) : null}
          <ul className="divide-border divide-y">
            {slots.map((slot) => (
              <li key={slot.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                <div className="space-y-1">
                  <p className="font-medium">{slot.title}</p>
                  <p className="text-muted-foreground text-sm">
                    {slot.teacherName} · {meetingTimes(slot.startTime, slot.endTime, zone, locale)}
                  </p>
                  {slot.location ? (
                    <p className="text-muted-foreground text-sm">{slot.location}</p>
                  ) : null}
                  {slot.description ? (
                    <p className="text-muted-foreground text-sm">{slot.description}</p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  disabled={loading || !studentId || submittingId !== null}
                  onClick={() => void book(slot)}
                >
                  {submittingId === slot.id ? t("Booking…") : t("Request this time")}
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {t("Your meeting requests")} · {bookings.length}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!loading && !error && !!studentId && bookings.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("No requests for this child.")}</p>
          ) : null}
          <ul className="divide-border divide-y">
            {bookings.map((booking) => {
              const child = overview.children.find((item) => item.id === booking.studentId);
              return (
                <li
                  key={booking.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-4"
                >
                  <div className="space-y-1">
                    <p className="font-medium">
                      {booking.title} · {child?.name ?? "Child"}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {booking.teacherName} ·{" "}
                      {meetingTimes(booking.startTime, booking.endTime, zone, locale)} ·{" "}
                      {t(booking.status.replaceAll("_", " "))}
                    </p>
                    {booking.location ? (
                      <p className="text-muted-foreground text-sm">{booking.location}</p>
                    ) : null}
                  </div>
                  {booking.canCancel && alternatives(booking).length > 0 ? (
                    <details className="w-full text-sm">
                      <summary className="text-primary cursor-pointer font-medium">
                        {t("Reschedule")}
                      </summary>
                      {alternatives(booking).map((slot) => (
                        <div
                          className="flex flex-wrap items-center justify-between gap-2 border-b py-3"
                          key={slot.id}
                        >
                          <span>
                            {slot.teacherName} ·{" "}
                            {meetingTimes(slot.startTime, slot.endTime, zone, locale)}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            disabled={!!submittingId}
                            onClick={() => void move(booking, slot.id)}
                          >
                            {t("Request new time")}
                          </Button>
                        </div>
                      ))}
                    </details>
                  ) : null}
                  {booking.canCancel ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loading || submittingId !== null}
                      onClick={() => void cancel(booking)}
                    >
                      {submittingId === booking.id ? t("Cancelling…") : t("Cancel booking")}
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
