import Link from "next/link";
import { ArrowRight, BookOpen, BriefcaseBusiness, GraduationCap, UsersRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { getSelfServiceHome } from "@/server/workspace/self-service.service";

const portals = {
  STUDENT: {
    title: "Student workspace",
    description: "Your learning, attendance, and published academic information.",
    icon: GraduationCap,
    href: "/portal/student",
  },
  PARENT: {
    title: "Parent workspace",
    description: "Verified information and school updates for your children.",
    icon: UsersRound,
    href: "/portal/parent",
  },
  TEACHER: {
    title: "Teacher workspace",
    description: "Your authorized teaching assignments and classroom work.",
    icon: BookOpen,
    href: "/portal/teacher",
  },
  EMPLOYEE: {
    title: "Employee workspace",
    description: "Your personal attendance, leave, documents, and payslips.",
    icon: BriefcaseBusiness,
    href: "/portal/employee",
  },
} as const;

export default async function SelfServicePage() {
  const data = await getSelfServiceHome();
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
      <header className="space-y-1">
        <p className="text-muted-foreground text-sm">{data.school.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Your school workspaces</h1>
        <p className="text-muted-foreground text-sm">
          Choose a workspace linked to your verified school account.
        </p>
      </header>
      {data.note ? (
        <div role="status" className="border-border bg-muted/40 rounded-lg border p-4 text-sm">
          {data.note}
        </div>
      ) : null}
      <section aria-label="Available workspaces" className="grid gap-4 sm:grid-cols-2">
        {data.availableWorkspaces.map((kind) => {
          const item = portals[kind];
          const Icon = item.icon;
          return (
            <Card key={kind}>
              <CardHeader>
                <div className="bg-muted text-primary flex size-10 items-center justify-center rounded-lg">
                  <Icon aria-hidden="true" className="size-5" />
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">{item.description}</p>
                {kind === "STUDENT"
                  ? data.identities.student.map((student) => (
                      <p key={student.id} className="text-sm">
                        {student.name} · {student.admission_number}
                        {student.class_name
                          ? ` · ${student.class_name}${student.section_name ? `, ${student.section_name}` : ""}`
                          : ""}
                      </p>
                    ))
                  : null}
                {kind === "PARENT"
                  ? data.identities.children.map((child) => (
                      <p key={child.relationship_id} className="text-sm">
                        {child.name} · {child.admission_number}
                      </p>
                    ))
                  : null}
                {kind === "EMPLOYEE" && data.identities.employee ? (
                  <p className="text-sm">
                    {data.identities.employee.name} · {data.identities.employee.employee_number}
                  </p>
                ) : null}
                {kind === "TEACHER" ? (
                  <p className="text-muted-foreground text-xs">
                    Teaching access follows your current school role and assignments.
                  </p>
                ) : null}
                <Link
                  className="text-primary focus-visible:ring-ring inline-flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                  href={item.href}
                >
                  Open workspace <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </section>
    </main>
  );
}
