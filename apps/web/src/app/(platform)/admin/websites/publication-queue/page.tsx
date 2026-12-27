import { PlatformGlobalPublishingCenterView } from "@/features/platform/platform-publishing-views";

export const dynamic = "force-dynamic";

export default function PlatformPublicationQueuePage({searchParams}: {searchParams: Promise<{page?: string}>}) {
  return <PlatformGlobalPublishingCenterView searchParams={searchParams} section="queue" />;
}
