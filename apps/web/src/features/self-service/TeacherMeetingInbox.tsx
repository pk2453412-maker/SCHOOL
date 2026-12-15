"use client";

import { useCallback, useEffect, useState } from "react";
import { portalApi } from "@arclivo/api-client";
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea } from "@arclivo/ui";
import { usePortalLocale } from "./PortalLocaleProvider";

type Booking = { id: string; status: string; title: string; description: string | null; meetingDate: string; location: string | null; startTime: string; endTime: string; createdAt: string; studentName: string; admissionNumber: string; guardianName: string; teacherNotes: string | null; guardianNotes: string | null };
type Inbox = { bookings: Booking[] };
export function TeacherMeetingInbox() {
  const { t, locale } = usePortalLocale();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const load = useCallback(async (signal?: AbortSignal) => {
    const data = await portalApi.get<Inbox>("/api/v1/school/self-service/teacher/meetings", { signal });
    setBookings(data.bookings);
    setNotes(Object.fromEntries(data.bookings.map((booking) => [booking.id, booking.teacherNotes ?? ""])));
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve()
      .then(() => load(controller.signal))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "Meeting inbox could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    const firstTick = window.setTimeout(() => setNow(Date.now()), 0);
    return () => { window.clearInterval(timer); window.clearTimeout(firstTick); };
  }, []);
  async function update(booking: Booking, status: "CONFIRMED" | "CANCELLED_BY_TEACHER" | "COMPLETED" | "NO_SHOW") {
    setBusy(booking.id); setError(null); setNotice(null);
    try {
      await portalApi.patch("/api/v1/school/self-service/teacher/meetings", { bookingId: booking.id, status, notes: notes[booking.id]?.trim() ?? "" });
      setNotice("Meeting request updated."); await load();
    } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : "Meeting request could not be updated."); }
    finally { setBusy(null); }
  }
  if (loading) return <p role="status" className="text-muted-foreground py-8 text-sm">{t("Loading meeting inbox…")}</p>;
  return <section className="space-y-4" aria-labelledby="teacher-meetings-title">
    <header><h1 id="teacher-meetings-title" className="text-2xl font-semibold">{t("Parent meeting inbox")}</h1><p className="text-muted-foreground text-sm">{t("Confirm upcoming bookings and record meeting outcomes.")}</p></header>
    {error ? <p role="alert" className="text-destructive text-sm">{error}</p> : null}{notice ? <p role="status" className="text-primary text-sm">{notice}</p> : null}
    {bookings.length === 0 ? <Card><CardContent className="text-muted-foreground py-8">{t("No parent meeting requests are assigned to your profile.")}</CardContent></Card> : bookings.map((booking) => {
      const start = new Date(booking.startTime); const end = new Date(booking.endTime);
      const upcoming = now !== null && start.getTime() > now; const elapsed = now !== null && end.getTime() <= now;
      return <Card key={booking.id}><CardHeader><div className="flex flex-wrap justify-between gap-2"><div><CardTitle className="text-base">{booking.title} · {booking.studentName}</CardTitle><p className="text-muted-foreground mt-1 text-sm">{booking.admissionNumber} · {t("Parent:")} {booking.guardianName}</p></div><span className="text-sm font-medium">{t(booking.status.replaceAll("_", " "))}</span></div></CardHeader><CardContent className="space-y-3"><p className="text-sm">{start.toLocaleString(locale)} – {end.toLocaleTimeString(locale, { timeStyle: "short" })}{booking.location ? ` · ${booking.location}` : ""}</p>{booking.description ? <p className="text-muted-foreground text-sm">{booking.description}</p> : null}{booking.guardianNotes ? <p className="rounded-md bg-muted p-3 text-sm"><span className="font-medium">{t("Parent note:")}</span> {booking.guardianNotes}</p> : null}
        {booking.status === "PENDING" || booking.status === "CONFIRMED" ? <label className="grid gap-1 text-sm">{t("Teacher notes")}<Textarea maxLength={1000} rows={2} value={notes[booking.id] ?? ""} disabled={busy === booking.id} onChange={(event) => setNotes((current) => ({ ...current, [booking.id]: event.currentTarget.value }))} /></label> : booking.teacherNotes ? <p className="text-muted-foreground text-sm">{t("Teacher notes")}: {booking.teacherNotes}</p> : null}
        <div className="flex flex-wrap gap-2">{booking.status === "PENDING" && upcoming ? <><Button type="button" disabled={busy !== null} onClick={() => void update(booking, "CONFIRMED")}>{t("Confirm")}</Button><Button type="button" variant="outline" disabled={busy !== null} onClick={() => void update(booking, "CANCELLED_BY_TEACHER")}>{t("Decline")}</Button></> : null}{booking.status === "CONFIRMED" && elapsed ? <><Button type="button" disabled={busy !== null} onClick={() => void update(booking, "COMPLETED")}>{t("Mark completed")}</Button><Button type="button" variant="outline" disabled={busy !== null} onClick={() => void update(booking, "NO_SHOW")}>{t("Mark no-show")}</Button></> : null}</div>
      </CardContent></Card>;
    })}
  </section>;
}
