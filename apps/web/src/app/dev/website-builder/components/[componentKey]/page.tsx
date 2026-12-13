import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "@arclivo/ui";
import { ComponentDetailViewer } from "@/components/website-builder/ComponentDetailViewer";
import { buildStaticClientComponentCatalog } from "@/components/website-builder/component-catalog-client";

export default async function DevWebsiteBuilderComponentDetailPage({
  params,
}: {
  params: Promise<{ componentKey: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();

  const { componentKey } = await params;
  const decodedKey = decodeURIComponent(componentKey);
  const item = buildStaticClientComponentCatalog().find((c) => c.key === decodedKey);
  if (!item) notFound();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        eyebrow="Component Architecture Showcase"
        title={item.displayName}
        description={item.description}
      />
      <ComponentDetailViewer item={item} backHref="/dev/website-builder/components" backLabel="Back to All Components" />
    </PageContainer>
  );
}
