import { notFound } from "next/navigation";
import { AccessDeniedState, InlineAlert, PageContainer } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { loadPublishingClientProps } from "@/features/portal/publishing-views";
import { WebsitePublishingPortalClient } from "@/components/publishing/WebsitePublishingPortalClient";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteVersionDetailPage({
  params,
}: {
  params: Promise<{ websiteId: string; releaseId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const { websiteId, releaseId } = await params;

  const render = await (async () => {
    try {
      const props = await loadPublishingClientProps({
        mode: "version-detail",
        websiteId,
        schoolName: "School Website",
        currentUserId: actor.userId,
        baseRoutePrefix: `/admin/websites/${websiteId}`,
        releaseId,
      });
      if (!props.selectedRelease) notFound();
      return function renderView() { return (
        <PageContainer className="py-6">
          <WebsitePublishingPortalClient {...props} />
        </PageContainer>
      ); };
    } catch (err) {
      if (err instanceof WebsitePublishingError && err.status === 404) notFound();
      return function renderView() { return <PageContainer><InlineAlert variant="error" title="Error loading release">{err instanceof Error ? err.message : "Failed"}</InlineAlert></PageContainer>; };
    }
  })();
  return render();
}
