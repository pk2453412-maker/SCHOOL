import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { generatePhase13InventoryManifest } from "@arclivo/website-builder";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

const CATEGORY_TARGETS: Record<string, number> = {
  headers: 10,
  footers: 10,
  hero: 20,
  about: 10,
  academics: 10,
  facilities: 10,
  gallery: 10,
  testimonials: 5,
  admissions: 10,
  contact: 10,
  statistics: 5,
  announcements: 5,
  additional: 15,
};

export default async function PlatformComponentCategoriesPage() {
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

  const manifest = generatePhase13InventoryManifest();
  const rows = [
    { key: "headers", label: "Headers", count: manifest.counts.headers, target: CATEGORY_TARGETS.headers },
    { key: "footers", label: "Footers", count: manifest.counts.footers, target: CATEGORY_TARGETS.footers },
    ...Object.entries(manifest.counts.bySectionCategory).map(([key, count]) => ({
      key,
      label: key.charAt(0).toUpperCase() + key.slice(1),
      count,
      target: CATEGORY_TARGETS[key] ?? count,
    })),
  ];

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Registry Completeness Matrix"
        title="Component Categories & Targets"
        description={`Registered ${manifest.counts.totalComponents} total components across headers, footers, and sections (${manifest.counts.templates} templates; incomplete: ${manifest.incompleteComponents.length}).`}
        actions={
          <Link
            href="/admin/websites/components"
            className="inline-flex h-9 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
          >
            &larr; Component Library
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => (
          <Card key={row.key}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{row.label}</CardTitle>
                <Badge variant={row.count >= (row.target ?? 0) ? "success" : "warning"}>
                  {row.count} / {row.target}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Validated schema &amp; editor metadata ready in registry.
            </CardContent>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
