import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformBillingAddOns, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { ControlField, SchoolChangeConfirmation, SchoolControlForm } from "@/features/platform/school-control-form";
import { formatBillingAmount } from "@/features/platform/billing-format";

const endpoint = "/api/platform/billing/add-ons";
export default async function BillingAddOnsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [rows, access] = await Promise.all([getPlatformBillingAddOns(actor),
      authorizePlatformPermission({ actor, permission: "platform.billing.plans.publish" })]);
    return <PageContainer className="space-y-4">
      <PageHeader title="Subscription add-ons" description="Assign recurring items from Subscriptions. Packs with a GiB size are also available for one-time purchase in school Billing." />
      {access.allowed && <Card><CardContent><SchoolControlForm endpoint={endpoint} label="Create add-on"
        payload={{ operation: "create" }} reset fields={<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ControlField name="code" label="Add-on code" required /><ControlField name="name" label="Invoice description" required />
          <ControlField name="currency" label="Currency code" required />
          <ControlField name="cycle" label="Billing cycle" options={["MONTHLY","QUARTERLY","HALF_YEARLY","YEARLY"]} required />
          <ControlField name="storageGiB" label="GiB per storage pack (leave blank for other add-ons)" type="number" />
          <ControlField name="priceMinor" label="Price per cycle in minor units" required />
        </div>} /></CardContent></Card>}
      {rows.length ? rows.map((row) => <Card key={row.code}><CardContent className="space-y-2">
        <h2 className="font-semibold">{row.name} · {row.code}{row.storage_gib && " · " + row.storage_gib + " GiB per pack"}</h2>
        <p className="text-sm">{formatBillingAmount(row.currency, row.price_minor)} · {row.billing_cycle} · {row.active ? "Available" : "Retired"}</p>
        {access.allowed && row.active && <details><summary className="cursor-pointer text-sm">Retire add-on</summary>
          <SchoolControlForm endpoint={endpoint} label="Retire add-on" payload={{ operation: "retire", code: row.code }} booleanFields={["confirm"]}
            fields={<SchoolChangeConfirmation text="Stop new assignments. Existing subscription charges remain in effect until removed." />} />
        </details>}
      </CardContent></Card>) : <p className="text-sm text-muted-foreground">No add-ons configured.</p>}
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
