import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, NotFoundState, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizeSchoolPermission } from "@arclivo/permissions/server";
import Link from "next/link";
import { SchoolSupportFeedbackForm } from "@/features/support/SchoolSupportFeedbackForm";
import { SchoolSupportTicketActions } from "@/features/support/SchoolSupportTicketActions";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolSupportTicket, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export default async function SchoolSupportTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;

  const { ticketId } = await params;
  let ticket;
  let canReply = false;
  let canReopen = false;
  let canSubmitFeedback = false;
  try {
    const [loaded, replyPermission, reopenPermission, feedbackPermission] = await Promise.all([
      getSchoolSupportTicket(actor, ticketId),
      authorizeSchoolPermission({ actor, permission: "school.support.reply" }),
      authorizeSchoolPermission({ actor, permission: "school.support.reopen" }),
      authorizeSchoolPermission({ actor, permission: "school.support.submit_feedback" }),
    ]);
    ticket = loaded;
    const isRequester = loaded.createdByUserId === actor.userId;
    canReply = replyPermission.allowed && isRequester;
    canReopen = reopenPermission.allowed && isRequester;
    canSubmitFeedback = feedbackPermission.allowed && isRequester;
  } catch (error) {
    if (error instanceof SchoolSupportError) {
      if (error.status === 403) return <AccessDeniedState />;
      if (error.status === 404 || error.status === 400) return <NotFoundState />;
    }
    throw error;
  }

  return (
    <PageContainer className="space-y-5 py-5">
      <div className="flex items-center justify-between gap-2">
        <PageHeader
          title={`${ticket.ticketNumber} · ${ticket.subject}`}
          description={`Category: ${ticket.category.name} · Priority: ${ticket.priority}`}
        />
        <Badge variant={ticket.status === "RESOLVED" ? "success" : "secondary"}>{ticket.status}</Badge>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Conversation history</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="rounded-md border border-border bg-muted/20 p-3">
            <p className="text-xs font-medium text-muted-foreground">Initial request · {ticket.createdAt.toISOString().slice(0, 16)}</p>
            <p className="mt-1 whitespace-pre-wrap text-foreground">{ticket.description}</p>
          </div>
          {ticket.messages.map((msg) => (
            <div key={msg.id} className="rounded-md border border-border p-3">
              <p className="text-xs font-medium text-muted-foreground">
                {msg.authorType} · {msg.createdAt.toISOString().slice(0, 16)}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-foreground">{msg.body}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {ticket.attachments.length > 0 && <Card><CardHeader><CardTitle className="text-base">Supporting files</CardTitle></CardHeader><CardContent className="space-y-2">
        {ticket.attachments.map((attachment) => <a key={attachment.id} className="block rounded-md border p-3 text-sm text-primary hover:bg-muted/40" href={`/api/v1/school/support/tickets/${ticket.id}/attachments/${attachment.id}`}>
          {attachment.originalName} <span className="text-xs text-muted-foreground">· {attachment.mimeType}</span>
        </a>)}
      </CardContent></Card>}

      <SchoolSupportTicketActions ticketId={ticket.id} ticketStatus={ticket.status} canReply={canReply} canReopen={canReopen} />
      {canSubmitFeedback && ticket.status === "RESOLVED" && ticket.feedback.length === 0 ? <SchoolSupportFeedbackForm ticketId={ticket.id} /> : null}

      <Link href="/portal/support" className="inline-block text-xs font-medium text-primary hover:underline">
        ← Back to support tickets
      </Link>
    </PageContainer>
  );
}
