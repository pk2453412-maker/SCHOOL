import Link from "next/link";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { WebsiteMediaFilterGrid } from "@/components/website-builder/WebsiteMediaFilterGrid";
import { resolveBuilderActor, loadBuilderWorkspaceData, WebsiteBuilderServiceError } from "@/server/website-builder.service";

export const dynamic = "force-dynamic";

export default async function PlatformWebsiteMediaPage({
  params,
}: {
  params: Promise<{ websiteId: string }>;
}) {
  const actorCtx = await resolveBuilderActor();
  if (!actorCtx || actorCtx.kind !== "platform") {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const render = await (async () => {
    try {
      const { websiteId } = await params;
      const workspace = await loadBuilderWorkspaceData(actorCtx, websiteId);

      return function renderView() { return (
        <PageContainer className="space-y-6">
          <PageHeader
            eyebrow="Platform Website Media"
            title={`${workspace.document.schoolName} Media Library`}
            description="VPS-stored school website assets. Only approved public assets render on public websites; private school records remain inaccessible."
            actions={
              <Link
                href={`/admin/websites/${websiteId}/builder`}
                className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Open Visual Builder
              </Link>
            }
          />

          <WebsiteMediaFilterGrid assets={workspace.mediaLibrary} />
        </PageContainer>
      ); };
    } catch (err) {
      if (err instanceof WebsiteBuilderServiceError && err.status === 403) {
        return function renderView() { return (
          <PageContainer>
            <AccessDeniedState />
          </PageContainer>
        ); };
      }
      throw err;
    }
  })();
  return render();
}
