import { PlatformWebsitePublishingView } from "@/features/platform/platform-publishing-views";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteAnalyticsPage({
  params,
}: {
  params: Promise<{ websiteId: string }>;
}) {
  const { websiteId } = await params;
  return <PlatformWebsitePublishingView websiteId={websiteId} mode="analytics" />;
}
