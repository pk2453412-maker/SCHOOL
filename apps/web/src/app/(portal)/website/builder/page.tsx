import { SchoolPortalBuilderView } from "@/features/website-builder/BuilderRouteView";

export const dynamic = "force-dynamic";

export default async function WebsiteBuilderPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; page?: string }>;
}) {
  const resolved = await searchParams;
  return (
    <SchoolPortalBuilderView
      basePath="/website"
      pageId={resolved.page}
      initialSectionId={resolved.section ?? null}
    />
  );
}
