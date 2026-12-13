import { SchoolCmsCatchAllView } from "@/features/portal/cms-views";

export const dynamic = "force-dynamic";

export default async function PortalWebsiteCmsCatchAllPage({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const { section } = await params;
  return <SchoolCmsCatchAllView basePath="/portal/website" section={section} />;
}
