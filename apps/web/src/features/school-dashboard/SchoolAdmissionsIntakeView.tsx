"use client";

import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@arclivo/ui";

export function SchoolAdmissionsIntakeView({
  summaryCounts,
  applications,
  enquiries,
}: {
  summaryCounts: {
    enquiriesTotal: number;
    submittedCount: number;
    underReviewCount: number;
    acceptedNextStepCount: number;
  };
  applications: Array<{
    id: string;
    referenceNumber: string;
    studentName: string;
    applyingClass: string;
    academicSession: string;
    branchName: string | null;
    status: string;
    submittedAt: string;
    enrollmentConverted?: boolean;
  }>;
  enquiries: Array<{
    id: string;
    referenceCode: string;
    guardianName: string;
    interestedClass: string;
    branchName: string | null;
    createdAt: string;
  }>;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Enquiries</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{summaryCounts.enquiriesTotal}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Submitted</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{summaryCounts.submittedCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Under review</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{summaryCounts.underReviewCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Accepted next step</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{summaryCounts.acceptedNextStepCount}</p>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-4 py-3 text-xs">
        <span className="text-muted-foreground">
          Full admission review queue, CSV export, and application configuration run in the integrated CMS Intake module. Enrolled student record conversion launches in Phase 17.
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/portal/students/new">
            <Button size="sm">Walk-In Admission Wizard</Button>
          </Link>
          <Link href="/portal/admissions/history">
            <Button size="sm" variant="outline">Conversion History</Button>
          </Link>
          <Link href="/portal/website/cms/admissions/applications">
            <Button size="sm" variant="outline" className="gap-1.5">
              CMS Applications <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </Link>
          <Link href="/portal/website/cms/admissions/enquiries">
            <Button size="sm" variant="ghost">
              Enquiries
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Recent authorized admission applications</CardTitle>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <EmptyState
              title="No admission applications in current scope"
              description="Submitted public website admission applications matching your branch scope will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Ref #</th>
                    <th className="py-2 pr-3 font-medium">Applicant</th>
                    <th className="py-2 pr-3 font-medium">Class</th>
                    <th className="py-2 pr-3 font-medium">Branch</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Submitted</th>
                    <th className="py-2 text-right font-medium">Workflow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {applications.map((app) => (
                    <tr key={app.id}>
                      <td className="py-2.5 pr-3 font-medium">{app.referenceNumber}</td>
                      <td className="py-2.5 pr-3">{app.studentName}</td>
                      <td className="py-2.5 pr-3">{app.applyingClass}</td>
                      <td className="py-2.5 pr-3">{app.branchName ?? "School-wide"}</td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="outline">{app.status.replace(/_/g, " ")}</Badge>
                      </td>
                      <td className="py-2.5 tabular-nums text-muted-foreground">
                        {app.submittedAt.slice(0, 10)}
                      </td>
                      <td className="py-2.5 text-right">
                        <Link href={`/portal/admissions/applications/${app.id}`}>
                          <Button size="sm" variant={app.status === "ACCEPTED_FOR_NEXT_STEP" && !app.enrollmentConverted ? "default" : "ghost"}>
                            {app.enrollmentConverted ? "Converted" : app.status === "ACCEPTED_FOR_NEXT_STEP" ? "Convert to Student" : "Inspect"}
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Recent admission enquiries</CardTitle>
        </CardHeader>
        <CardContent>
          {enquiries.length === 0 ? (
            <p className="py-3 text-xs text-muted-foreground">No enquiries received for this scope yet.</p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {enquiries.map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-foreground">
                      {e.referenceCode} · {e.guardianName}
                    </p>
                    <p className="text-muted-foreground">
                      Class: {e.interestedClass} · {e.branchName ?? "All campuses"}
                    </p>
                  </div>
                  <span className="tabular-nums text-muted-foreground">{e.createdAt.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-dashed bg-muted/20">
        <CardContent className="flex items-center justify-between gap-3 p-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            Applications marked `ACCEPTED_FOR_NEXT_STEP` can now be atomically converted into permanent Student records inside the Phase 17 workflow.
          </span>
          <Badge variant="outline">Phase 17 Active</Badge>
        </CardContent>
      </Card>
    </div>
  );
}
