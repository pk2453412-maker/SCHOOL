import { SchoolWebsitePagesView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default function PortalSchoolWebsitePagesPage() {
  return <SchoolWebsitePagesView basePath="/portal/website" />;
}
