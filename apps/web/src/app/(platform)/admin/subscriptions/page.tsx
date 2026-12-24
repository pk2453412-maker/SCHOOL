import { authorizePlatformPermission } from "@arclivo/permissions/server";
import Link from "next/link";
import { z } from "zod";
import { AccessDeniedState, Badge, Button, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSubscriptionDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { ControlField, SchoolChangeConfirmation, SchoolControlForm } from "@/features/platform/school-control-form";
import { BillingPlanChangePreview } from "@/features/platform/billing-plan-change-preview";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";
import { currentEpochMilliseconds } from "@/server/current-time";

export const dynamic = "force-dynamic";

export default async function PlatformSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; record?: string; schoolId?: string; status?: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const page = parseBillingPage(query.page);
  const record = z.uuid().safeParse(query.record);
  const schoolId = z.uuid().safeParse(query.schoolId);
  const statuses = ["ACTIVE", "TRIALING", "EXPIRED", "PAST_DUE", "GRACE_PERIOD", "CANCELLED", "renewing"];
  const status = typeof query.status === "string" && statuses.includes(query.status) ? query.status : undefined;
  const filters = { ...(record.success && { record: record.data }), ...(schoolId.success && { schoolId: schoolId.data }), ...(status && { status }) };
  const filterQuery = new URLSearchParams(filters).toString();
  const canCreate = await authorizePlatformPermission({ actor, permission: "platform.subscriptions.manage" });
  const pageSize = 50;
  let result;
  try { result = await getPlatformSubscriptionDirectory(actor, { ...filters, page, pageSize }); }
  catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  return (
    <PageContainer className="space-y-5">
      <PageHeader actions={canCreate.allowed ? <Button asChild><Link href="/admin/billing/workflows/subscription">Create subscription</Link></Button> : undefined} title="Subscriptions" description="School plans, billing terms, renewal dates, and lifecycle state." />
      <nav aria-label="Subscription filters" className="flex flex-wrap gap-3 text-sm">
        {statuses.map((item) => <Link key={item} aria-current={status === item ? "page" : undefined}
          className="text-primary hover:underline" href={"?" + new URLSearchParams({ status: item, ...(schoolId.success ? { schoolId: schoolId.data } : {}) })}>
          {item === "renewing" ? "Upcoming renewals" : item.replaceAll("_", " ").toLowerCase()}
        </Link>)}
      </nav>
      {filterQuery && <Link href="/admin/subscriptions" className="text-sm text-primary hover:underline">Clear filters</Link>}
      {result.items.length === 0 ? <EmptyState title="No subscriptions" description="No school subscription has been created yet." /> : (
        <div className="space-y-3">
          {result.items.map((subscription) => (
            <Card key={subscription.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-56 space-y-1">
                  <p className="font-medium">{subscription.school.name} · {subscription.school.schoolCode}</p>
                  <p className="text-sm text-muted-foreground">
                    {subscription.planVersion.plan.code} v{subscription.planVersion.version} · {subscription.billingCycle.replaceAll("_", " ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Period ends {formatBillingDate(subscription.currentPeriodEnd)}
                    {subscription.renewalAt ? ` · Renews ${formatBillingDate(subscription.renewalAt)}` : ""}
                    {subscription.cancelAtPeriodEnd ? " · Cancels at period end" : ""}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatBillingAmount(subscription.currency, subscription.agreedPriceMinor)}</p>
                <Badge variant={subscription.status === "ACTIVE" ? "success" : "secondary"}>{subscription.status.replaceAll("_", " ")}</Badge>
                {canCreate.allowed && !subscription.cancelAtPeriodEnd &&
                  ["ACTIVE", "GRACE_PERIOD", "PAST_DUE", "EXPIRED"].includes(subscription.status) &&
                  <details className="w-full rounded border p-3">
                    <summary className="cursor-pointer text-sm font-medium">Renew subscription</summary>
                    <div className="mt-3"><BillingPlanChangePreview subscriptionId={subscription.id} /></div>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <SchoolControlForm endpoint="/api/platform/billing/invoices" label="Prepare renewal invoice"
                        payload={{ subscriptionId: subscription.id, renewal: true }}
                        fields={<><ControlField name="reason" label="Invoice preparation reason" required />
                          <ControlField name="renewalPlanCode" label="Replacement plan code for next period (optional)" />
                          <ControlField name="couponCode" label="Coupon code (optional)" /></>} />
                      <SchoolControlForm endpoint="/api/platform/billing/subscriptions/renewal" label="Confirm paid renewal"
                        payload={{ subscriptionId: subscription.id }} booleanFields={["confirm"]}
                        fields={<><ControlField name="invoiceNumber" label="Paid renewal invoice number" required />
                          <SchoolChangeConfirmation text="Apply the next period after checking the recorded payment." /></>} />
                    </div>
                    <Link className="mt-3 inline-block text-sm text-primary hover:underline"
                      href={"/admin/billing/invoices?schoolId=" + subscription.schoolId}>Review school invoices</Link>
                  </details>}
                {canCreate.allowed && ["ACTIVE", "TRIALING", "GRACE_PERIOD", "PAST_DUE"].includes(subscription.status) &&
                  ((subscription.status === "TRIALING" ? subscription.trialEndsAt : subscription.currentPeriodEnd)?.getTime() ?? Infinity) <= currentEpochMilliseconds() &&
                  <details className="w-full rounded border p-3">
                    <summary className="cursor-pointer text-sm font-medium">Review period expiry</summary>
                    <SchoolControlForm endpoint="/api/platform/billing/subscriptions/expiry" label="Reconcile expiry"
                      payload={{ subscriptionId: subscription.id }} booleanFields={["confirm"]}
                      fields={<SchoolChangeConfirmation text="Apply the recorded grace or expiry policy after reviewing renewal payment." />} />
                  </details>}
                {canCreate.allowed && ["ACTIVE", "TRIALING", "PENDING_PAYMENT", "GRACE_PERIOD"].includes(subscription.status) &&
                  <details className="w-full rounded border p-3">
                    <summary className="cursor-pointer text-sm font-medium">Configure recurring add-on</summary>
                    <Link className="text-sm text-primary hover:underline" href="/admin/billing/add-ons">Review add-on catalog</Link>
                    <SchoolControlForm endpoint="/api/platform/billing/add-ons" label="Save recurring add-on"
                      payload={{ subscriptionId: subscription.id, operation: "assign" }} booleanFields={["confirm"]}
                      fields={<><ControlField name="code" label="Add-on code" required />
                        <ControlField name="quantity" label="Quantity (zero removes the charge)" type="number" required />
                        <SchoolChangeConfirmation text="Apply this quantity to future invoices." /></>} />
                  </details>}
                {subscription.addOns.length > 0 && <ul className="w-full space-y-1 text-sm">
                  {subscription.addOns.map((item) => <li key={item.code}>{item.name} · {item.quantity} × {formatBillingAmount(subscription.currency, item.unit_minor)}</li>)}
                </ul>}
                {canCreate.allowed && ["ACTIVE","TRIALING","GRACE_PERIOD","PAST_DUE"].includes(subscription.status) &&
                  ((subscription.status === "TRIALING" ? subscription.trialEndsAt : subscription.currentPeriodEnd)?.getTime() ?? 0) > currentEpochMilliseconds() &&
                  <details className="w-full rounded border p-3">
                    <summary className="cursor-pointer text-sm font-medium">{subscription.cancelAtPeriodEnd ? "Resume renewal" : "Cancel at period end"}</summary>
                    <SchoolControlForm endpoint="/api/platform/billing/subscriptions/cancellation"
                      label={subscription.cancelAtPeriodEnd ? "Resume renewal" : "Schedule cancellation"}
                      payload={{ subscriptionId: subscription.id, cancel: !subscription.cancelAtPeriodEnd }} booleanFields={["confirm"]}
                      fields={<SchoolChangeConfirmation text="Confirm this renewal decision for the selected subscription." />} />
                  </details>}
              </CardContent>
            </Card>
          ))}
          <PlatformBillingPagination basePath={"/admin/subscriptions" + (filterQuery ? "?" + filterQuery : "")} page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
