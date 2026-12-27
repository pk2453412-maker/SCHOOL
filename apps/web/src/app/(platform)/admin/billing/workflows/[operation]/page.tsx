import Link from "next/link";
import { z } from "zod";
import { notFound } from "next/navigation";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { planVersionConfigurationSchema } from "@arclivo/billing";
import { AccessDeniedState, Button, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyWorkflowForm, type WorkflowOperation } from "@/features/platform/company-workflow-form";
import { formatBillingAmount, parseBillingPage } from "@/features/platform/billing-format";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformInvoiceDirectory, getPlatformSubscriptionDirectory } from "@/server/platform/platform-billing.service";
import { getPlatformBillingPlans } from "@/server/platform/platform-billing-catalog.service";
import { getPlatformSchoolDetail, getPlatformSchools } from "@/server/platform/platform-reporting.service";

const operations = {
  subscription: ["Create subscription", "platform.subscriptions.manage", "/admin/subscriptions"],
  invoice: ["Create invoice", "platform.billing.invoices.issue", "/admin/billing/invoices"],
  payment: ["Record manual payment", "platform.billing.payments.record", "/admin/billing/payments"],
  plan: ["Create subscription plan", "platform.billing.plans.create", "/admin/billing/plans"],
} as const;
type Option = { id: string; label: string; schoolId?: string; currency?: string; remainingMinor?: string };

export default async function BillingWorkflowPage({ params, searchParams }: {
  params: Promise<{ operation: string }>; searchParams: Promise<{ page?: string; search?: string; planPage?: string; schoolId?: string; subscriptionId?: string; invoiceId?: string; trial?: string; trialDays?: string }>;
}) {
  const { operation: candidate } = await params;
  if (!Object.hasOwn(operations, candidate)) notFound();
  const operation = candidate as WorkflowOperation;
  const [title, permission, back] = operations[operation];
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const authorization = await authorizePlatformPermission({ actor, permission });
  if (!authorization.allowed || authorization.scope !== "PLATFORM") return <AccessDeniedState />;
  const query = await searchParams;
  const page = parseBillingPage(query.page);
  const planPage = parseBillingPage(query.planPage);
  const search = typeof query.search === "string" ? query.search.trim().slice(0, 100) : "";
  const schoolId = operation === "subscription" ? z.uuid().safeParse(query.schoolId).data : undefined;
  const invoiceId = operation === "payment" ? z.uuid().safeParse(query.invoiceId).data : undefined;
  const subscriptionId = operation === "invoice" ? z.uuid().safeParse(query.subscriptionId).data : undefined;
  const trialDays = z.coerce.number().int().min(1).max(365).safeParse(query.trialDays).data;
  const initialTrial = query.trial === "1";
  const [plans, active, publish, selectedSchool, selectedSubscription] = await Promise.all([
    operation === "subscription" ? getPlatformBillingPlans(actor, { page: planPage, pageSize: 30 }) : null,
    operation === "subscription" ? getPlatformSchools(actor, { page, pageSize: 30, search }) :
      operation === "invoice" ? getPlatformSubscriptionDirectory(actor, { page, pageSize: 30, q: search }) :
      operation === "payment" ? getPlatformInvoiceDirectory(actor, { page, pageSize: 30, status: "outstanding", ...(invoiceId ? { record: invoiceId } : { q: search }) }) : null,
    (operation === "plan" || operation === "subscription") ? authorizePlatformPermission({ actor, permission: "platform.billing.plans.publish" }) : null,
    schoolId ? getPlatformSchoolDetail(actor, schoolId) : null,
    subscriptionId ? getPlatformSubscriptionDirectory(actor, { record: subscriptionId }) : null,
  ]);

  const records: Option[] = active?.items.flatMap<Option>((row) => {
    if ("invoiceNumber" in row) {
      const remaining = BigInt(row.totalMinor) - BigInt(row.paidMinor);
      return remaining > 0n ? [{ id: row.id, schoolId: row.schoolId, currency: row.currency, remainingMinor: remaining.toString(),
        label: row.invoiceNumber + " · " + row.school.name + " · " + formatBillingAmount(row.currency, remaining) }] : [];
    }
    if ("planVersion" in row) return [{ id: row.id, label: row.school.name + " · " + row.planVersion.plan.code + " · " + row.status }];
    if (["INACTIVE", "ARCHIVED", "SUSPENDED"].includes(row.status)) return [];
    return [{ id: row.id, label: row.name + " · " + row.schoolCode }];
  }) ?? [];
  const chosenSubscription = selectedSubscription?.items[0];
  const eligibleSchool = selectedSchool && !["INACTIVE", "ARCHIVED", "SUSPENDED"].includes(selectedSchool.status) ? selectedSchool : null;
  if (eligibleSchool && !records.some((row) => row.id === eligibleSchool.id)) {
    records.unshift({ id: eligibleSchool.id, label: eligibleSchool.name + " · " + eligibleSchool.schoolCode });
  }
  if (chosenSubscription && !records.some((row) => row.id === chosenSubscription.id)) {
    records.unshift({ id: chosenSubscription.id, label: chosenSubscription.school.name + " · " + chosenSubscription.planVersion.plan.code + " · " + chosenSubscription.status });
  }
  const options = plans?.items.flatMap((row) => {
    if (row.status !== "ACTIVE" || !row.activeVersion) return [];
    const config = planVersionConfigurationSchema.safeParse(row.activeVersion.configuration);
    if (!config.success) return [];
    return [{ id: row.activeVersion.id, label: config.data.name + " · " + row.code, cycles: config.data.billingCycles }];
  }) ?? [];
  const defaults = {
    ...(schoolId ? { schoolId } : {}), ...(subscriptionId ? { subscriptionId } : {}),
    ...(initialTrial ? { trial: "1" } : {}), ...(trialDays ? { trialDays: String(trialDays) } : {}),
  };
  const pageHref = (next: number, nextPlans = planPage) => "?" + new URLSearchParams({ page: String(next), planPage: String(nextPlans), search, ...defaults }).toString();
  return <PageContainer width="content">
    <Link className="mb-3 inline-flex text-sm text-primary hover:underline" href={back}>Back to directory</Link>
    <PageHeader title={title} description={operation === "payment" ? "Recorded payments require independent verification." : undefined} />
    {operation !== "plan" && !invoiceId && <form className="mb-3 flex flex-wrap items-end gap-2">
      {Object.entries(defaults).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <label className="grid gap-1 text-xs font-medium">{operation === "payment" ? "School or invoice number" : "Find school"} <input name="search" defaultValue={search} maxLength={100} className="h-9 rounded border border-border bg-background px-3" /></label>
      <Button type="submit" size="sm" variant="outline">Search</Button>
    </form>}
    {(active || plans) && <nav className="mb-3 flex flex-wrap gap-4 text-sm text-primary" aria-label="Record selection pages">
      {page > 0 && <Link href={pageHref(page - 1)}>Previous records</Link>}
      {active && (page + 1) * active.pageSize < active.total && <Link href={pageHref(page + 1)}>More records</Link>}
      {planPage > 0 && <Link href={pageHref(page, planPage - 1)}>Previous plans</Link>}
      {plans && (planPage + 1) * plans.pageSize < plans.total && <Link href={pageHref(page, planPage + 1)}>More plans</Link>}
    </nav>}
    <Card><CardContent className="pt-5">
      {operation !== "plan" && (!records.length || (operation === "subscription" && !options.length)) ?
        <div className="grid gap-2 text-sm"><p className="text-muted-foreground">There are no eligible {operation === "subscription" && !options.length ? "published plans" : "records"} on this page.</p>
          {operation === "subscription" && <Link className="text-primary hover:underline" href="/admin/billing/workflows/plan">Configure a plan</Link>}
        </div> : <CompanyWorkflowForm key={operation + page + planPage + search + (schoolId ?? subscriptionId ?? invoiceId ?? "")} operation={operation}
          initialRecord={eligibleSchool?.id ?? chosenSubscription?.id ?? invoiceId} initialTrial={initialTrial} initialTrialDays={trialDays} records={records} plans={options} allowPublish={publish?.allowed === true} allowNegotiatedPrice={publish?.allowed === true} />}
    </CardContent></Card>
  </PageContainer>;
}
