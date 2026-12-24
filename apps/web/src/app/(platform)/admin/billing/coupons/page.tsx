import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformBillingCoupons, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { ControlField, SchoolChangeConfirmation, SchoolControlForm } from "@/features/platform/school-control-form";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";

const endpoint = "/api/platform/billing/coupons";
export default async function BillingCouponsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const page = Math.min(10000, parseBillingPage((await searchParams).page));
  try {
    const result = await getPlatformBillingCoupons(actor, page);
    return <PageContainer className="space-y-4">
      <PageHeader title="Coupons and discounts" description="Set invoice discounts, valid dates and redemption limits." />
      <Card><CardContent><SchoolControlForm endpoint={endpoint} label="Create coupon" reset fields={<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <ControlField name="code" label="Coupon code" required />
        <ControlField name="kind" label="Discount type" options={[["FIXED","Fixed amount"],["PERCENTAGE","Percentage"]]} required />
        <ControlField name="value" label="Value in minor units or percentage basis points" required />
        <ControlField name="currency" label="Currency code" required />
        <ControlField name="starts" label="Starts (UTC)" type="date" required />
        <ControlField name="expires" label="Expires (UTC, exclusive)" type="date" required />
        <ControlField name="limit" label="Total redemption limit" type="number" required />
        <ControlField name="perSchool" label="Redemptions per school" type="number" required />
      </div>} /></CardContent></Card>
      {result.rows.length ? result.rows.map((row) => <Card key={row.id}><CardContent className="space-y-2">
        <h2 className="font-medium">{row.code} · {row.isActive ? "Enabled" : "Inactive"}</h2>
        <p className="text-sm">{row.kind === "FIXED" && row.currency && row.fixedMinor ?
          formatBillingAmount(row.currency, row.fixedMinor) : ((row.valueBasisPoints ?? 0) / 100) + "%"} · {row._count.redemptions} redeemed</p>
        <p className="text-sm text-muted-foreground">{formatBillingDate(row.startsAt)} – {formatBillingDate(row.expiresAt)}</p>
        {row.isActive && <details><summary className="cursor-pointer text-sm">Deactivate coupon</summary>
          <SchoolControlForm endpoint={endpoint} label="Deactivate" payload={{ couponId: row.id }} booleanFields={["confirm"]}
            fields={<SchoolChangeConfirmation text="Stop accepting this coupon for new invoices." />} />
        </details>}
      </CardContent></Card>) : <p className="text-sm text-muted-foreground">No coupons issued.</p>}
      <PlatformBillingPagination basePath="/admin/billing/coupons" page={page} pageSize={result.size} total={result.total} />
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
