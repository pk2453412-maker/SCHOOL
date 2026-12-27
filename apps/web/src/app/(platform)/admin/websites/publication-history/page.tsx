import { PlatformGlobalPublishingCenterView } from "@/features/platform/platform-publishing-views";

export const dynamic = "force-dynamic";

export default function PlatformPublicationHistoryPage({searchParams}: {searchParams: Promise<{page?: string}>}) {
  return <PlatformGlobalPublishingCenterView searchParams={searchParams} section="history" />;
}
