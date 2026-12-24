"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Label, Textarea } from "@arclivo/ui";

export function SchoolSupportTicketActions({ ticketId, ticketStatus, canReply, canReopen }: {
  ticketId: string;
  ticketStatus: string;
  canReply: boolean;
  canReopen: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const canSendReply = canReply && !["CLOSED", "CANCELLED"].includes(ticketStatus);
  const needsExplicitReopen = ticketStatus === "CLOSED" && canReopen;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get("body") ?? "").trim();
    setPending(true); setMessage("");
    try {
      const response = await fetch(`/api/v1/school/support/tickets/${encodeURIComponent(ticketId)}/reply`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }),
      });
      const result = await response.json().catch(() => null);
      setFailed(!response.ok);
      setMessage(response.ok ? ticketStatus === "RESOLVED" ? "Ticket reopened and reply sent." : "Reply sent to platform support." : result?.error?.message ?? "Unable to send the reply.");
      if (response.ok) router.refresh();
    } catch {
      setFailed(true); setMessage("The support service is unavailable.");
    } finally { setPending(false); }
  }

  async function reopen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    setPending(true); setMessage("");
    try {
      const response = await fetch(`/api/v1/school/support/tickets/${encodeURIComponent(ticketId)}/reopen`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }),
      });
      const result = await response.json().catch(() => null);
      setFailed(!response.ok);
      setMessage(response.ok ? "Ticket reopened. You can now reply." : result?.error?.message ?? "Unable to reopen the ticket.");
      if (response.ok) router.refresh();
    } catch {
      setFailed(true); setMessage("The support service is unavailable.");
    } finally { setPending(false); }
  }

  if (!canSendReply && !needsExplicitReopen) return null;
  return <Card>
    <CardHeader><CardTitle>{needsExplicitReopen ? "Reopen this request" : "Reply to platform support"}</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      {canSendReply ? <form className="space-y-3" onSubmit={send}>
        <Label htmlFor="school-support-reply">Message</Label>
        <Textarea id="school-support-reply" name="body" minLength={1} maxLength={20000} rows={4} required />
        <Button type="submit" loading={pending}>{ticketStatus === "RESOLVED" ? "Reopen and reply" : "Send reply"}</Button>
      </form> : null}
      {needsExplicitReopen ? <form className="space-y-3" onSubmit={reopen}>
        <Label htmlFor="school-support-reopen-reason">Why does this ticket need to be reopened?</Label>
        <Textarea id="school-support-reopen-reason" name="reason" minLength={1} maxLength={500} rows={3} required />
        <Button type="submit" variant="outline" loading={pending}>Reopen ticket</Button>
      </form> : null}
      {message ? <p role={failed ? "alert" : "status"} className={`text-sm ${failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-300"}`}>{message}</p> : null}
    </CardContent>
  </Card>;
}
