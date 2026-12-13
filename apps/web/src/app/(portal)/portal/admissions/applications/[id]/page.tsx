import { AccessDeniedState, NotFoundState, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { AdmissionApplicationViewer } from "@/features/students/components/AdmissionApplicationViewer";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ConvertOnlineApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("school.admission_applications.view") && !perms.has("admissions.view")) {
    return <AccessDeniedState />;
  }

  const { id } = await params;

  const [detail, meta] = await Promise.all([
    withTenantTransaction(
      getPrismaClient(),
      {
        schoolId: workspace.context.schoolId,
        actorId: workspace.context.userId,
        actorMembershipId: workspace.context.membershipId,
      },
      async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            reference_number: string;
            student_name: string;
            date_of_birth: Date | string | null;
            applying_class: string;
            academic_session: string;
            guardian_name: string;
            relationship: string;
            guardian_phone: string;
            guardian_email: string | null;
            address_summary: string;
            status: string;
            enrollment_converted: boolean;
            submitted_at: Date;
          }>
        >`
          SELECT "id"::text, "reference_number", "student_name", "date_of_birth", "applying_class",
                 "academic_session", "guardian_name", "relationship", "guardian_phone", "guardian_email",
                 "address_summary", "status"::text, "enrollment_converted", "submitted_at"
          FROM "admission_applications"
          WHERE "id" = ${id}::uuid AND "school_id" = ${workspace.context.schoolId}::uuid
          LIMIT 1
        `.catch(() => []);
        const app = rows[0];
        if (!app) return null;

        const docs = await tx.$queryRaw<Array<{ id: string; label: string; file_asset_id: string }>>`
          SELECT "id"::text, "label", "file_asset_id"::text
          FROM "admission_application_documents"
          WHERE "application_id" = ${id}::uuid AND "school_id" = ${workspace.context.schoolId}::uuid
        `.catch(() => []);

        return {
          id: app.id,
          referenceNumber: app.reference_number,
          studentName: app.student_name,
          dateOfBirth:
            app.date_of_birth instanceof Date
              ? app.date_of_birth.toISOString().slice(0, 10)
              : app.date_of_birth
                ? String(app.date_of_birth).slice(0, 10)
                : null,
          applyingClass: app.applying_class,
          academicSession: app.academic_session,
          guardianName: app.guardian_name,
          relationship: app.relationship,
          guardianPhone: app.guardian_phone,
          guardianEmail: app.guardian_email,
          addressSummary: app.address_summary,
          status: app.status,
          enrollmentConverted: app.enrollment_converted,
          submittedAt: new Date(app.submitted_at).toISOString(),
          documents: docs.map((d) => ({
            id: d.id,
            label: d.label,
            fileAssetId: d.file_asset_id,
          })),
        };
      },
    ),
    getStudentCapacityAndAdmissionMetadata(),
  ]);

  if (!detail) return <NotFoundState />;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title={`Admission Application ${detail.referenceNumber}`}
        description="Inspect applicant intake snapshot and atomically convert approved applicants into permanent student records."
      />
      <AdmissionApplicationViewer
        application={detail}
        branches={meta.branches}
        sessions={meta.sessions}
        canConvert={perms.has("admissions.convert")}
      />
    </PageContainer>
  );
}
