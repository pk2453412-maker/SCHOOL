import { authorizePlatformPermission } from "@arclivo/permissions/server";
import Link from "next/link";
import {
  AccessDeniedState,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageContainer,
  PageHeader,
  SecondaryText,
} from "@arclivo/ui";
import { formatMinorUnits, planVersionConfigurationSchema } from "@arclivo/billing";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  getPlatformBillingPlans,
  PlatformBillingCatalogError,
} from "@/server/platform/platform-billing-catalog.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

function priceSummary(configuration: ReturnType<typeof planVersionConfigurationSchema.parse>) {
  if (configuration.pricing.model === "FIXED") {
    const pricing = configuration.pricing;
    return configuration.billingCycles.map((cycle) => {
      const amountMinor = pricing.prices[cycle];
      if (amountMinor === undefined) throw new Error(`Missing ${cycle} price in the stored plan version.`);
      return `${cycle.replaceAll("_", " ")}: ${pricing.currency} ${formatMinorUnits(BigInt(amountMinor))}`;
    });
  }
  if (configuration.pricing.model === "PER_STUDENT") {
    const pricing = configuration.pricing;
    return [
      `${pricing.currency} ${formatMinorUnits(BigInt(pricing.pricePerStudentPerMonthMinor))} per student/month`,
    ];
  }
  if (configuration.pricing.model === "TIERED") {
    const pricing = configuration.pricing;
    return [pricing.method.toLowerCase().replaceAll("_", " ") + " · " + pricing.tiers.map((tier) =>
      (tier.upTo ? "up to " + tier.upTo : "unlimited") + " " + pricing.currency + " " + formatMinorUnits(BigInt(tier.monthlyMinor))).join(", ")];
  }
  const pricing = configuration.pricing;
  return configuration.billingCycles.map((cycle) => {
    const amountMinor = pricing.basePricePerCycle[cycle];
    if (amountMinor === undefined) throw new Error(`Missing ${cycle} base price in the stored plan version.`);
    return `${cycle.replaceAll("_", " ")} base: ${pricing.currency} ${formatMinorUnits(BigInt(amountMinor))}`;
  });
}

export default async function PlatformBillingPlansPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  const page = parseBillingPage((await searchParams).page);
  const canCreate = await authorizePlatformPermission({ actor, permission: "platform.billing.plans.create" });
  const pageSize = 50;
  let result;
  try {
    result = await getPlatformBillingPlans(actor, { page, pageSize });
  } catch (error) {
    if (error instanceof PlatformBillingCatalogError && error.status === 403) {
      return <AccessDeniedState />;
    }
    throw error;
  }

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Subscription plans"
        actions={canCreate.allowed ? <Button asChild><Link href="/admin/billing/workflows/plan">Create plan</Link></Button> : undefined}
        description="Versioned SaaS plan catalog. Published versions are immutable; future pricing changes use a new version."
      />
      {result.items.length === 0 ? (
        <EmptyState
          title="No subscription plans"
          description="Create your first subscription plan to start assigning plans to schools."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4">
            {result.items.map((plan) => {
            const activeConfiguration = plan.activeVersion
              ? planVersionConfigurationSchema.parse(plan.activeVersion.configuration)
              : null;
            return (
              <Card key={plan.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>{activeConfiguration?.name ?? plan.code}</CardTitle>
                      <SecondaryText>{plan.code}</SecondaryText>
                    </div>
                    <Badge variant={plan.status === "ACTIVE" ? "success" : "secondary"}>
                      {plan.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {plan.activeVersion
                      ? `Current catalog version ${plan.activeVersion.version}`
                      : `${plan.versions.length} draft version${plan.versions.length === 1 ? "" : "s"}`}
                    {plan.isRecommended ? " · Recommended" : ""}
                  </p>
                  {activeConfiguration && (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm">{activeConfiguration.description}</p>
                      <ul className="space-y-1 text-sm text-muted-foreground">
                        {priceSummary(activeConfiguration).map((price) => <li key={price}>{price}</li>)}
                      </ul>
                      <p className="text-xs text-muted-foreground">
                        Billing periods: {activeConfiguration.billingCycles.join(", ")}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
            })}
          </div>
          <PlatformBillingPagination basePath="/admin/billing/plans" page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
