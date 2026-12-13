import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { runThreeSchoolAutomationSimulation } from "@/server/automation/demo-seed";

export const dynamic = "force-dynamic";

export default async function DevAutomationPlaygroundPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const sim = await runThreeSchoolAutomationSimulation();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Phase 26 Automation Sandbox Simulator"
        description="Development-only 3-school automation verification harness (blocked in production)."
      />
      <InlineAlert variant="warning">
        Simulated environment: tests run strictly in-memory without mutating real student or finance ledgers.
      </InlineAlert>
      <div className="grid gap-3 md:grid-cols-2">
        {sim.scenarios.map((sc, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">{sc.scenario}</CardTitle>
                <Badge variant={sc.passed ? "default" : "destructive"}>{sc.passed ? "PASS" : "FAIL"}</Badge>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground space-y-1">
              <div>Tenant profile: {sc.school}</div>
              <div>Outcome: {sc.outcome}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
