import { SchoolPortalBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default async function PortalWebsiteBuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; page?: string }>;
}) {
  const resolved = await searchParams;
  return (
    <SchoolPortalBuilderView
      basePath="/portal/website"
      pageId={resolved.page}
      initialSectionId={resolved.section ?? null}
    />
  );
}
