import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getWebsiteTemplate } from "@arclivo/website-builder";
import { TemplateGalleryBrowser } from "@/components/website-builder/TemplateGalleryBrowser";

export default async function DevTemplateDetailPage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();

  const { templateId } = await params;
  const tpl = getWebsiteTemplate(decodeURIComponent(templateId));
  if (!tpl) notFound();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow={`Template Showcase · ${tpl.category}`}
        title={`${tpl.name} (${tpl.key}@v${tpl.version})`}
        description={tpl.description}
        actions={
          <Link
            href="/dev/website-builder/templates"
            className="inline-flex h-9 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
          >
            &larr; All Templates
          </Link>
        }
      />

      <Card>
        <CardHeader><CardTitle className="text-sm">Page Sections Blueprint ({tpl.pages.length} Pages)</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {tpl.pages.map((p) => (
            <div key={p.slug || "home"} className="rounded-lg border border-border p-3 text-xs">
              <p className="font-semibold">{p.title} <Badge variant="outline" className="ml-1">{p.layout}</Badge></p>
              <p className="mt-1 text-muted-foreground">
                {p.sections.map((s) => s.component ?? s.componentId).join(" · ")}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <TemplateGalleryBrowser
        mode="dev"
        initialSelectedKey={tpl.key}
        detailBaseHref="/dev/website-builder/templates"
      />
    </PageContainer>
  );
}
