import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformSupportFeedback, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export default async function PlatformFeedbackPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let feedback;
  try {
    feedback = await listPlatformSupportFeedback(actor);
  } catch (error) {
    if (error instanceof PlatformSupportError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  const average = feedback.length ? feedback.reduce((sum, item) => sum + item.rating, 0) / feedback.length : null;

  return <PageContainer className="space-y-5">
    <PageHeader title="Support feedback" description="Ratings and comments submitted after school support tickets." />
    <Card><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-sm text-muted-foreground">Recent feedback responses</p><p className="text-2xl font-semibold tabular-nums">{feedback.length}</p></div><div><p className="text-sm text-muted-foreground">Average rating in this view</p><p className="text-2xl font-semibold tabular-nums">{average == null ? "—" : `${average.toFixed(1)} / 5`}</p></div></CardContent></Card>
    {feedback.length === 0 ? <EmptyState title="No feedback responses" description="Support feedback will appear after a school rates a closed ticket." /> : <div className="space-y-2">{feedback.map((item) => <Card key={item.id}><CardContent className="space-y-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><Link className="font-medium text-primary hover:underline" href={`/admin/support/tickets/${item.ticket.id}`}>{item.ticket.ticketNumber} · {item.ticket.subject}</Link><p className="mt-1 text-sm text-muted-foreground">{item.ticket.school.name} · {item.ticket.school.schoolCode}</p></div><Badge variant={item.rating <= 2 ? "destructive" : item.rating >= 4 ? "success" : "secondary"}>{item.rating} / 5</Badge></div>
      <p className="text-xs text-muted-foreground">{item.resolved ? "Customer confirmed resolution" : "Customer reported issue remains"} · {item.createdAt.toLocaleString()}</p>
      {item.comment ? <p className="whitespace-pre-wrap text-sm">{item.comment}</p> : <p className="text-sm text-muted-foreground">No written comment.</p>}
    </CardContent></Card>)}</div>}
  </PageContainer>;
}
