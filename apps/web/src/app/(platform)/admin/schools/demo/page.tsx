import Link from "next/link";
import { notFound } from "next/navigation";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { isSchoolDemoWorkspace } from "@/server/platform/school-demo-environment";
import { SchoolDemoForm } from "@/features/platform/school-demo-form";

export default async function SchoolDemoPage() {
  if (!isSchoolDemoWorkspace()) notFound();
  const actor = await getVerifiedPlatformActor();
  if (!actor || !(await authorizePlatformPermission({ actor, permission: "platform.schools.create" })).allowed) return <AccessDeniedState />;
  return <PageContainer width="content" className="space-y-4">
    <PageHeader title="Create a demo school" description="Provision fictional school data in the isolated environment." />
    <Card><CardContent><SchoolDemoForm /></CardContent></Card>
    <Link href="/admin/schools?demo=only" className="text-sm text-primary hover:underline">Review demo schools</Link>
  </PageContainer>;
}
