import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getWebsiteTemplate } from "@arclivo/website-builder";
import { TemplateGalleryBrowser } from "@/components/website-builder/TemplateGalleryBrowser";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformWebsiteTemplates, PlatformWebsiteError } from "@/server/platform/platform-website.service";

export const dynamic = "force-dynamic";

export default async function PlatformTemplateDetailPage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const render = await (async () => {
    try {
      await listPlatformWebsiteTemplates(actor);
      const { templateId } = await params;
      const tpl = getWebsiteTemplate(decodeURIComponent(templateId));
      if (!tpl) notFound();

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow={`Template Specification · ${tpl.category}`}
            title={`${tpl.name} (${tpl.key}@v${tpl.version})`}
            description={tpl.description}
            actions={
              <Link
                href="/admin/websites/templates"
                className="inline-flex h-9 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
              >
                &larr; All Templates
              </Link>
            }
          />

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="text-sm">Layout &amp; Navigation</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                <p>Header: <strong className="text-foreground">{tpl.headerVariant}</strong></p>
                <p>Footer: <strong className="text-foreground">{tpl.footerVariant}</strong></p>
                <p>Pages included: <strong className="text-foreground">{tpl.pages.length}</strong></p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Commercial Tier</CardTitle></CardHeader>
              <CardContent className="flex items-center gap-2 text-xs">
                <Badge variant={tpl.isPremium ? "warning" : "secondary"}>
                  {tpl.isPremium ? "Premium Entitlement" : "Standard Plan Included"}
                </Badge>
                <Badge variant="success">Version {tpl.version}</Badge>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Included Page Blueprints</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {tpl.pages.map((p) => (
                  <Badge key={p.slug || "home"} variant="outline">
                    {p.title} ({p.sections.length})
                  </Badge>
                ))}
              </CardContent>
            </Card>
          </div>

          <TemplateGalleryBrowser
            mode="platform"
            initialSelectedKey={tpl.key}
            detailBaseHref="/admin/websites/templates"
          />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof PlatformWebsiteError && error.status === 403) {
        return function renderView() { return <PageContainer><AccessDeniedState /></PageContainer>; };
      }
      throw error;
    }
  })();
  return render();
}
