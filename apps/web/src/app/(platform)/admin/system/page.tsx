import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSystemHealth } from "@/server/platform/platform-monitoring.service";

function badgeVariant(status: string) {
  if (status === "HEALTHY") return "success" as const;
  if (status === "DEGRADED") return "warning" as const;
  if (status === "UNAVAILABLE") return "destructive" as const;
  return "secondary" as const;
}

export default async function PlatformSystemPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const decision = await authorizePlatformPermission({ actor, permission: "platform.system.health" });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }
  const health = await getPlatformSystemHealth(actor);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="System health"
        description="Read-only checks using the application database pool and Redis PING. Host, worker, and backup collectors are not configured."
      />
      <p className="text-xs text-muted-foreground">
        Checked {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(health.checkedAt))}
      </p>
      <section className="grid gap-4 md:grid-cols-2">
        {health.services.map((service) => (
          <Card key={service.service}>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>{service.service}</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">{service.metricSource}</p>
              </div>
              <Badge variant={badgeVariant(service.status)}>{service.status}</Badge>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{service.summary}</p>
              <p className="mt-3 text-xs text-muted-foreground">
                {service.responseTimeMs === null ? "Response time not measured" : `${service.responseTimeMs} ms`}
                {service.lastCheckedAt ? ` · ${new Intl.DateTimeFormat(undefined, { timeStyle: "medium" }).format(new Date(service.lastCheckedAt))}` : ""}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        {[
          { title: "Host metrics", details: health.hostMetrics },
          { title: "Background workers", details: health.workers },
          { title: "Backup verification", details: health.backups },
          { title: "Physical storage capacity", details: health.storageCapacity },
        ].map(({ title, details }) => (
          <Card key={title}>
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle>{title}</CardTitle>
              <Badge variant={badgeVariant(details.status)}>{details.status}</Badge>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{details.summary}</p>
              <p className="mt-3 text-xs text-muted-foreground">{details.metricSource}</p>
            </CardContent>
          </Card>
        ))}
      </section>
      <Card>
        <CardHeader><CardTitle>Monitoring boundary</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>Database connection health and a Redis ping are checked on demand. Detailed PostgreSQL internals and Redis keys are not exposed.</p>
          <p>Physical VPS capacity, CPU/RAM, queue depths, and verified backup manifests require isolated collectors that are not configured in this workspace.</p>
          <p>Tracked file usage is a metadata aggregate on the platform dashboard; it is not a measurement of disk capacity or private file content.</p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
