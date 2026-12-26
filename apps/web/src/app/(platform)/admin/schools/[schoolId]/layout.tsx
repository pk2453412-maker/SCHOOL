import { SchoolBackLink, SchoolLink } from "@/features/platform/school-control-navigation";
import { schoolNavigation } from "@/server/platform/school-navigation";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { AccessDeniedState, Badge, PageContainer } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSchoolDetail } from "@/server/platform/platform-reporting.service";
import { getSchoolControlProfile } from "@/server/platform/school-control.service";
import { isSchoolDemoWorkspace } from "@/server/platform/school-demo-environment";
import { formatBillingDate } from "@/features/platform/billing-format";
import { SchoolControlNavigation } from "@/features/platform/school-control-navigation";

export default async function SchoolControlLayout({ children, params }: { children: ReactNode; params: Promise<{ schoolId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const { schoolId } = await params;
  if (!z.uuid().safeParse(schoolId).success) notFound();
  const access = await authorizePlatformPermission({ actor, permission: "platform.schools.view" });
  if (!access.allowed || access.scope !== "PLATFORM") return <AccessDeniedState />;
  const [school, { sections }] = await Promise.all([getPlatformSchoolDetail(actor, schoolId), schoolNavigation(actor)]);
  if (!school) notFound();
  const base = "/admin/schools/" + school.id;
  const demoDate = isSchoolDemoWorkspace() ? (await getSchoolControlProfile(actor, schoolId))?.metadata?.demo_expires_at : null;
  return <PageContainer className="space-y-5">
    <nav aria-label="School breadcrumbs" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <SchoolBackLink /><span aria-hidden>/</span><span>{school.schoolCode}</span>
    </nav>
    <header className="school-summary">
      <div className="flex min-w-0 items-center gap-4">
        <span aria-hidden className="school-monogram">{school.name.slice(0,2).toUpperCase()}</span>
        <div><h1 className="font-semibold">{school.name}</h1>
          <p className="text-sm text-muted-foreground">{[school.schoolCode, school.profile.city, school.profile.stateProvince, "Registered " + formatBillingDate(school.createdAt)].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {demoDate && <Badge variant="outline">Demo · review {formatBillingDate(demoDate)}</Badge>}
        <Badge variant={["ACTIVE","TRIAL"].includes(school.status) ? "success" : "outline"}>{school.status}</Badge>
        <SchoolLink className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground" href={base + "/onboarding"}>Review onboarding</SchoolLink>
      </div>
    </header>
    <SchoolControlNavigation base={base} sections={sections} />
    {children}
  </PageContainer>;
}
