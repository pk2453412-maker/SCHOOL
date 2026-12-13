import { SchoolWebsiteTemplatesView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default function PortalSchoolWebsiteTemplatesPage() {
  return <SchoolWebsiteTemplatesView basePath="/portal/website" />;
}
