import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageContainer,
  PageHeader,
  type BadgeVariant,
} from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  getPlatformReadinessReport,
  type ReadinessCheckItem,
} from "@/server/platform/readiness.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

export const dynamic = "force-dynamic";

function badgeVariant(status: ReadinessCheckItem["status"] | string): BadgeVariant {
  if (status === "PASS" || status === "HEALTHY") return "success";
  if (status === "ATTENTION" || status === "DEGRADED") return "warning";
  if (status === "UNAVAILABLE") return "destructive";
  return "secondary";
}

export default async function PlatformReadinessPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  let report: Awaited<ReturnType<typeof getPlatformReadinessReport>>;
  try {
    report = await getPlatformReadinessReport(actor);
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) {
      return <AccessDeniedState />;
    }
    throw error;
  }

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Platform Production Readiness"
        description="Live runtime dependency health, storage access, security key presence, and external adapter states. Secrets and host paths are omitted."
      />

      <div className="grid gap-4 md:grid-cols-3">
        {report.coreServices.map((svc) => (
          <Card key={svc.service}>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">{svc.service}</CardTitle>
              <Badge variant={badgeVariant(svc.status)}>{svc.status}</Badge>
            </CardHeader>
            <CardContent className="text-muted-foreground space-y-1 text-sm">
              <p>{svc.summary}</p>
              <p className="text-xs">Source: {svc.metricSource}</p>
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">{report.storageCheck.label}</CardTitle>
            <Badge variant={badgeVariant(report.storageCheck.status)}>
              {report.storageCheck.status}
            </Badge>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">
            {report.storageCheck.summary}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Runtime Security & Migrations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.securityEnvChecks.map((item) => (
              <div
                key={item.key}
                className="border-border flex items-start justify-between gap-3 border-b pb-2 last:border-0"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-muted-foreground text-xs">{item.summary}</p>
                </div>
                <Badge variant={badgeVariant(item.status)}>{item.status}</Badge>
              </div>
            ))}
            <div className="border-border flex items-center justify-between border-t pt-2 text-sm">
              <span>Prisma SQL migrations on disk</span>
              <Badge variant="secondary">{report.migrationCount ?? "Unavailable"}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">External Integrations & Backups</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[report.backupCheck, ...report.externalAdapters].map((item) => (
              <div
                key={item.key}
                className="border-border flex items-start justify-between gap-3 border-b pb-2 last:border-0"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-muted-foreground text-xs">{item.summary}</p>
                </div>
                <Badge variant={badgeVariant(item.status)}>{item.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <p className="text-muted-foreground text-xs">
        Environment: {report.nodeEnv} · Checked at {report.checkedAt}
      </p>
    </PageContainer>
  );
}
