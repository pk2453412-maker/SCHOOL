"use client";

import { startTransition, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, NativeSelect, Textarea } from "@arclivo/ui";
import { formatSalesDateTime, SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

const partnerSupportCategories = [
  ["ACCOUNT", "Account"],
  ["ACCOUNT_VERIFICATION", "Account verification"],
  ["LEAD_OWNERSHIP", "Lead ownership"],
  ["DUPLICATE_LEAD", "Duplicate lead"],
  ["DEMO_SUPPORT", "Demo support"],
  ["SCHOOL_ONBOARDING", "School onboarding"],
  ["MISSING_COMMISSION", "Missing commission"],
  ["INCORRECT_COMMISSION", "Incorrect commission"],
  ["WITHDRAWAL_DELAY", "Withdrawal delay"],
  ["PAYMENT_FAILURE", "Payment failure"],
  ["PARTNER_AGREEMENT", "Partner agreement"],
  ["SALES", "Other sales question"],
  ["TRAINING", "Training"],
  ["TECHNICAL", "Technical issue"],
  ["PAYMENT", "Other payment question"],
] as const;

interface TicketRow { id: string; ticket_number: string; category: string; subject: string; status: string; updated_at: string; latest_message?: string | null }
interface TicketMessage { id: string; body: string; created_at: string; isYou: boolean }
interface ThreadData { ticket: TicketRow; messages: TicketMessage[] }

export function SalesPartnerSupportWorkspace() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [thread, setThread] = useState<ThreadData | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [category, setCategory] = useState("ACCOUNT");
  const [subject, setSubject] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [replyMessage, setReplyMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [feedback, setFeedback] = useState("");
  const load = useCallback(async () => {
    setError(null);
    try { setTickets(await salesApiFetch<TicketRow[]>("/api/v1/partner/support")); }
    catch (err) { setError(err); }
  }, []);
  const loadThread = useCallback(async (id: string) => {
    setError(null);
    try { const data = await salesApiFetch<ThreadData>(`/api/v1/partner/support/${id}`); setThread(data); }
    catch (err) { setError(err); }
  }, []);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);
  useEffect(() => { startTransition(() => { if (selectedId) void loadThread(selectedId); }); }, [selectedId, loadThread]);

  async function createTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCreating(true); setError(null); setFeedback("");
    try {
      const created = await salesApiFetch<{ id: string }>("/api/v1/partner/support", { method: "POST", body: JSON.stringify({ category, subject, message: newMessage }) });
      setSubject(""); setNewMessage(""); setSelectedId(created.id); setFeedback("Support ticket created."); await load();
    } catch (err) { setError(err); }
    finally { setCreating(false); }
  }
  async function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!thread) return;
    setSending(true); setError(null); setFeedback("");
    const action = ["RESOLVED", "CLOSED"].includes(thread.ticket.status) ? "REOPEN" : "REPLY";
    try {
      await salesApiFetch(`/api/v1/partner/support/${thread.ticket.id}`, { method: "POST", body: JSON.stringify({ message: replyMessage, action }) });
      setReplyMessage(""); setFeedback(action === "REOPEN" ? "Ticket reopened and reply sent." : "Reply sent to Admin."); await loadThread(thread.ticket.id); await load();
    } catch (err) { setError(err); }
    finally { setSending(false); }
  }
  return <div className="space-y-4">
    <SalesErrorBanner error={error} />
    {feedback && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{feedback}</p>}
    <div className="grid gap-4 lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.2fr)]">
      <div className="space-y-4">
        <Card><CardHeader><CardTitle>New support request</CardTitle></CardHeader><CardContent><form onSubmit={createTicket} className="space-y-3">
          <div className="space-y-1"><Label htmlFor="partner-support-category">Category</Label><NativeSelect id="partner-support-category" value={category} onChange={(event) => setCategory(event.target.value)}>{partnerSupportCategories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></div>
          <div className="space-y-1"><Label htmlFor="partner-support-subject">Subject</Label><Input id="partner-support-subject" maxLength={180} minLength={5} value={subject} onChange={(event) => setSubject(event.target.value)} required /></div>
          <div className="space-y-1"><Label htmlFor="partner-support-message">Description</Label><Textarea id="partner-support-message" maxLength={4000} minLength={10} rows={4} value={newMessage} onChange={(event) => setNewMessage(event.target.value)} required /></div>
          <p className="text-xs text-muted-foreground">Do not include passwords, bank details or verification codes.</p>
          <Button type="submit" loading={creating} loadingLabel="Creating...">Create ticket</Button>
        </form></CardContent></Card>
        <Card><CardHeader><CardTitle>My tickets</CardTitle></CardHeader><CardContent className="space-y-2">
          {tickets.length === 0 ? <p className="text-sm text-muted-foreground">No support tickets yet.</p> : tickets.map((ticket) => <button key={ticket.id} type="button" onClick={() => setSelectedId(ticket.id)} className={`block w-full rounded-md border p-3 text-left ${selectedId === ticket.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}><span className="flex items-center justify-between gap-2"><span className="font-mono text-xs">{ticket.ticket_number}</span><Badge variant={ticket.status === "RESOLVED" || ticket.status === "CLOSED" ? "success" : "outline"}>{ticket.status.replaceAll("_", " ")}</Badge></span><span className="mt-1 block text-sm font-medium">{ticket.subject}</span><span className="mt-1 block line-clamp-1 text-xs text-muted-foreground">{ticket.latest_message ?? "No replies"}</span></button>)}
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>{thread ? `${thread.ticket.ticket_number} · ${thread.ticket.subject}` : "Ticket conversation"}</CardTitle></CardHeader><CardContent className="space-y-4">
        {!thread ? <p className="text-sm text-muted-foreground">Choose a ticket to view replies.</p> : <>
          <div className="flex items-center gap-2"><Badge variant="outline">{thread.ticket.category}</Badge><span className="text-xs text-muted-foreground">Updated {formatSalesDateTime(thread.ticket.updated_at)}</span></div>
          {thread.ticket.category.includes("COMMISSION") ? <Link className="text-sm text-primary hover:underline" href="/partner/commissions">Review commission history</Link> : null}
          {thread.ticket.category.includes("WITHDRAWAL") || thread.ticket.category === "PAYMENT_FAILURE" ? <Link className="text-sm text-primary hover:underline" href="/partner/withdrawals">Review withdrawal status</Link> : null}
          <ol className="space-y-3">{thread.messages.map((entry) => <li key={entry.id} className={`rounded-md border p-3 ${entry.isYou ? "ml-4 bg-primary/5" : "mr-4 bg-muted/50"}`}><p className="mb-1 flex justify-between gap-2 text-xs text-muted-foreground"><span>{entry.isYou ? "You" : "Admin"}</span><time>{formatSalesDateTime(entry.created_at)}</time></p><p className="whitespace-pre-wrap text-sm">{entry.body}</p></li>)}</ol>
          <form onSubmit={reply} className="space-y-2"><Label htmlFor="partner-support-reply">Reply</Label><Textarea id="partner-support-reply" value={replyMessage} onChange={(event) => setReplyMessage(event.target.value)} maxLength={4000} minLength={2} rows={3} required /><Button type="submit" loading={sending} loadingLabel="Sending...">{["RESOLVED", "CLOSED"].includes(thread.ticket.status) ? "Reopen and reply" : "Send reply"}</Button></form>
        </>}
      </CardContent></Card>
    </div>
  </div>;
}
