import { SchoolPublishingView } from "@/features/portal/publishing-views";

export const dynamic = "force-dynamic";

export default function SchoolWebsitePublishingPage() {
  return <SchoolPublishingView basePath="/website" mode="publishing" />;
}
