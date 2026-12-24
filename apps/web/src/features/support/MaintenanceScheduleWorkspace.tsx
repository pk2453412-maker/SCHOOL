"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@arclivo/ui";

export interface MaintenanceScheduleView {
  id: string;
  title: string;
  description: string;
  affectedServices: string[];
  plannedStart: string;
  plannedEnd: string;
  expectedImpact: string;
  status: string;
  publicVisible: boolean;
  publishedAt: string | null;
}

export function MaintenanceScheduleWorkspace({ schedules, canPublish }: { schedules: MaintenanceScheduleView[]; canPublish: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const start = new Date(String(data.get("plannedStart") ?? ""));
    const end = new Date(String(data.get("plannedEnd") ?? ""));
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start >= end) {
      setFailed(true);
      setMessage("Choose a valid end time after the start time.");
      return;
    }
    setPending("create"); setMessage("");
    try {
      const response = await fetch("/api/v1/platform/maintenance", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: data.get("title"),
          description: data.get("description"),
          affectedServices: String(data.get("affectedServices") ?? "").split(",").map((value) => value.trim()).filter(Boolean),
          plannedStart: start.toISOString(),
          plannedEnd: end.toISOString(),
          expectedImpact: data.get("expectedImpact"),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setFailed(true); setMessage(result?.error?.message ?? "Unable to save the maintenance draft."); return; }
      form.reset();
      setFailed(false); setMessage("Maintenance draft saved. Publish it when the customer facing notice is ready.");
      router.refresh();
    } catch {
      setFailed(true); setMessage("The maintenance service is unavailable.");
    } finally { setPending(""); }
  }

  async function action(id: string, operation: "publish" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED") {
    setPending(`${id}:${operation}`); setMessage("");
    const endpoint = operation === "publish"
      ? `/api/v1/platform/maintenance/${encodeURIComponent(id)}/publish`
      : `/api/v1/platform/maintenance/${encodeURIComponent(id)}/status`;
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        ...(operation === "publish" ? {} : { body: JSON.stringify({ status: operation }) }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setFailed(true); setMessage(result?.error?.message ?? "Unable to update this maintenance schedule."); return; }
      setFailed(false); setMessage("Maintenance schedule updated."); router.refresh();
    } catch {
      setFailed(true); setMessage("The maintenance service is unavailable.");
    } finally { setPending(""); }
  }

  return <div className="space-y-5">
    <Card><CardHeader><CardTitle>Plan maintenance</CardTitle></CardHeader><CardContent>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={create}>
        <Label>Title<Input name="title" minLength={3} maxLength={200} required /></Label>
        <Label>Affected services (comma separated)<Input name="affectedServices" placeholder="school-erp, billing" required /></Label>
        <Label>Start (your local time)<Input name="plannedStart" type="datetime-local" required /></Label>
        <Label>End (your local time)<Input name="plannedEnd" type="datetime-local" required /></Label>
        <Label className="md:col-span-2">Customer impact<Input name="expectedImpact" minLength={3} maxLength={500} required /></Label>
        <Label className="md:col-span-2">Description<textarea name="description" minLength={10} maxLength={10000} rows={4} required className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Label>
        <div className="space-y-2 md:col-span-2"><Button type="submit" loading={pending === "create"}>Save maintenance draft</Button>{message ? <p role={failed ? "alert" : "status"} className={`text-sm ${failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-300"}`}>{message}</p> : null}</div>
      </form>
    </CardContent></Card>
    <section className="space-y-3" aria-label="Maintenance schedules">
      <h2 className="text-lg font-semibold">Schedule history</h2>
      {!schedules.length ? <Card><CardContent className="p-5 text-sm text-muted-foreground">No maintenance schedules have been recorded.</CardContent></Card> : schedules.map((schedule) => <Card key={schedule.id}>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3"><div><CardTitle>{schedule.title}</CardTitle><p className="mt-1 text-sm text-muted-foreground">{new Date(schedule.plannedStart).toLocaleString()} – {new Date(schedule.plannedEnd).toLocaleString()}</p></div><div className="flex gap-2"><Badge variant={schedule.status === "COMPLETED" ? "success" : schedule.status === "CANCELLED" ? "secondary" : "outline"}>{schedule.status.replaceAll("_", " ")}</Badge><Badge variant={schedule.publicVisible ? "success" : "secondary"}>{schedule.publicVisible ? "Public" : "Draft"}</Badge></div></CardHeader>
        <CardContent className="space-y-3"><p className="text-sm">{schedule.description}</p><p className="text-sm text-muted-foreground">Impact: {schedule.expectedImpact}</p><p className="text-xs text-muted-foreground">Services: {schedule.affectedServices.join(", ")}</p>
          <div className="flex flex-wrap gap-2">
            {canPublish && !schedule.publicVisible && !["COMPLETED", "CANCELLED"].includes(schedule.status) ? <Button size="sm" variant="outline" loading={pending === `${schedule.id}:publish`} onClick={() => void action(schedule.id, "publish")}>Publish status notice</Button> : null}
            {!(["COMPLETED", "CANCELLED"].includes(schedule.status)) && schedule.status === "SCHEDULED" ? <Button size="sm" variant="outline" loading={pending === `${schedule.id}:IN_PROGRESS`} onClick={() => void action(schedule.id, "IN_PROGRESS")}>Mark in progress</Button> : null}
            {!(["COMPLETED", "CANCELLED"].includes(schedule.status)) ? <><Button size="sm" variant="outline" loading={pending === `${schedule.id}:COMPLETED`} onClick={() => void action(schedule.id, "COMPLETED")}>Mark completed</Button><Button size="sm" variant="destructive" loading={pending === `${schedule.id}:CANCELLED`} onClick={() => void action(schedule.id, "CANCELLED")}>Cancel</Button></> : null}
          </div>
        </CardContent>
      </Card>)}
    </section>
  </div>;
}
