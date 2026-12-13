import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { buildMultiSchoolLmsSimulation } from "@/server/lms/demo-seed";

export const dynamic = "force-dynamic";

export default async function DevLmsPlaygroundPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const simulations = buildMultiSchoolLmsSimulation();

  return (
    <PageContainer className="space-y-6 py-8">
      <PageHeader
        title="Phase 23 Development Playground — Three-School LMS & Homework Verification"
        description="Deterministic verification across three isolated school LMS configurations: digital classrooms, structured block courses, rubric homework/assignments, and server-timed quizzes."
      />
      <InlineAlert variant="info" title="Sandbox-only verification route">
        Automatically disabled in production via notFound(). Keeps student submissions, quiz answer keys, and private media tenant-isolated.
      </InlineAlert>
      <div className="grid gap-5 lg:grid-cols-3">
        {simulations.map((sim) => (
          <Card key={sim.schoolName} className="border-border">
            <CardHeader>
              <CardTitle className="text-base">{sim.schoolName}</CardTitle>
              <p className="text-xs text-muted-foreground">{sim.boardPattern}</p>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Digital Classrooms</span>
                <Badge variant="outline">{sim.classroomsCreated}</Badge>
              </div>
              <div className="flex justify-between">
                <span>Published Courses</span>
                <Badge variant="outline">{sim.coursesPublished}</Badge>
              </div>
              <div className="flex justify-between">
                <span>Homework &amp; Assignments</span>
                <Badge variant="outline">{sim.assignmentsCreated}</Badge>
              </div>
              <div className="flex justify-between">
                <span>Online Quizzes</span>
                <Badge variant="outline">{sim.quizzesCreated}</Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
