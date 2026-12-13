import { SchoolWebsitePreviewView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default function PortalSchoolWebsitePreviewPage() {
  return <SchoolWebsitePreviewView basePath="/portal/website" />;
}
