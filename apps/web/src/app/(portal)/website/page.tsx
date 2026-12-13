import { SchoolWebsiteOverviewView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default function SchoolWebsitePage() {
  return <SchoolWebsiteOverviewView basePath="/website" />;
}
