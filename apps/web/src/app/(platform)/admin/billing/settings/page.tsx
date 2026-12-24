import Link from "next/link";
import { z } from "zod";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSchoolDetail } from "@/server/platform/platform-reporting.service";
import { getPlatformCommissionPolicy, getSchoolInvoiceTax } from "@/server/platform/platform-billing.service";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";

export default async function BillingSettingsPage({ searchParams }: { searchParams: Promise<{ schoolId?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor || !(await authorizePlatformPermission({ actor, permission: "platform.billing.plans.publish" })).allowed) return <AccessDeniedState />;
  const schoolId = z.uuid().safeParse((await searchParams).schoolId).data;
  const [school, tax, commission] = await Promise.all([
    schoolId ? getPlatformSchoolDetail(actor, schoolId) : Promise.resolve(null),
    schoolId ? getSchoolInvoiceTax(actor, schoolId) : Promise.resolve(null),
    getPlatformCommissionPolicy(actor),
  ]);
  return <PageContainer width="content" className="space-y-4">
    <PageHeader title="Billing settings" description="Manage company commission defaults and a school’s invoice tax rule." />
    <Card><CardContent className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">Sales Partner commission policy · v{commission.version}</h2><span className={`rounded-full px-2 py-1 text-xs font-medium ${commission.active ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>{commission.active ? "Active" : "Inactive · no commissions processed"}</span></div>
      <p className="text-sm text-muted-foreground">New verified payments use the version active on their effective date. Previously recorded rates remain unchanged. Activating this policy enables commission processing; each save creates a new policy version.</p>
      <SchoolControlForm endpoint="/api/platform/billing/commission-policy" label="Save commission policy" payload={{}} fields={<>
        <ControlField name="firstCollectionRateBasisPoints" label="First subscription collection · basis points" type="number" value={String(commission.firstCollectionRateBasisPoints)} required />
        <ControlField name="renewalCollectionRateBasisPoints" label="Renewal collection · basis points" type="number" value={String(commission.renewalCollectionRateBasisPoints)} required />
        <ControlField name="holdingDays" label="Holding period · days" type="number" value={String(commission.holdingDays)} required />
        <ControlField name="minimumWithdrawalMinor" label="Minimum withdrawal · paise" type="number" value={commission.minimumWithdrawalMinor} required />
        <ControlField name="maximumWithdrawalMinor" label="Maximum withdrawal · paise (optional)" type="number" value={commission.maximumWithdrawalMinor ?? ""} />
        <ControlField name="payoutDayOfMonth" label="Monthly payout date · day" type="number" value={String(commission.payoutDayOfMonth)} required />
        <ControlField name="effectiveAt" label="Effective date" type="date" value={commission.effectiveAt} required />
        <ControlField name="active" label="Policy activation" value={String(commission.active)} options={[["false", "Inactive · block new commissions"], ["true", "Active · process eligible payments"]]} required />
        <ControlField name="reason" label="Change reason" required />
      </>} />
    </CardContent></Card>
    {school ? <Card><CardContent className="space-y-3">
      <Link className="font-medium text-primary hover:underline" href={"/admin/schools/" + school.id + "/billing"}>{school.name} · {school.schoolCode}</Link>
      <SchoolControlForm endpoint="/api/platform/billing/tax-settings" label="Save invoice tax rule" payload={{ schoolId: school.id }} fields={<>
        <ControlField name="mode" label="Tax mode" value={tax?.mode} options={[["EXCLUSIVE","Add tax to price"],["INCLUSIVE","Tax included in price"]]} required />
        <ControlField name="code" label="Tax component code" value={tax?.code} required />
        <ControlField name="basisPoints" label="Rate in basis points" type="number" value={tax ? String(tax.basisPoints) : undefined} required />
        <ControlField name="reason" label="Review reason" required />
      </>} />
    </CardContent></Card> : <Link href="/admin/schools" className="text-sm text-primary hover:underline">Choose a school and open its Billing tab</Link>}
  </PageContainer>;
}
