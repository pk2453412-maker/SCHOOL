import { SchoolWebsiteOverviewView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default function PortalSchoolWebsitePage() {
  return <SchoolWebsiteOverviewView basePath="/portal/website" />;
}
