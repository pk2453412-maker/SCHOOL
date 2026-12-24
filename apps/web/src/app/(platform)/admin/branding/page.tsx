import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformWebsiteProjects } from "@/server/platform/platform-website.service";
import { listMobileAppsOverview } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export default async function PlatformBrandingCenterPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;

  const [websiteAccess, appAccess] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.websites.view" }),
    authorizePlatformPermission({ actor, permission: "platform.mobile_apps.view" }),
  ]);
  const canViewWebsites = websiteAccess.allowed && websiteAccess.scope === "PLATFORM";
  const canViewApps = appAccess.allowed && appAccess.scope === "PLATFORM";
  if (!canViewWebsites && !canViewApps) return <PageContainer><AccessDeniedState /></PageContainer>;

  const [websites, applications] = await Promise.all([
    canViewWebsites ? listPlatformWebsiteProjects(actor, { pageSize: 50 }) : Promise.resolve(null),
    canViewApps ? listMobileAppsOverview(actor) : Promise.resolve(null),
  ]);

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        eyebrow="Websites & school apps"
        title="Branding Center"
        description="Open each school's existing website theme and white-label application editors. Website and installed-app branding remain independently versioned."
        actions={<Link href="/admin/mobile-apps" className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted">Application Control Center</Link>}
      />

      {canViewWebsites && <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">School website branding</h2><p className="text-sm text-muted-foreground">Theme, header, footer, page layout, and website media are managed in each website workspace.</p></div>
        {!websites?.items.length ? <Card><CardContent className="py-8 text-sm text-muted-foreground">No website workspaces are available in your scope.</CardContent></Card> :
          <div className="grid gap-3 md:grid-cols-2">
            {websites.items.map((website) => <Card key={website.id}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div><CardTitle>{website.school?.name ?? website.name}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{website.templateKey} · {website._count.pages} pages</p></div>
                <Badge variant={website.publicationStatus === "PUBLISHED" ? "success" : website.publicationStatus === "SUSPENDED" ? "destructive" : "secondary"}>{website.publicationStatus}</Badge>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground" href={`/admin/websites/${website.id}/configuration`}>Edit website theme</Link>
                <Link className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted" href={`/admin/websites/${website.id}/media`}>Website media</Link>
              </CardContent>
            </Card>)}
          </div>}
      </section>}

      {canViewApps && <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">School application branding</h2><p className="text-sm text-muted-foreground">Logo, app icon, splash assets, and app palette are managed per immutable school application identity.</p></div>
        {!applications?.applications.length ? <Card><CardContent className="py-8 text-sm text-muted-foreground">No school application identities are available in your scope.</CardContent></Card> :
          <div className="grid gap-3 md:grid-cols-2">
            {applications.applications.slice(0, 50).map((application) => <Card key={application.id}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div><CardTitle>{application.schoolName}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{application.applicationName} · {application.androidPackage ?? "Android identity pending"}</p></div>
                <Badge variant="secondary">{application.status}</Badge>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Link className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground" href={`/admin/mobile-apps/${application.id}/branding`}>Edit app branding</Link>
                <Link className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted" href={`/admin/mobile-apps/${application.id}/preview`}>Preview application</Link>
              </CardContent>
            </Card>)}
          </div>}
        {(applications?.applications.length ?? 0) > 50 && <p className="text-sm text-muted-foreground">Showing the 50 most recently updated identities. Open the Application Control Center to browse all schools.</p>}
      </section>}
    </PageContainer>
  );
}
