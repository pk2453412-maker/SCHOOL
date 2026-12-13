import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { generatePhase13InventoryManifest } from "@arclivo/website-builder";
import { ComponentLibraryManager } from "@/components/website-builder/ComponentLibraryManager";
import { buildStaticClientComponentCatalog } from "@/components/website-builder/component-catalog-client";

export default function WebsiteBuilderComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();

  const manifest = generatePhase13InventoryManifest();
  const items = buildStaticClientComponentCatalog().map((item) => ({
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
  }));

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Phase 13 Component Registry Showcase"
        title={`${manifest.counts.sections} Section Components, ${manifest.counts.headers} Headers & ${manifest.counts.footers} Footers`}
        description="Inspect all registered functional website components, strict Zod default configurations, thumbnail wireframes, and schema-driven editor fields."
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs uppercase text-muted-foreground">Total Registered</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{manifest.counts.totalComponents}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs uppercase text-muted-foreground">Headers / Footers</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{manifest.counts.headers} / {manifest.counts.footers}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs uppercase text-muted-foreground">Section Variants</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{manifest.counts.sections}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs uppercase text-muted-foreground">Completeness</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-2">
            <Badge variant={manifest.incompleteComponents.length === 0 ? "success" : "warning"}>
              {manifest.incompleteComponents.length === 0 ? "100% Complete" : `${manifest.incompleteComponents.length} Incomplete`}
            </Badge>
          </CardContent>
        </Card>
      </div>

      <ComponentLibraryManager
        items={items}
        detailBaseHref="/dev/website-builder/components"
      />
    </PageContainer>
  );
}
