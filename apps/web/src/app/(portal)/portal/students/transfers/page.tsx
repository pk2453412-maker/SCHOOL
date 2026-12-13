import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { listSchoolStudentTransfers } from "@/server/students/student-core.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function StudentTransfersPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("students.transfer") && !perms.has("students.withdraw") && !perms.has("students.view")) {
    return <AccessDeniedState />;
  }

  const transfers = await listSchoolStudentTransfers(50);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Transfers & withdrawals"
        description="Internal branch transfers, school-leaving workflows, and historical student lifecycle audit ledger. Trigger new transfers from an individual Student Profile."
      />
      <Card>
        <CardContent className="p-4 text-xs">
          {transfers.length === 0 ? (
            <p className="text-muted-foreground">No transfer or withdrawal records yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {transfers.map((t) => (
                <div key={String(t.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/portal/students/${t.student_id}`} className="font-medium text-foreground hover:text-primary">
                      {String(t.preferred_display_name)} ({String(t.admission_number)})
                    </Link>
                    <p className="text-muted-foreground">
                      {String(t.transfer_type)} · {String(t.reason)}
                    </p>
                  </div>
                  <span className="tabular-nums text-muted-foreground">{String(t.effective_date).slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
