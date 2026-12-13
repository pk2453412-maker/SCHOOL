import { SchoolSeoCatchAllView } from "@/features/portal/publishing-views";

export const dynamic = "force-dynamic";

export default async function SchoolWebsiteSeoPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  return <SchoolSeoCatchAllView basePath="/website" slug={slug} />;
}
