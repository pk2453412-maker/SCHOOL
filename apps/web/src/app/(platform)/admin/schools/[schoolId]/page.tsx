import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSchoolDetail } from "@/server/platform/platform-reporting.service";
import { ActivateSchoolAction } from "@/features/platform/activate-school-action";
import { ApplyPlanFeaturesAction } from "@/features/platform/apply-plan-features-action";

function statusVariant(status: string) {
  if (status === "ACTIVE" || status === "TRIAL") return "success" as const;
  if (status === "PENDING" || status === "DRAFT") return "warning" as const;
  if (status === "SUSPENDED" || status === "ARCHIVED" || status === "INACTIVE") return "destructive" as const;
  return "secondary" as const;
}

function display(value: string | number | null | undefined) {
  return value === null || value === undefined || value === "" ? "Not provided" : String(value);
}

function formatDate(value: string | null) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(`${value}T00:00:00`))
    : "Not configured";
}

export default async function PlatformSchoolDetailPage({
  params,
}: {
  params: Promise<{ schoolId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const [permission, createPermission] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.schools.view" }),
    authorizePlatformPermission({ actor, permission: "platform.schools.create" }),
  ]);
  if (!permission.allowed || permission.scope !== "PLATFORM") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }

  const { schoolId } = await params;
  const school = await getPlatformSchoolDetail(actor, schoolId);
  if (!school) notFound();

  const location = [
    school.profile.city,
    school.profile.stateProvince,
    school.profile.countryCode,
  ].filter(Boolean).join(", ");

  return (
    <PageContainer className="space-y-6">
      <Link href="/admin/schools" className="inline-flex text-sm font-medium text-primary hover:underline">
        Back to schools
      </Link>
      <PageHeader
        title={school.name}
        description={`${school.schoolCode} · ${school.slug}`}
        actions={(
          <div className="flex items-center gap-3">
            <Badge variant={statusVariant(school.status)}>{school.status}</Badge>
            {school.status === "PENDING" && createPermission.allowed && createPermission.scope === "PLATFORM"
              ? <ActivateSchoolAction schoolId={school.id} />
              : null}
          </div>
        )}
      />

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>School profile</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Detail label="Legal name" value={school.profile.legalName} />
            <Detail label="School type" value={school.profile.type} />
            <Detail label="Education board" value={school.profile.educationBoard} />
            <Detail label="Establishment year" value={school.profile.establishmentYear} />
            <Detail label="Registration number" value={school.profile.registrationNumber} />
            <Detail label="Affiliation number" value={school.profile.affiliationNumber} />
            <Detail label="Location" value={location || null} />
            <Detail label="Postal code" value={school.profile.postalCode} />
            <Detail label="Profile email" value={school.profile.email} />
            <Detail label="Profile phone" value={school.profile.phone} />
            <div className="sm:col-span-2">
              <Detail label="Address" value={school.profile.address} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Branches and academic session</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Detail label="Total branches" value={school.branches.total} />
              <Detail label="Active branches" value={school.branches.active} />
            </div>
            <div>
              <h3 className="text-xs font-medium text-muted-foreground">Primary branch</h3>
              {school.branches.primary ? (
                <p className="mt-1 text-sm">
                  {school.branches.primary.name}
                  {school.branches.primary.city ? ` · ${school.branches.primary.city}` : ""}
                  {school.branches.primary.stateProvince ? `, ${school.branches.primary.stateProvince}` : ""}
                </p>
              ) : <p className="mt-1 text-sm text-muted-foreground">No active primary branch is configured.</p>}
            </div>
            <div>
              <h3 className="text-xs font-medium text-muted-foreground">Current academic session</h3>
              {school.academicSession ? (
                <div className="mt-1 space-y-1 text-sm">
                  <p>{school.academicSession.name} · {school.academicSession.code}</p>
                  <p className="text-muted-foreground">
                    {formatDate(school.academicSession.startDate)} to {formatDate(school.academicSession.endDate)}
                  </p>
                  <p className="text-muted-foreground">
                    {school.academicSession.status}{school.academicSession.locked ? " · Locked" : ""}
                  </p>
                </div>
              ) : <p className="mt-1 text-sm text-muted-foreground">No current academic session is configured.</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Website and domain</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Detail label="Website configuration" value={school.website.configured ? "Configured" : "Not configured"} />
            <Detail label="Configured pages" value={school.website.pageCount} />
            <Detail label="Published page records" value={school.website.publishedPageCount} />
            <Detail label="Draft page records" value={school.website.draftPageCount} />
            <Detail label="Theme" value={school.website.hasTheme ? "Configured" : "Not configured"} />
            {school.primaryDomain ? (
              <>
                <Detail label="Primary domain" value={school.primaryDomain.hostname} />
                <Detail label="Domain type" value={school.primaryDomain.type?.replaceAll("_", " ")} />
                <Detail label="Stored verification state" value={school.primaryDomain.verificationStatus} />
                <Detail label="Stored certificate state" value={school.primaryDomain.storedCertificateStatus} />
              </>
            ) : <p className="text-sm text-muted-foreground">No primary domain is registered.</p>}
            <p className="text-xs text-muted-foreground">
              Stored page and certificate states are not live routing, DNS, or TLS checks.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Features and record history</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {school.enabledFeatureKeys.length > 0 ? (
              <ul className="flex flex-wrap gap-2" aria-label="Enabled feature keys">
                {school.enabledFeatureKeys.map((feature) => (
                  <li key={feature}><Badge variant="outline">{feature}</Badge></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No features are currently enabled.</p>}
            {createPermission.allowed && createPermission.scope === "PLATFORM" ? (
              <div className="space-y-2 border-t pt-4">
                <ApplyPlanFeaturesAction schoolId={school.id} />
                <p className="text-xs text-muted-foreground">
                  This removes local feature overrides only for modules included in the current active or trial plan. Subscription entitlements remain the source of access.
                </p>
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Detail label="Created" value={new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(school.createdAt))} />
              <Detail label="Last updated" value={new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(school.updatedAt))} />
            </div>
            <p className="text-xs text-muted-foreground">
              Onboarding progress, owner status, and recent activity are not available in the current data model.
            </p>
          </CardContent>
        </Card>
      </section>
    </PageContainer>
  );
}

function Detail({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm">{display(value)}</p>
    </div>
  );
}
