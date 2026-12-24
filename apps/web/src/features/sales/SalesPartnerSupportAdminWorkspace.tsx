"use client";

import { startTransition, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, NativeSelect, Textarea } from "@arclivo/ui";
import { formatSalesDateTime, SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface TicketRow { id: string; ticket_number: string; category: string; subject: string; status: string; updated_at: string; partner_id: string | null; partner_name: string; partner_email: string | null; latest_message?: string | null }
interface TicketMessage { id: string; body: string; created_at: string; isYou: boolean }
interface ThreadData { ticket: TicketRow; messages: TicketMessage[] }

export function SalesPartnerSupportAdminWorkspace() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [thread, setThread] = useState<ThreadData | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("WAITING_FOR_PARTNER");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState("");
  const load = useCallback(async () => {
    setError(null);
    try { setTickets(await salesApiFetch<TicketRow[]>("/api/v1/platform/sales/partner-support")); }
    catch (err) { setError(err); }
  }, []);
  const loadThread = useCallback(async (id: string) => {
    setError(null);
    try { const data = await salesApiFetch<ThreadData>(`/api/v1/platform/sales/partner-support/${id}`); setThread(data); setStatus(data.ticket.status === "CLOSED" ? "CLOSED" : "WAITING_FOR_PARTNER"); }
    catch (err) { setError(err); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);
  useEffect(() => {
    startTransition(() => {
      const ticketId = new URLSearchParams(window.location.search).get("ticket");
      if (ticketId) setSelectedId(ticketId);
    });
  }, []);
  useEffect(() => { startTransition(() => { if (selectedId) void loadThread(selectedId); }); }, [selectedId, loadThread]);
  async function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!thread) return;
    setSending(true); setError(null); setFeedback("");
    try {
      await salesApiFetch(`/api/v1/platform/sales/partner-support/${thread.ticket.id}`, { method: "POST", body: JSON.stringify({ message, status }) });
      setMessage(""); setFeedback("Partner support reply saved."); await loadThread(thread.ticket.id); await load();
    } catch (err) { setError(err); }
    finally { setSending(false); }
  }
  return <div className="space-y-4">
    <SalesErrorBanner error={error} />
    {feedback && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{feedback}</p>}
    <div className="grid gap-4 lg:grid-cols-[minmax(17rem,0.85fr)_minmax(0,1.15fr)]">
      <Card><CardHeader><CardTitle>Partner support inbox</CardTitle></CardHeader><CardContent className="space-y-2">
        {!tickets.length ? <p className="text-sm text-muted-foreground">No partner support requests.</p> : tickets.map((ticket) => <button key={ticket.id} type="button" onClick={() => setSelectedId(ticket.id)} className={`block w-full rounded-md border p-3 text-left ${selectedId === ticket.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}><span className="flex items-center justify-between gap-2"><span className="font-mono text-xs">{ticket.ticket_number}</span><Badge variant={ticket.status === "RESOLVED" || ticket.status === "CLOSED" ? "success" : "outline"}>{ticket.status.replaceAll("_", " ")}</Badge></span><span className="mt-1 block text-sm font-medium">{ticket.subject}</span><span className="mt-1 block text-xs text-muted-foreground">{ticket.partner_name} · {ticket.partner_id ?? ticket.partner_email ?? "Partner"}</span><span className="mt-1 block line-clamp-1 text-xs text-muted-foreground">{ticket.latest_message ?? "No messages"}</span></button>)}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>{thread ? `${thread.ticket.ticket_number} · ${thread.ticket.subject}` : "Ticket conversation"}</CardTitle></CardHeader><CardContent className="space-y-4">
        {!thread ? <p className="text-sm text-muted-foreground">Choose a ticket to review.</p> : <>
          <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{thread.ticket.category}</Badge><span className="text-sm">{thread.ticket.partner_name} · {thread.ticket.partner_email ?? "Email unavailable"}</span></div>
          {thread.ticket.category.includes("COMMISSION") ? <Link className="text-sm text-primary hover:underline" href="/admin/commissions/disputes">Review commission disputes</Link> : null}
          {thread.ticket.category.includes("WITHDRAWAL") || thread.ticket.category === "PAYMENT_FAILURE" ? <Link className="text-sm text-primary hover:underline" href="/admin/withdrawals">Review partner withdrawals</Link> : null}
          <ol className="space-y-3">{thread.messages.map((entry) => <li key={entry.id} className={`rounded-md border p-3 ${entry.isYou ? "ml-4 bg-primary/5" : "mr-4 bg-muted/50"}`}><p className="mb-1 flex justify-between gap-2 text-xs text-muted-foreground"><span>{entry.isYou ? "You" : "Partner"}</span><time>{formatSalesDateTime(entry.created_at)}</time></p><p className="whitespace-pre-wrap text-sm">{entry.body}</p></li>)}</ol>
          {thread.ticket.status === "CLOSED" ? <p className="text-sm text-muted-foreground">The partner must reopen this ticket before Admin can reply.</p> : <form onSubmit={reply} className="space-y-3"><div className="space-y-1"><label htmlFor="partner-support-status" className="text-sm font-medium">Next status</label><NativeSelect id="partner-support-status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="WAITING_FOR_PARTNER">Waiting for partner</option><option value="RESOLVED">Resolved</option><option value="CLOSED">Close ticket</option></NativeSelect></div><div className="space-y-1"><label htmlFor="partner-support-admin-reply" className="text-sm font-medium">Reply</label><Textarea id="partner-support-admin-reply" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={4000} minLength={2} rows={3} required /></div><Button type="submit" loading={sending} loadingLabel="Sending...">Reply and update status</Button></form>}
        </>}
      </CardContent></Card>
    </div>
  </div>;
}
