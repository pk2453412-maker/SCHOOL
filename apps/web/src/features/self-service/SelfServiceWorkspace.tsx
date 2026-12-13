import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import type { WorkspaceKind } from "@arclivo/portal-core";
import type { getSelfServiceHome } from "@/server/workspace/self-service.service";
import { StudentAttendancePanel } from "./StudentAttendancePanel";
import { StudentAssignmentsPanel } from "./StudentAssignmentsPanel";
import { ParentFeePanel } from "./ParentFeePanel";
import { TeacherClassroomsPanel } from "./TeacherClassroomsPanel";
import { StudentResultsPanel } from "./StudentResultsPanel";
import { ParentResultsPanel } from "./ParentResultsPanel";
import { EmployeeAttendancePanel } from "./EmployeeAttendancePanel";
import { StudentTimetablePanel } from "./StudentTimetablePanel";

const labels: Record<WorkspaceKind, string> = {
  STUDENT: "Student workspace",
  PARENT: "Parent workspace",
  TEACHER: "Teacher workspace",
  EMPLOYEE: "Employee workspace",
};

type SelfServiceHomeData = Awaited<ReturnType<typeof getSelfServiceHome>>;

export function SelfServiceWorkspace({
  kind,
  data,
}: {
  kind: WorkspaceKind;
  data: SelfServiceHomeData;
}) {
  if (!data.availableWorkspaces.includes(kind)) {
    return (
      <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
        <h1 className="text-2xl font-semibold">Workspace unavailable</h1>
        <p className="text-muted-foreground text-sm">
          This workspace is not linked to your active verified account.
        </p>
        <Link
          className="text-primary inline-flex items-center gap-2 text-sm underline"
          href="/portal/self-service"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Your workspaces
        </Link>
      </main>
    );
  }
  const rows =
    kind === "STUDENT"
      ? data.identities.student
      : kind === "PARENT"
        ? data.identities.children
        : [];
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
      <header className="space-y-1">
        <p className="text-muted-foreground text-sm">{data.school.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{labels[kind]}</h1>
        <p className="text-muted-foreground text-sm">
          Information below is scoped to your verified account and current school membership.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck aria-hidden="true" className="text-primary size-4" /> Verified access
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {kind === "TEACHER" ? (
            <p className="text-sm">
              Teacher access is associated with your active school role. Assigned classes,
              attendance actions, and classroom workflows continue to use their existing server
              authorization.
            </p>
          ) : null}
          {kind === "EMPLOYEE" && data.identities.employee ? (
            <p className="text-sm">
              {data.identities.employee.name} · {data.identities.employee.employee_number}
              {data.identities.employee.designation
                ? ` · ${data.identities.employee.designation}`
                : ""}
            </p>
          ) : null}
          {kind === "EMPLOYEE" ? (
            <div className="flex flex-wrap gap-2">
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/employee/profile"
              >
                View my employment profile
              </Link>
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/employee/tasks"
              >
                Open my assigned tasks
              </Link>
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/employee/assets"
              >
                View my assigned assets
              </Link>
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/employee/payslips"
              >
                Open my authorized payslips
              </Link>
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/employee/leave"
              >
                Open my leave
              </Link>
            </div>
          ) : null}
          {rows.map((row) => (
            <p
              key={"relationship_id" in row ? row.relationship_id : row.id}
              className="border-border rounded-md border p-3 text-sm"
            >
              {row.name} · {row.admission_number}
              {"class_name" in row && row.class_name
                ? ` · ${row.class_name}${row.section_name ? `, ${row.section_name}` : ""}`
                : ""}
            </p>
          ))}
          {kind === "EMPLOYEE" && !data.identities.employee ? (
            <p className="text-muted-foreground text-sm">
              No active employee identity link is available for this membership.
            </p>
          ) : null}
          {kind === "TEACHER" ? (
            <p className="text-muted-foreground text-sm">
              The role is verified. Teaching assignments are not duplicated here.
            </p>
          ) : null}
          {kind === "STUDENT" ? (
            <div className="flex flex-wrap gap-2">
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/student/profile"
              >
                View my student profile
              </Link>
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/student/documents"
              >
                Open my student documents
              </Link>
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/student/quizzes"
              >
                Open my quizzes
              </Link>
              <Link
                className="text-primary border-border inline-flex rounded-md border px-3 py-2 text-sm font-medium underline"
                href="/portal/student/learning"
              >
                Open my learning
              </Link>
            </div>
          ) : null}
          <Link
            className="text-primary inline-flex items-center gap-2 pt-2 text-sm underline"
            href="/portal/self-service"
          >
            <ArrowLeft aria-hidden="true" className="size-4" /> Switch workspace
          </Link>
        </CardContent>
      </Card>
      {kind === "STUDENT" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <StudentTimetablePanel />
          <StudentAttendancePanel />
          <StudentAssignmentsPanel />
          <StudentResultsPanel />
        </div>
      ) : null}
      {kind === "PARENT" ? (
        <section aria-label="Verified child information" className="grid gap-4 md:grid-cols-2">
          <ParentResultsPanel
            students={data.identities.children
              .filter((child) => child.can_access_academics)
              .map((child) => ({
                id: child.id,
                name: child.name,
                admissionNumber: child.admission_number,
              }))}
          />
          {data.identities.children
            .filter((child) => child.can_access_fees)
            .map((child) => (
              <ParentFeePanel
                key={child.relationship_id}
                studentId={child.id}
                studentName={child.name}
              />
            ))}
        </section>
      ) : null}
      {kind === "TEACHER" ? <TeacherClassroomsPanel /> : null}
      {kind === "EMPLOYEE" ? <EmployeeAttendancePanel /> : null}
    </main>
  );
}
