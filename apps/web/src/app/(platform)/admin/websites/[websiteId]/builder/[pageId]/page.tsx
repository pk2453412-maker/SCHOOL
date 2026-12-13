import { PlatformWebsiteBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default async function PlatformWebsitePageBuilderPage({
  params,
}: {
  params: Promise<{ websiteId: string; pageId: string }>;
}) {
  const { websiteId, pageId } = await params;
  return <PlatformWebsiteBuilderView websiteId={websiteId} pageId={pageId} />;
}
