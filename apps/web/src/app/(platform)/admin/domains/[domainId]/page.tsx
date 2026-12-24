import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { PlatformDomainWorkflow } from "@/features/platform/PlatformDomainWorkflow";

export const dynamic = "force-dynamic";

export default async function PlatformDomainDetailPage({ params }: { params: Promise<{ domainId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const decision = await authorizePlatformPermission({ actor, permission: "platform.domains.view" });
  if (!decision.allowed || decision.scope !== "PLATFORM") return <AccessDeniedState />;
  const { domainId } = await params;
  const domain = await withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    (tx) => tx.domain.findUnique({
      where: { id: domainId },
      include: {
        school: { select: { id: true, name: true, slug: true } },
        challenges: { where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 1, select: { recordName: true } },
        certificates: true,
        healthSnapshots: { orderBy: { checkedAt: "desc" }, take: 20 },
        lifecycleEvents: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    }),
  );
  if (!domain) return <PageContainer><PageHeader title="Domain not found" description="No domain matches this platform identifier." /></PageContainer>;
  return (
    <PageContainer className="space-y-5">
      <PageHeader title={domain.hostname} description={`${domain.school.name} (${domain.school.slug})`} />
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3"><CardTitle>Overview</CardTitle><Badge variant={domain.routingStatus === "ACTIVE" ? "success" : "secondary"}>{domain.routingStatus}</Badge></CardHeader>
        <CardContent className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
          <p>Lifecycle: {domain.lifecycleStatus}</p><p>Ownership: {domain.verificationStatus}</p>
          <p>DNS: {domain.dnsStatus}</p><p>Certificate: {domain.certificateStatus}</p>
          <p>Primary: {domain.isPrimary ? "Yes" : "No"}</p><p>Last checked: {domain.lastCheckedAt?.toISOString() ?? "Not checked"}</p>
        </CardContent>
      </Card>
      <PlatformDomainWorkflow domain={{
        id: domain.id,
        hostname: domain.hostname,
        verificationStatus: domain.verificationStatus,
        dnsStatus: domain.dnsStatus,
        routingStatus: domain.routingStatus,
        certificateStatus: domain.certificateStatus,
        pendingChallengeRecordName: domain.challenges[0]?.recordName ?? null,
      }} />
      <Card>
        <CardHeader><CardTitle>Recent health</CardTitle></CardHeader>
        <CardContent>{domain.healthSnapshots.length === 0 ? <p className="text-sm text-muted-foreground">No health snapshots.</p> : (
          <div className="space-y-2">{domain.healthSnapshots.map((snapshot) => <div key={snapshot.id} className="flex justify-between gap-3 border-b border-border pb-2 text-sm"><span>{snapshot.status}</span><span className="text-muted-foreground">{snapshot.checkedAt.toISOString()}</span></div>)}</div>
        )}</CardContent>
      </Card>
    </PageContainer>
  );
}
