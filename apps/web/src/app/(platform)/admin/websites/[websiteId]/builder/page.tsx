import { PlatformWebsiteBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteBuilderPage({
  params,
}: {
  params: Promise<{ websiteId: string }>;
}) {
  const { websiteId } = await params;
  return <PlatformWebsiteBuilderView websiteId={websiteId} />;
}
