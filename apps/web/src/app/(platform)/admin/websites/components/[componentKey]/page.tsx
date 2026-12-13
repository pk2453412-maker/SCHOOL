import { notFound } from "next/navigation";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { ComponentDetailViewer } from "@/components/website-builder/ComponentDetailViewer";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getComponentMetadataDetail } from "@/server/website-component-library.service";

export const dynamic = "force-dynamic";

export default async function PlatformComponentDetailPage({
  params,
}: {
  params: Promise<{ componentKey: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return <PageContainer><AccessDeniedState /></PageContainer>;

  const prisma = getPrismaClient();
  const view = await withPlatformTransaction(
    prisma,
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    async (tx) =>
      authorizePlatformPermissionInTransaction(tx, {
        actor,
        permission: "platform.websites.templates.view",
      }),
  );
  if (!view.allowed) return <PageContainer><AccessDeniedState /></PageContainer>;

  const { componentKey } = await params;
  const detail = await getComponentMetadataDetail(decodeURIComponent(componentKey));
  if (!detail) notFound();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Component Architecture Inspector"
        title={detail.displayName}
        description={detail.description}
      />
      <ComponentDetailViewer item={detail} backHref="/admin/websites/components" />
    </PageContainer>
  );
}
