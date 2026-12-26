import { SchoolLink as Link } from "@/features/platform/school-control-navigation";
import { schoolNavigation } from "@/server/platform/school-navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSchoolDetail } from "@/server/platform/platform-reporting.service";
import { getSchoolOnboarding } from "@/server/platform/school-onboarding.service";
import { getSchoolControlUsage } from "@/server/platform/school-control.service";
import { getSchoolSubscriptionPanel } from "@/server/platform/school-control-operations.service";
import { getCompanySchoolOwners } from "@/server/platform/company-school-insights.service";
import { formatBillingAmount, formatBillingDate } from "@/features/platform/billing-format";

export default async function SchoolOverview({ params }: { params: Promise<{ schoolId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return null;
  const { schoolId } = await params;
  const { visible } = await schoolNavigation(actor);
  const [school, onboarding, usage, financial, owners] = await Promise.all([
    getPlatformSchoolDetail(actor, schoolId),
    getSchoolOnboarding(actor, schoolId).catch(() => null),
    visible.has("usage") ? getSchoolControlUsage(actor, schoolId).catch(() => null) : null,
    visible.has("subscription") ? getSchoolSubscriptionPanel(actor, schoolId).catch(() => null) : null,
    visible.has("accounts") ? getCompanySchoolOwners(actor, { ids: [schoolId], limit: 5 }).catch(() => null) : null,
  ]);
  if (!school) return null;
  const sub = financial?.subscription;
  const base = "/admin/schools/" + schoolId;
  const usageRows = [["Students", usage?.students], ["Teachers", usage?.teachers], ["Employees", usage?.employees], ["Parent accounts", usage?.parents], ["Active branches", school.branches.active]];
  return <div className="grid gap-4 xl:grid-cols-2">
    <Card className="school-panel"><CardHeader><CardTitle>School account</CardTitle></CardHeader><CardContent className="grid gap-3">
      <dl className="grid gap-3 sm:grid-cols-2">
        {visible.has("accounts") && <div><dt className="text-xs text-muted-foreground">School owner</dt><dd><Link href={base + "/accounts"} className="text-primary hover:underline">{owners ? owners.map((owner) => owner.owner).join(", ") || "Assign an owner" : "View accounts"}</Link></dd></div>}
        <div><dt className="text-xs text-muted-foreground">Academic session</dt><dd>{school.academicSession?.name ?? "Unconfigured"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Official email</dt><dd className="break-words">{school.profile.email ?? "Unavailable"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Official phone</dt><dd>{school.profile.phone ?? "Unavailable"}</dd></div>
      </dl>
      <Link href={base + "/profile"} className="text-sm text-primary hover:underline">Review school profile</Link>
    </CardContent></Card>
    {visible.has("subscription") && <Card className="school-panel"><CardHeader><CardTitle>Subscription</CardTitle></CardHeader><CardContent className="grid gap-3">
      {sub ? <><p className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{sub.planVersion.plan.code}</span><Badge variant="outline">{sub.status}</Badge></p>
        <p className="text-sm">{formatBillingAmount(sub.currency, sub.agreedPriceMinor)} · {sub.billingCycle}</p>
        <p className="text-sm text-muted-foreground">Renewal {formatBillingDate(sub.renewalAt)}</p></> :
        <p className="text-sm text-muted-foreground">{financial ? "No subscription assigned." : "Subscription information unavailable."}</p>}
      <Link href={base + "/subscription"} className="text-sm text-primary hover:underline">Review subscription</Link>
    </CardContent></Card>}
    <Card className="school-panel"><CardHeader><CardTitle>Onboarding readiness</CardTitle></CardHeader><CardContent className="grid gap-3">
      {onboarding ? <><progress className="w-full accent-primary" max={100} value={onboarding.requiredProgress} aria-label="Required onboarding progress" />
        <p className="text-sm">{onboarding.requiredProgress}% of required steps complete</p></> :
        <p className="text-sm text-muted-foreground">Onboarding status unavailable.</p>}
      <Link href={base + "/onboarding"} className="text-sm text-primary hover:underline">{onboarding?.stages.find((step) => step.required && !step.done)?.text ?? "Open onboarding checklist"} →</Link>
    </CardContent></Card>
    {visible.has("usage") && <Card className="school-panel"><CardHeader><CardTitle>School usage</CardTitle></CardHeader><CardContent className="grid gap-3">
      <dl className="grid gap-3 sm:grid-cols-3">{usageRows.map(([label, count]) => <div key={label}>
        <dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-semibold">{typeof count === "number" ? count.toLocaleString("en-IN") : "Unavailable"}</dd>
      </div>)}</dl>
      <div className="flex flex-wrap gap-3 text-sm text-primary"><Link href={base + "/usage"}>Review limits</Link>
        {visible.has("website") && <Link href={base + "/website"}>Website</Link>}{visible.has("applications") && <Link href={base + "/applications"}>School applications</Link>}</div>
    </CardContent></Card>}
  </div>;
}
