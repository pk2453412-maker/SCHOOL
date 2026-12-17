import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { SchoolAdmissionsIntakeView } from "@/features/school-dashboard/SchoolAdmissionsIntakeView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolAdmissionsPortalPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  const perms = new Set(workspace.context.permissions);
  if (
    !perms.has("school.admission_applications.view") &&
    !perms.has("school.admission_enquiries.view")
  ) {
    return <AccessDeniedState />;
  }

  const singleBranchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : null;
  const branchFilterIds = singleBranchId
    ? [singleBranchId]
    : workspace.context.hasSchoolWideAccess
      ? null
      : workspace.context.authorizedBranchIds;

  const branchNameMap = new Map(workspace.authorizedBranches.map((b) => [b.id, b.name]));

  const data = await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: workspace.context.schoolId,
      branchId: singleBranchId ?? undefined,
      actorId: workspace.context.userId,
      actorMembershipId: workspace.context.membershipId,
    },
    async (tx) => {
      const [enqCountRows, statusCountRows, apps, enquiries] = await Promise.all([
        (branchFilterIds === null
          ? tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "admission_enquiries" WHERE "school_id" = ${workspace.context.schoolId}::uuid`
          : branchFilterIds.length > 0
            ? tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "admission_enquiries" WHERE "school_id" = ${workspace.context.schoolId}::uuid AND "preferred_branch_id" = ANY(${branchFilterIds}::uuid[])`
            : Promise.resolve([{ cnt: 0n }])
        ).catch(() => [{ cnt: 0n }]),
        (branchFilterIds === null
          ? tx.$queryRaw<Array<{ submitted: bigint; under_review: bigint; accepted: bigint }>>`
              SELECT
                COUNT(*) FILTER (WHERE "status" = 'SUBMITTED')::bigint AS submitted,
                COUNT(*) FILTER (WHERE "status" = 'UNDER_REVIEW')::bigint AS under_review,
                COUNT(*) FILTER (WHERE "status" = 'ACCEPTED_FOR_NEXT_STEP')::bigint AS accepted
              FROM "admission_applications" WHERE "school_id" = ${workspace.context.schoolId}::uuid
            `
          : branchFilterIds.length > 0
            ? tx.$queryRaw<Array<{ submitted: bigint; under_review: bigint; accepted: bigint }>>`
                SELECT
                  COUNT(*) FILTER (WHERE "status" = 'SUBMITTED')::bigint AS submitted,
                  COUNT(*) FILTER (WHERE "status" = 'UNDER_REVIEW')::bigint AS under_review,
                  COUNT(*) FILTER (WHERE "status" = 'ACCEPTED_FOR_NEXT_STEP')::bigint AS accepted
                FROM "admission_applications"
                WHERE "school_id" = ${workspace.context.schoolId}::uuid
                  AND "preferred_branch_id" = ANY(${branchFilterIds}::uuid[])
              `
            : Promise.resolve([{ submitted: 0n, under_review: 0n, accepted: 0n }])
        ).catch(() => [{ submitted: 0n, under_review: 0n, accepted: 0n }]),
        perms.has("school.admission_applications.view")
          ? (branchFilterIds === null
              ? tx.$queryRaw<
                  Array<{
                    id: string;
                    reference_number: string;
                    student_name: string;
                    applying_class: string;
                    academic_session: string;
                    preferred_branch_id: string | null;
                    status: string;
                    enrollment_converted: boolean;
                    submitted_at: Date;
                  }>
                >`
                  SELECT "id", "reference_number", "student_name", "applying_class", "academic_session", "preferred_branch_id", "status"::text AS status, "enrollment_converted", "submitted_at"
                  FROM "admission_applications"
                  WHERE "school_id" = ${workspace.context.schoolId}::uuid
                  ORDER BY "submitted_at" DESC
                  LIMIT 25
                `
              : branchFilterIds.length > 0
                ? tx.$queryRaw<
                    Array<{
                      id: string;
                      reference_number: string;
                      student_name: string;
                      applying_class: string;
                      academic_session: string;
                      preferred_branch_id: string | null;
                      status: string;
                      enrollment_converted: boolean;
                      submitted_at: Date;
                    }>
                  >`
                    SELECT "id", "reference_number", "student_name", "applying_class", "academic_session", "preferred_branch_id", "status"::text AS status, "enrollment_converted", "submitted_at"
                    FROM "admission_applications"
                    WHERE "school_id" = ${workspace.context.schoolId}::uuid
                      AND "preferred_branch_id" = ANY(${branchFilterIds}::uuid[])
                    ORDER BY "submitted_at" DESC
                    LIMIT 25
                  `
                : Promise.resolve([])
            ).catch(() => [])
          : Promise.resolve([]),
        perms.has("school.admission_enquiries.view")
          ? (branchFilterIds === null
              ? tx.$queryRaw<
                  Array<{
                    id: string;
                    reference_code: string;
                    guardian_name: string;
                    interested_class: string;
                    preferred_branch_id: string | null;
                    created_at: Date;
                  }>
                >`
                  SELECT "id", "reference_code", "guardian_name", "interested_class", "preferred_branch_id", "created_at"
                  FROM "admission_enquiries"
                  WHERE "school_id" = ${workspace.context.schoolId}::uuid
                  ORDER BY "created_at" DESC
                  LIMIT 15
                `
              : branchFilterIds.length > 0
                ? tx.$queryRaw<
                    Array<{
                      id: string;
                      reference_code: string;
                      guardian_name: string;
                      interested_class: string;
                      preferred_branch_id: string | null;
                      created_at: Date;
                    }>
                  >`
                    SELECT "id", "reference_code", "guardian_name", "interested_class", "preferred_branch_id", "created_at"
                    FROM "admission_enquiries"
                    WHERE "school_id" = ${workspace.context.schoolId}::uuid
                      AND "preferred_branch_id" = ANY(${branchFilterIds}::uuid[])
                    ORDER BY "created_at" DESC
                    LIMIT 15
                  `
                : Promise.resolve([])
            ).catch(() => [])
          : Promise.resolve([]),
      ]);

      return {
        summaryCounts: {
          enquiriesTotal: Number(enqCountRows?.[0]?.cnt ?? 0n),
          submittedCount: Number(statusCountRows?.[0]?.submitted ?? 0n),
          underReviewCount: Number(statusCountRows?.[0]?.under_review ?? 0n),
          acceptedNextStepCount: Number(statusCountRows?.[0]?.accepted ?? 0n),
        },
        applications: (apps ?? []).map((a) => ({
          id: a.id,
          referenceNumber: a.reference_number,
          studentName: a.student_name,
          applyingClass: a.applying_class,
          academicSession: a.academic_session,
          branchName: a.preferred_branch_id ? (branchNameMap.get(a.preferred_branch_id) ?? null) : null,
          status: a.status,
          submittedAt: new Date(a.submitted_at).toISOString(),
          enrollmentConverted: a.enrollment_converted,
        })),
        enquiries: (enquiries ?? []).map((e) => ({
          id: e.id,
          referenceCode: e.reference_code,
          guardianName: e.guardian_name,
          interestedClass: e.interested_class,
          branchName: e.preferred_branch_id ? (branchNameMap.get(e.preferred_branch_id) ?? null) : null,
          createdAt: new Date(e.created_at).toISOString(),
        })),
      };
    },
  );

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Admissions intake overview"
        description="Public website enquiries and submitted admission applications filtered to your authorized branch scope."
      />
      <SchoolAdmissionsIntakeView {...data} />
    </PageContainer>
  );
}
