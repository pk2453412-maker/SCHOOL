import { AccessDeniedState } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { requireQaPermission } from "@/server/qa/control-center/qa-access";
import { QaControlCenter } from "@/features/platform/qa/qa-control-center";

export const dynamic = "force-dynamic";

export default async function QaControlCenterPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try { await requireQaPermission(actor, "view"); }
  catch { return <AccessDeniedState />; }
  return <QaControlCenter section="overview" />;
}
