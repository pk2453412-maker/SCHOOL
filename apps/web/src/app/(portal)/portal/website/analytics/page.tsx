import { SchoolPublishingView } from "@/features/portal/publishing-views";

export const dynamic = "force-dynamic";

export default function PortalWebsiteAnalyticsPage() {
  return <SchoolPublishingView basePath="/portal/website" mode="analytics" />;
}
