import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { listTimetables } from "@/server/academics/academics-timetable.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TimetablesDirectoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("timetable.view")) return <AccessDeniedState />;

  const timetables = await listTimetables().catch(() => []);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Master Timetables & Auto-Scheduler"
        description="Build manually, run the self-hosted constraint solver, inspect conflicts, and publish immutable timetable versions."
      />
      <div className="flex flex-wrap gap-2">
        <Link href="/portal/academics/timetables/daily">
          <Button variant="outline" size="sm">Daily Schedule & Substitutes</Button>
        </Link>
      </div>
      {timetables.length === 0 ? (
        <EmptyState title="No master timetables created" description="Create a timetable via the Academics API or workspace setup to launch the visual builder." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {timetables.map((tt) => (
            <Card key={tt.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{tt.name}</CardTitle>
                  <Badge variant={tt.lifecycle_status === "PUBLISHED" ? "default" : "outline"}>{tt.lifecycle_status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{tt.branch_name} · {tt.code}</span>
                <Link href={`/portal/academics/timetables/${tt.id}`}>
                  <Button size="sm">Open Studio</Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
