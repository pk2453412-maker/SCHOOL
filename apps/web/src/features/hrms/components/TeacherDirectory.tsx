"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, InlineAlert } from "@arclivo/ui";
import { EmployeeAvatar, EmployeeStatus } from "./EmployeeStatus";

export interface TeacherDirectoryRow {
  id: string;
  employee_code: string;
  display_name: string;
  branch_name: string | null;
  department_name: string | null;
  designation_name: string | null;
  status: string;
  subject_expertise?: string[] | null;
  highest_qualification?: string | null;
  years_teaching_experience?: string | number | null;
}

export function TeacherDirectory({
  teachers,
  canManagePublicProfile,
}: {
  teachers: TeacherDirectoryRow[];
  canManagePublicProfile: boolean;
}) {
  const [notice, setNotice] = useState<string | null>(null);

  const proposePublicDraft = async (employeeId: string, name: string) => {
    setNotice(null);
    const res = await fetch(`/api/v1/school/employees/${employeeId}/public-profile`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      setNotice(json.error?.message ?? "Unable to create CMS teacher profile draft.");
      return;
    }
    setNotice(`Public teacher profile draft prepared in CMS for ${name} (private salary & phone excluded).`);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
        <div>
          <CardTitle className="text-base font-semibold">Teaching faculty directory ({teachers.length})</CardTitle>
          <p className="text-xs text-muted-foreground">
            Unified view of active teaching employees. Timetable &amp; class scheduling allocations finalize in Phase 19.
          </p>
        </div>
        <Link href="/portal/employees/new" className="text-xs font-medium text-indigo-600 hover:underline">
          Register teacher
        </Link>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        {notice ? <InlineAlert message={notice} /> : null}
        {teachers.length === 0 ? (
          <EmptyState title="No teachers registered" description="Register an employee with Teaching Staff category to appear here." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {teachers.map((t) => (
              <div key={t.id} className="flex flex-col justify-between rounded-lg border border-border bg-card p-3.5">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <EmployeeAvatar displayName={t.display_name} />
                      <div>
                        <Link href={`/portal/employees/${t.id}`} className="text-sm font-semibold hover:text-indigo-600">
                          {t.display_name}
                        </Link>
                        <p className="text-[11px] text-muted-foreground">
                          {t.designation_name ?? "Teacher"} · {t.employee_code}
                        </p>
                      </div>
                    </div>
                    <EmployeeStatus status={t.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Dept: {t.department_name ?? "Academics"} · Branch: {t.branch_name ?? "Main"}
                  </p>
                  {t.highest_qualification ? (
                    <p className="text-xs text-muted-foreground">Qualification: {t.highest_qualification}</p>
                  ) : null}
                  <div className="flex flex-wrap gap-1">
                    {(Array.isArray(t.subject_expertise) ? t.subject_expertise : []).slice(0, 4).map((subj) => (
                      <Badge key={subj} variant="secondary" className="text-[10px]">{subj}</Badge>
                    ))}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                  <Link href={`/portal/employees/${t.id}`} className="text-xs font-medium text-indigo-600 hover:underline">
                    Open profile
                  </Link>
                  {canManagePublicProfile && t.status === "ACTIVE" ? (
                    <Button variant="outline" size="sm" onClick={() => proposePublicDraft(t.id, t.display_name)}>
                      CMS public draft
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
