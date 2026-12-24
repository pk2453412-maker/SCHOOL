import Link from "next/link";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { SystemSettingsWorkspace } from "@/features/platform/system-control-workspaces";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSystemSettings } from "@/server/platform/system-control.service";

export const dynamic = "force-dynamic";

export default async function MasterPlatformSettingsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const permission = await authorizePlatformPermission({ actor, permission: "platform.configuration.manage" });
  if (!permission.allowed || permission.scope !== "PLATFORM") return <AccessDeniedState />;
  const settings = await getPlatformSystemSettings(actor);
  return <PageContainer className="space-y-5">
    <PageHeader title="Master platform settings" description="Versioned Admin configuration for platform, school, subscription, security, backup and retention defaults." />
    <div className="flex flex-wrap gap-3 text-sm"><Link className="text-primary hover:underline" href="/admin/settings/company">Company profile and branding</Link><Link className="text-primary hover:underline" href="/admin/settings">Personal account settings</Link><Link className="text-primary hover:underline" href="/admin/system/backups">Backup policy</Link></div>
    <SystemSettingsWorkspace initialItems={settings.items as never} initialVersions={settings.versions as never} />
  </PageContainer>;
}
