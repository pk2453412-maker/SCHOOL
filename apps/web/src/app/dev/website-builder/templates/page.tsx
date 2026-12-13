import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { pageLayoutDefinitions, websiteTemplateRegistry } from "@arclivo/website-builder";
import { TemplateGalleryBrowser } from "@/components/website-builder/TemplateGalleryBrowser";

export default function WebsiteBuilderTemplatesPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Phase 13 Multi-Page Template System"
        title={`${websiteTemplateRegistry.length} Complete 7-Page School Website Templates`}
        description="Browse Premium, Traditional Academic, Kindergarten, Modern, and Specialized school templates, switch color variations live, and inspect responsive layout rendering."
      />

      <TemplateGalleryBrowser
        mode="dev"
        detailBaseHref="/dev/website-builder/templates"
      />

      <Card>
        <CardHeader>
          <CardTitle>Supported Page Layouts ({Object.keys(pageLayoutDefinitions).length})</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {Object.values(pageLayoutDefinitions).map((layout) => (
            <div key={layout.key} className="rounded-lg border border-border p-3">
              <p className="font-semibold">{layout.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{layout.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
