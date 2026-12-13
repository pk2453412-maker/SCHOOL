import { PlatformWebsiteCmsView } from "@/features/platform/platform-website-cms-view";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteApprovalsCmsPage({
  params,
}: {
  params: Promise<{ websiteId: string }>;
}) {
  const { websiteId } = await params;
  return <PlatformWebsiteCmsView websiteId={websiteId} section="approvals" />;
}
