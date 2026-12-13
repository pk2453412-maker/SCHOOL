import { SchoolPortalBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default async function WebsitePageBuilderPage({
  params,
}: {
  params: Promise<{ pageId: string }>;
}) {
  const { pageId } = await params;
  return <SchoolPortalBuilderView basePath="/website" pageId={pageId} />;
}
