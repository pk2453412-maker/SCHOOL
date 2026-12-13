import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { runThreeSchoolExaminationSimulation } from "@/server/examinations/demo-seed";

export const dynamic = "force-dynamic";

export default async function DevExaminationsPlaygroundPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const schools = runThreeSchoolExaminationSimulation();

  return (
    <PageContainer className="space-y-6 py-8">
      <PageHeader
        title="Phase 22 Development Playground — Three-School Examination & Result Verification"
        description="Deterministic verification across three isolated fictional schools: weighted term assessments, theory/practical split components, GPA computation, interleaved seating, supplementary replacement, and 10 unified report card templates."
      />
      <InlineAlert variant="info" title="Sandbox-only verification harness">
        Disabled automatically in production via notFound(). No student records or marks are fabricated on live routes.
      </InlineAlert>
      <div className="grid gap-5 lg:grid-cols-3">
        {schools.map((s) => (
          <Card key={s.schoolCode} className="border-border">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{s.schoolName}</CardTitle>
                <Badge variant="outline">{s.schoolCode}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">Pattern: {s.pattern} • Currency: {s.currency}</p>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between"><span>Examination</span><span className="font-medium text-foreground">{s.examName}</span></div>
              <div className="flex justify-between"><span>Weighted Percentage</span><span className="font-mono font-semibold tabular-nums">{s.weightedAggregatePct}%</span></div>
              <div className="flex justify-between"><span>Calculated Score</span><span className="font-mono font-semibold tabular-nums">{s.calculatedPercentage}% ({s.overallGrade ?? "N/A"})</span></div>
              <div className="flex justify-between"><span>GPA (Policy-Enabled Only)</span><span className="font-mono tabular-nums">{s.gpa !== null ? s.gpa.toFixed(2) : "Disabled"}</span></div>
              <div className="flex justify-between"><span>Seating Seats Allocated</span><span className="font-mono tabular-nums">{s.seatingAssignedCount}</span></div>
              <div className="flex justify-between"><span>Supplementary Best Score</span><span className="font-mono tabular-nums">{s.supplementarySelectedMarks}</span></div>
              <div className="flex justify-between"><span>Report Card Templates</span><span className="font-mono tabular-nums">{s.reportCardTemplatesCount}</span></div>
              <div className="mt-3 flex flex-wrap gap-1.5 pt-2">
                <Badge variant="default">Result: {s.resultStatus}</Badge>
                <Badge variant="outline">Isolated: {s.isolatedFromPeers ? "STRICT TENANT" : "FAILED"}</Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
