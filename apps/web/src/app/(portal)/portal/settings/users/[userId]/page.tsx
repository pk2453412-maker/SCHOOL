import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, NotFoundState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolUserDetail, SchoolErpError } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export default async function SchoolUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  const { userId } = await params;

  let detail;
  try {
    detail = await getSchoolUserDetail(actor, userId);
  } catch (error) {
    if (error instanceof SchoolErpError) {
      if (error.status === 403) return <AccessDeniedState />;
      if (error.status === 404 || error.status === 400) return <NotFoundState />;
    }
    throw error;
  }

  return (
    <PageContainer className="space-y-5 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title={detail.user.displayName}
          description={detail.user.email ?? "Authorized school account"}
        />
        <Badge variant={detail.status === "ACTIVE" ? "default" : "secondary"}>{detail.status}</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Active roles</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {detail.roleAssignments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No active role assignments.</p>
            ) : (
              detail.roleAssignments.map((r) => (
                <Badge key={r.id} variant="secondary">
                  {r.role.displayName} ({r.role.context})
                </Badge>
              ))
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Assigned branches</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {detail.branches.length === 0 ? (
              <p className="text-xs text-muted-foreground">School-wide / No specific branch binding.</p>
            ) : (
              detail.branches.map((b) => (
                <Badge key={b.id} variant="outline">
                  {b.branch.name} ({b.branch.code})
                </Badge>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Link href="/portal/settings/users" className="inline-block text-xs font-medium text-primary hover:underline">
        ← Back to user directory
      </Link>
    </PageContainer>
  );
}
