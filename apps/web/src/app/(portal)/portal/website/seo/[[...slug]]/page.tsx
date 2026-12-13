import { SchoolSeoCatchAllView } from "@/features/portal/publishing-views";

export const dynamic = "force-dynamic";

export default async function PortalWebsiteSeoPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  return <SchoolSeoCatchAllView basePath="/portal/website" slug={slug} />;
}
