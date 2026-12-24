import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Button, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getAttributedPartnerSchool } from "@/server/marketing/sales-partner-schools.service";
import { formatBillingDate } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PartnerSchoolDetailPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) notFound();
  const school = await getAttributedPartnerSchool(actor, (await params).schoolId);
  if (!school) notFound();
  return <PageContainer width="content" className="space-y-4">
    <Button asChild size="sm" variant="outline"><Link href="/partner/schools">Back to my schools</Link></Button>
    <PageHeader title={school.school_name} description={[school.school_code, school.location].filter(Boolean).join(" · ")} />
    <Card><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
      <div><p className="text-sm text-muted-foreground">School status</p><Badge variant="outline">{school.lifecycle}</Badge></div>
      <div><p className="text-sm text-muted-foreground">Subscription</p><Badge variant="outline">{school.subscription_status?.replaceAll("_", " ") ?? "Pending"}</Badge></div>
      <div><p className="text-sm text-muted-foreground">Plan</p><p className="font-medium">{school.plan_name ?? "Pending"}</p></div>
      <div><p className="text-sm text-muted-foreground">Attributed to you</p><p className="font-medium">{formatBillingDate(school.attributed_at)}</p></div>
      <div><p className="text-sm text-muted-foreground">Next renewal</p><p className="font-medium">{school.renewal_at ? formatBillingDate(school.renewal_at) : "Not scheduled"}</p></div>
    </CardContent></Card>
    <p className="text-sm text-muted-foreground">This view includes sales attribution and subscription status only. School ERP records remain private to the school.</p>
  </PageContainer>;
}
