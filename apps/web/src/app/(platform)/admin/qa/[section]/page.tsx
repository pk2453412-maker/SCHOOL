import { AccessDeniedState } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { requireQaPermission } from "@/server/qa/control-center/qa-access";
import { QaControlCenter } from "@/features/platform/qa/qa-control-center";

export const dynamic = "force-dynamic";

export default async function QaControlCenterSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try { await requireQaPermission(actor, "view"); }
  catch { return <AccessDeniedState />; }
  const { section } = await params;
  return <QaControlCenter section={section} />;
}
