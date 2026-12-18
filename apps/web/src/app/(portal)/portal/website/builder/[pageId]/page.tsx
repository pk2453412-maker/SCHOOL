import { SchoolPortalBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default async function PortalWebsitePageBuilderPage({
  params,
  searchParams,
}: {
  params: Promise<{ pageId: string }>;
  searchParams: Promise<{ section?: string }>;
}) {
  const [{ pageId }, resolved] = await Promise.all([params, searchParams]);
  return (
    <SchoolPortalBuilderView
      basePath="/portal/website"
      pageId={pageId}
      initialSectionId={resolved.section ?? null}
    />
  );
}
