import Link from "next/link";
import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  NotFoundState,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import { StudentStatus } from "@/features/students/components/StudentStatus";
import { getGuardianDetail } from "@/server/students/guardian-account.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function GuardianDetailPage({
  params,
}: {
  params: Promise<{ guardianId: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("guardians.view")) return <AccessDeniedState />;

  const { guardianId } = await params;
  const detail = await getGuardianDetail(guardianId).catch(() => null);
  if (!detail) return <NotFoundState />;

  const g = detail.guardian;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title={String(g.full_name)}
        description={`${String(g.phone)}${g.email ? ` · ${String(g.email)}` : ""}`}
      />
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            Authorized Linked Students ({detail.linkedStudents.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {detail.linkedStudents.map((s) => (
            <div
              key={String(s.relationship_id)}
              className="border-border flex flex-wrap items-center justify-between gap-2 rounded border p-3"
            >
              <div>
                <Link
                  href={`/portal/students/${s.student_id}`}
                  className="text-foreground hover:text-primary font-medium"
                >
                  {String(s.preferred_display_name)} ({String(s.admission_number)})
                </Link>
                <p className="text-muted-foreground">
                  Relationship: {String(s.relationship_type)} · Academic:{" "}
                  {s.can_access_academics ? "Yes" : "No"} · Fees: {s.can_access_fees ? "Yes" : "No"}{" "}
                  · Documents: {s.can_access_documents ? "Yes" : "No"} · Pickup:{" "}
                  {s.is_authorized_pickup ? "Yes" : "No"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StudentStatus status={String(s.student_status)} />
                <Badge variant="outline">{String(s.relationship_status)}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
