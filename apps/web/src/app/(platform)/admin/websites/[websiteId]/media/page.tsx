import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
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

          <div className="grid gap-3 md:grid-cols-4">
            {workspace.mediaLibrary.length === 0 ? (
              <Card className="md:col-span-4">
                <CardContent className="py-8 text-sm text-muted-foreground">
                  No website media assets uploaded for this school yet.
                </CardContent>
              </Card>
            ) : (
              workspace.mediaLibrary.map((asset) => (
                <Card key={asset.assetId}>
                  <CardHeader>
                    <CardTitle className="truncate text-sm">{asset.filename}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    <img
                      src={asset.variants?.thumb ?? asset.url}
                      alt={asset.alt}
                      className="h-28 w-full rounded object-cover bg-muted"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">{asset.category}</span>
                      <Badge variant={asset.approvedForPublic ? "success" : "secondary"}>
                        {asset.approvedForPublic ? "Approved" : "Draft Only"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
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
