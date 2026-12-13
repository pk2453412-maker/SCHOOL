import { notFound } from "next/navigation";
import { SchoolPublishingView } from "@/features/portal/publishing-views";

export const dynamic = "force-dynamic";

export default async function PortalWebsiteVersionsPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  if (slug && slug.length > 1) notFound();
  const releaseId = slug?.[0];
  return (
    <SchoolPublishingView
      basePath="/portal/website"
      mode={releaseId ? "version-detail" : "versions"}
      releaseId={releaseId}
    />
  );
}
