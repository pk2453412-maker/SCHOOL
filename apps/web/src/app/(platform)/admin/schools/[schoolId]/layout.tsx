import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { AccessDeniedState, Badge, Button, PageContainer, PageHeader } from "@arclivo/ui";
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
  const school = await getPlatformSchoolDetail(actor, schoolId);
  if (!school) notFound();
  const base = "/admin/schools/" + school.id;
  const demoDate = isSchoolDemoWorkspace() ? (await getSchoolControlProfile(actor, schoolId))?.metadata?.demo_expires_at : null;
  return <PageContainer className="space-y-5">
    <nav aria-label="School breadcrumbs" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <Link className="text-primary hover:underline" href="/admin/schools">Schools</Link><span aria-hidden>/</span><span>{school.schoolCode}</span>
    </nav>
    <PageHeader title={school.name}
      description={[school.schoolCode, school.profile.city, school.profile.stateProvince, "Registered " + formatBillingDate(school.createdAt)].filter(Boolean).join(" · ")}
      actions={<>{demoDate && <Badge variant="outline">Demo · review {formatBillingDate(demoDate)}</Badge>}<Badge variant={["ACTIVE","TRIAL"].includes(school.status) ? "success" : "outline"}>{school.status}</Badge>
        <Button asChild size="sm" variant="outline"><Link href={base + "/onboarding"}>Review onboarding</Link></Button></>} />
    <SchoolControlNavigation base={base} />
    {children}
  </PageContainer>;
}
