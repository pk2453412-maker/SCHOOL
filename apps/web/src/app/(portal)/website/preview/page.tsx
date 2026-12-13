import { SchoolWebsitePreviewView } from "@/features/portal/website-views";

export const dynamic = "force-dynamic";

export default function SchoolWebsitePreviewPage() {
  return <SchoolWebsitePreviewView basePath="/website" />;
}
