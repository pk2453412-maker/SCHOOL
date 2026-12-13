import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { ComponentLibraryManager } from "@/components/website-builder/ComponentLibraryManager";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listComponentMetadataCatalog } from "@/server/website-component-library.service";

export const dynamic = "force-dynamic";

export default async function PlatformComponentLibraryPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return <PageContainer><AccessDeniedState /></PageContainer>;

  const prisma = getPrismaClient();
  const perms = await withPlatformTransaction(
    prisma,
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    async (tx) => {
      const view = await authorizePlatformPermissionInTransaction(tx, {
        actor,
        permission: "platform.websites.templates.view",
      });
      const manage = await authorizePlatformPermissionInTransaction(tx, {
        actor,
        permission: "platform.websites.manage_templates",
      });
      return { canView: view.allowed, canManage: manage.allowed };
    },
  );

  if (!perms.canView) {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }

  const { items, manifest } = await listComponentMetadataCatalog({ includeNonActive: true });

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow={`Enterprise Registry · ${manifest.counts.totalComponents} Registered Components`}
        title="Platform Component Library Management"
        description="Inspect schema-validated website sections, headers, and footers, preview responsive wireframes, and manage lifecycle status or commercial tier overrides."
      />
      <ComponentLibraryManager
        items={items.map((item) => ({
          key: item.key,
          version: item.version,
          kind: item.kind,
          category: item.category,
          displayName: item.displayName,
          description: item.description,
          editorFieldCount: item.editorFields.length,
          tags: item.tags,
          lifecycleStatus: item.lifecycleStatus,
          entitlementTier: item.entitlementTier,
          isPremium: item.isPremium,
          displayOrder: item.displayOrder,
          thumbnailDataUri: item.thumbnailDataUri,
        }))}
        detailBaseHref="/admin/websites/components"
        categoriesHref="/admin/websites/components/categories"
        canEditMetadata={perms.canManage}
      />
    </PageContainer>
  );
}
