import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { buildThreeSchoolAnalyticsDemoSummary } from "@/server/analytics/demo-seed";

export const dynamic = "force-dynamic";

export default function DevAnalyticsPlaygroundPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const demo = buildThreeSchoolAnalyticsDemoSummary();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Phase 27 Analytics & BI Developer Showcase"
        description="Development-only 3-school verification summary (automatically 404 in production)."
      />
      <InlineAlert variant="warning">
        Development harness active — blocked automatically with Next.js notFound() when NODE_ENV === production.
      </InlineAlert>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">Allowlisted Datasets</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{demo.datasetsVerified}</div></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">Built-In Report Templates</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{demo.builtInTemplatesVerified}</div></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">Role Dashboard Presets</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{demo.dashboardPresetsVerified}</div></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-xs text-muted-foreground">Security Firewalls</CardTitle></CardHeader>
          <CardContent><Badge>Tenant RLS &amp; SaaS Isolated</Badge></CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
