import Link from "next/link";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsIndexPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  const links = [
    { href: "/portal/settings/school", title: "School profile", desc: "Official school identity, legal details, and contact info." },
    { href: "/portal/settings/branding", title: "Branding & logo", desc: "Safe public school logo and header identity." },
    { href: "/portal/settings/general", title: "Regional preferences", desc: "Timezone, default language, and ISO currency." },
    { href: "/portal/settings/branches", title: "Branches", desc: "Manage campus branches and branch assignments." },
    { href: "/portal/settings/academic-sessions", title: "Academic sessions", desc: "Manage terms, active year, and locked session policies." },
    { href: "/portal/settings/users", title: "Users & memberships", desc: "Directory, invitations, and account statuses." },
    { href: "/portal/settings/roles", title: "Roles & access", desc: "Predefined 25 templates, custom roles, overrides, and reviews." },
    { href: "/portal/settings/permissions", title: "Permission matrix", desc: "Inspect granted scopes and permission definitions." },
    { href: "/portal/settings/domains", title: "Custom domains", desc: "Custom hostnames, DNS verification, and TLS routing." },
    { href: "/portal/settings/notifications", title: "Notification preferences", desc: "Channel toggles and category opt-ins." },
    { href: "/portal/settings/security", title: "Account security", desc: "Two-factor status and active device sessions." },
    { href: "/portal/settings/preferences", title: "Workspace preferences", desc: "Dashboard layout and UI display defaults." },
  ];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="School settings workspace"
        description={`Organized governance, configuration, and account controls for ${workspace.branding.schoolName}.`}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="h-full transition hover:border-primary/40">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </PageContainer>
  );
}
