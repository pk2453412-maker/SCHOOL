import Link from "next/link";
import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AdmissionsHistoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("admissions.view") && !perms.has("students.view")) return <AccessDeniedState />;

  const rows = await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: workspace.context.schoolId,
      actorId: workspace.context.userId,
      actorMembershipId: workspace.context.membershipId,
    },
    async (tx) => {
      return tx.$queryRaw<
        Array<{
          id: string;
          student_id: string;
          preferred_display_name: string;
          admission_number: string;
          admission_type: string;
          admission_date: Date | string;
          intended_class: string;
          branch_name: string | null;
        }>
      >`
        SELECT sa."id"::text, s."id"::text AS "student_id", s."preferred_display_name", s."admission_number",
               sa."admission_type", sa."admission_date", sa."intended_class", b."name" AS "branch_name"
        FROM "student_admissions" sa
        INNER JOIN "students" s ON s."id" = sa."student_id" AND s."school_id" = sa."school_id"
        LEFT JOIN "branches" b ON b."id" = sa."branch_id" AND b."school_id" = sa."school_id"
        WHERE sa."school_id" = ${workspace.context.schoolId}::uuid
        ORDER BY sa."created_at" DESC
        LIMIT 50
      `.catch(() => []);
    },
  );

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Confirmed admissions & conversions history"
        description="Immutable ledger of direct admissions, online application conversions, and bulk student imports."
      />
      <Card>
        <CardContent className="p-4 text-xs">
          {rows.length === 0 ? (
            <p className="text-muted-foreground">No confirmed student admissions recorded yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {rows.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/portal/students/${r.student_id}`} className="font-medium text-foreground hover:text-primary">
                      {r.preferred_display_name} ({r.admission_number})
                    </Link>
                    <p className="text-muted-foreground">
                      {r.admission_type.replace(/_/g, " ")} · Class: {r.intended_class} · Branch: {r.branch_name ?? "—"}
                    </p>
                  </div>
                  <span className="tabular-nums text-muted-foreground">{String(r.admission_date).slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
