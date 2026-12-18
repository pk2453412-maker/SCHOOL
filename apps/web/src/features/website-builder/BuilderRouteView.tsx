import Link from "next/link";
import { AccessDeniedState, InlineAlert, PageContainer } from "@arclivo/ui";
import { VisualBuilderWorkspace } from "@/components/website-builder/VisualBuilderWorkspace";
import { loadPublicCmsContextForSchool } from "@/server/cms/public-cms.service";
import {
  resolveBuilderActor,
  loadBuilderWorkspaceData,
  WebsiteBuilderServiceError,
} from "@/server/website-builder.service";

export async function PlatformWebsiteBuilderView({
  websiteId,
  pageId,
}: {
  websiteId: string;
  pageId?: string;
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
      const workspace = await loadBuilderWorkspaceData(actorCtx, websiteId);
      return function renderView() { return (
        <VisualBuilderWorkspace
          initialDocument={workspace.document}
          initialPageId={pageId}
          permissions={workspace.permissions}
          entitlements={workspace.entitlements}
          preferences={workspace.preferences}
          savedSections={workspace.savedSections}
          checkpoints={workspace.checkpoints}
          mediaLibrary={workspace.mediaLibrary}
          allowPlatformSavedSections={true}
          backHref={`/admin/websites/${websiteId}`}
        />
      ); };
    } catch (err) {
      if (err instanceof WebsiteBuilderServiceError) {
        if (err.status === 403) {
          return function renderView() { return (
            <PageContainer>
              <AccessDeniedState />
            </PageContainer>
          ); };
        }
        return function renderView() { return (
          <PageContainer className="py-10 space-y-4">
            <InlineAlert variant="danger" title={err.code} description={err.message} />
            <Link href="/admin/websites" className="text-sm font-medium underline">
              Return to Platform Websites
            </Link>
          </PageContainer>
        ); };
      }
      throw err;
    }
  })();
  return render();
}

export async function SchoolPortalBuilderView({
  basePath = "/portal/website",
  pageId,
  initialSectionId = null,
}: {
  basePath?: "/portal/website" | "/website";
  pageId?: string;
  initialSectionId?: string | null;
}) {
  const actorCtx = await resolveBuilderActor();
  if (!actorCtx || actorCtx.kind !== "school") {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const render = await (async () => {
    try {
      const [workspace, cmsCtx] = await Promise.all([
        loadBuilderWorkspaceData(actorCtx),
        loadPublicCmsContextForSchool(actorCtx.actor.schoolId!).catch(() => ({ collections: {} })),
      ]);
      return function renderView() { return (
        <VisualBuilderWorkspace
          initialDocument={workspace.document}
          initialPageId={pageId}
          permissions={workspace.permissions}
          entitlements={workspace.entitlements}
          preferences={workspace.preferences}
          savedSections={workspace.savedSections}
          checkpoints={workspace.checkpoints}
          mediaLibrary={workspace.mediaLibrary}
          allowPlatformSavedSections={false}
          backHref={basePath}
          cmsCollections={cmsCtx.collections}
          cmsPortalBasePath={basePath}
          previewHref={`${basePath}/preview`}
          initialSectionId={initialSectionId}
        />
      ); };
    } catch (err) {
      if (err instanceof WebsiteBuilderServiceError) {
        if (err.status === 403) {
          return function renderView() { return (
            <PageContainer>
              <AccessDeniedState />
            </PageContainer>
          ); };
        }
        return function renderView() { return (
          <PageContainer className="py-10 space-y-4">
            <InlineAlert variant="danger" title={err.code} description={err.message} />
            <Link href={basePath} className="text-sm font-medium underline">
              Return to School Website Studio
            </Link>
          </PageContainer>
        ); };
      }
      throw err;
    }
  })();
  return render();
}
