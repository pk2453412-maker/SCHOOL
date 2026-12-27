import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { CompanyRecordAction } from "@/features/platform/company-workflow-form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SupportTicketAssignmentForm } from "@/features/support/SupportTicketAssignmentForm";
import { getPlatformSupportTicket, listPlatformSupportAssignees, PlatformSupportError } from "@/server/platform/platform-support.service";

export default async function CompanySupportTicketPage({ params, searchParams }: { searchParams: Promise<{queue?: string}>; params: Promise<{ ticketId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const { queue } = await searchParams;
  const filters = new URLSearchParams(typeof queue === "string" ? queue : "");
  for (const key of [...filters.keys()]) if (!["status","priority","source","search","page"].includes(key)) filters.delete(key);
  const { ticketId } = await params;
  try {
    const [ticket, reply, resolve, assign, internalNote, escalate] = await Promise.all([
      getPlatformSupportTicket(actor, ticketId),
      authorizePlatformPermission({ actor, permission: "platform.support.reply" }),
      authorizePlatformPermission({ actor, permission: "platform.support.resolve" }),
      authorizePlatformPermission({ actor, permission: "platform.support.assign" }),
      authorizePlatformPermission({ actor, permission: "platform.support.internal_note" }),
      authorizePlatformPermission({ actor, permission: "platform.support.escalate" }),
    ]);
    const endpoint = "/api/v1/platform/support/tickets/" + ticket.id;
    const open = !["RESOLVED", "CLOSED", "CANCELLED"].includes(ticket.status);
    const assignments = assign.allowed ? await listPlatformSupportAssignees(actor) : null;
    return (
      <PageContainer className="space-y-5">
        <Link href={"/admin/support/tickets?" + filters.toString()} className="text-sm text-primary hover:underline">Back to support tickets</Link>
        <PageHeader title={ticket.subject} description={ticket.ticketNumber + " · " + ticket.school.name}
          actions={<Badge>{ticket.priority} · {ticket.status.replaceAll("_", " ")}</Badge>} />
        {ticket.status === "ESCALATED" && <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <h2 className="font-semibold">Escalation reason</h2>
          <p className="mt-1 break-words">{ticket.statusHistory.find((item) => item.toStatus === "ESCALATED")?.reason || "No reason recorded."}</p>
        </div>}
        <Card><CardHeader><CardTitle>Request</CardTitle></CardHeader><CardContent className="whitespace-pre-wrap break-words text-sm">{ticket.description}</CardContent></Card>
        <Card><CardHeader><CardTitle>Conversation</CardTitle></CardHeader><CardContent className="space-y-4">
          {ticket.messages.length ? ticket.messages.map((message) => <article className="border-b border-border pb-3" key={message.id}>
            <p className="text-xs text-muted-foreground">{message.authorType} · {new Date(message.createdAt).toLocaleString("en-IN", { timeZone: "UTC" })} UTC</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.body}</p>
          </article>) : <p className="text-sm text-muted-foreground">There are no replies yet.</p>}
        </CardContent></Card>
        {ticket.attachments.length > 0 && <Card><CardHeader><CardTitle>Public attachments</CardTitle></CardHeader><CardContent className="space-y-2">
          {ticket.attachments.map((attachment) => <a key={attachment.id} className="block rounded-md border p-3 text-sm text-primary hover:bg-muted/40" href={`/api/v1/platform/support/tickets/${ticket.id}/attachments/${attachment.id}`}>
            {attachment.originalName} <span className="text-xs text-muted-foreground">· {attachment.mimeType}</span>
          </a>)}
        </CardContent></Card>}
        {assignments && <Card><CardHeader><CardTitle>Assignment</CardTitle></CardHeader><CardContent>
          <SupportTicketAssignmentForm
            endpoint={endpoint + "/assign"}
            members={assignments.members}
            teams={assignments.teams}
            assignedMembershipId={ticket.assignedPlatformMembershipId}
            assignedTeamId={ticket.assignedTeamId}
          />
        </CardContent></Card>}
        {ticket.internalNotes.length > 0 && <Card><CardHeader><CardTitle>Private Admin notes</CardTitle></CardHeader><CardContent className="space-y-3">
          {ticket.internalNotes.map((note) => <article className="rounded-md border bg-muted/30 p-3" key={note.id}><p className="text-xs text-muted-foreground">Admin membership {note.authorPlatformMembershipId} · {new Date(note.createdAt).toLocaleString("en-IN", { timeZone: "UTC" })} UTC</p><p className="mt-1 whitespace-pre-wrap text-sm">{note.body}</p></article>)}
        </CardContent></Card>}
        {ticket.statusHistory.length > 0 && <Card><CardHeader><CardTitle>Activity history</CardTitle></CardHeader><CardContent className="space-y-3">
          {ticket.statusHistory.map((entry) => <div className="border-l-2 border-primary/30 pl-3" key={entry.id}><p className="text-sm font-medium">{entry.fromStatus ? `${entry.fromStatus.replaceAll("_", " ")} → ` : ""}{entry.toStatus.replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">{new Date(entry.createdAt).toLocaleString("en-IN", { timeZone: "UTC" })} UTC{entry.reason ? ` · ${entry.reason}` : ""}</p></div>)}
        </CardContent></Card>}
        {open && reply.allowed && <CompanyRecordAction endpoint={endpoint + "/reply"} title="Send reply" field="body" />}
        {open && internalNote.allowed && <CompanyRecordAction endpoint={endpoint + "/note"} title="Add private Admin note" field="body" />}
        {open && escalate.allowed && ticket.status !== "ESCALATED" && <CompanyRecordAction endpoint={endpoint + "/escalate"} title="Escalate ticket" field="reason" />}
        {open && resolve.allowed && <CompanyRecordAction endpoint={endpoint + "/resolve"} title="Resolve ticket" field="reason" />}
        {resolve.allowed && ticket.status === "RESOLVED" && <CompanyRecordAction endpoint={endpoint + "/status"} title="Close resolved ticket" field="reason" fixed={{ nextStatus: "CLOSED" }} />}
        {resolve.allowed && ["RESOLVED", "CLOSED"].includes(ticket.status) && <CompanyRecordAction endpoint={endpoint + "/status"} title="Reopen ticket" field="reason" fixed={{ nextStatus: "REOPENED" }} />}
        {resolve.allowed && open && <CompanyRecordAction endpoint={endpoint + "/status"} title="Cancel ticket" field="reason" fixed={{ nextStatus: "CANCELLED" }} />}
      </PageContainer>
    );
  } catch (error) {
    if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />;
    if (error instanceof PlatformSupportError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
}
