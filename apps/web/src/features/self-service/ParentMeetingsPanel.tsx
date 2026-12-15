"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { usePortalLocale } from "./PortalLocaleProvider";

type Child = { id: string; name: string; admissionNumber: string };
type MeetingSlot = {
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

function formatTime(value: string, locale: string) {
  return new Date(value).toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function ParentMeetingsPanel() {
  const { t, locale } = usePortalLocale();
  const [overview, setOverview] = useState<MeetingOverview>({
    children: [],
    slots: [],
    bookings: [],
  });
  const [studentId, setStudentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const result = await portalApi.get<MeetingOverview>(
      "/api/v1/school/self-service/parent/meetings",
      {
        signal,
      },
    );
    setOverview(result);
    setStudentId((current) =>
      result.children.some((child) => child.id === current)
        ? current
        : (result.children[0]?.id ?? ""),
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? t(cause.message) : t("Meetings could not be loaded."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  async function book(slot: MeetingSlot) {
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
      setError(cause instanceof Error ? t(cause.message) : t("The booking could not be cancelled."));
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>{t("Parent-teacher meetings")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {overview.children.length > 0 ? (
            <label className="grid max-w-md gap-1 text-sm">
              {t("Child")}
              <select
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
              {t(error)}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-primary text-sm">
              {t(notice)}
            </p>
          ) : null}
          {!loading && overview.children.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {t("No verified child relationship currently allows academic access.")}
            </p>
          ) : null}
          {!loading && overview.children.length > 0 && overview.slots.length === 0 ? (
            <p className="text-muted-foreground text-sm">
            {t("There are no available meeting slots open for booking.")}
            </p>
          ) : null}
          <ul className="divide-border divide-y">
            {overview.slots.map((slot) => (
              <li key={slot.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                <div className="space-y-1">
                  <p className="font-medium">{slot.title}</p>
                  <p className="text-muted-foreground text-sm">
                    {slot.teacherName} · {formatTime(slot.startTime, locale)}–
                    {new Date(slot.endTime).toLocaleTimeString(locale, { timeStyle: "short" })}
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
                  disabled={!studentId || submittingId !== null}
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
          <CardTitle>{t("Your meeting requests")}</CardTitle>
        </CardHeader>
        <CardContent>
          {!loading && overview.bookings.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("No meeting requests from this account.")}</p>
          ) : null}
          <ul className="divide-border divide-y">
            {overview.bookings.map((booking) => {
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
                      {booking.teacherName} · {formatTime(booking.startTime, locale)} ·{" "}
                      {t(booking.status.replaceAll("_", " "))}
                    </p>
                    {booking.location ? (
                      <p className="text-muted-foreground text-sm">{booking.location}</p>
                    ) : null}
                  </div>
                  {booking.canCancel ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submittingId !== null}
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
