import { SchoolPublishingView } from "@/features/portal/publishing-views";

export const dynamic = "force-dynamic";

export default function PortalWebsitePublishingPage() {
  return <SchoolPublishingView basePath="/portal/website" mode="publishing" />;
}
