import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listMobileAppsOverview } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export default async function PlatformApplicationPrintMaterialsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  let overview;
  try {
    overview = await listMobileAppsOverview(actor);
  } catch (error) {
    if (error && typeof error === "object" && "status" in error && (error as { status: number }).status === 403) {
      return <PageContainer><AccessDeniedState /></PageContainer>;
    }
    throw error;
  }

  return <PageContainer className="space-y-5">
    <PageHeader title="QR & installation posters" description="Generate school-specific QR codes and printable installation posters from an active verified school download destination." />
    {!overview.applications.length ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No school application identities are available.</CardContent></Card> :
      <div className="grid gap-3 md:grid-cols-2">
        {overview.applications.map((application) => <Card key={application.id}>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div><CardTitle>{application.schoolName}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{application.applicationName}</p></div>
            <Badge variant="secondary">{application.status}</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground" href={`/admin/mobile-apps/${application.id}/posters`}>Open QR & poster tools</Link>
            <Link className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted" href={`/admin/mobile-apps/${application.id}/download-links`}>Download links</Link>
          </CardContent>
        </Card>)}
      </div>}
  </PageContainer>;
}
