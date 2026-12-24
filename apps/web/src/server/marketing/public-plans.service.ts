import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import { planVersionConfigurationSchema } from "@arclivo/billing";

export interface PublicPublishedPlanView {
  planId: string;
  code: string;
  name: string;
  description: string;
  isRecommended: boolean;
  pricing:
    | { model: "FIXED"; currency: string; prices: Record<string, string | undefined> }
    | { model: "PER_STUDENT"; currency: string; pricePerStudentPerMonthMinor: string; minimumBillableStudents?: number; minimumMonthlyChargeMinor?: string }
    | { model: "TIERED"; currency: string; method: "VOLUME" | "GRADUATED" | "FIXED_RANGE"; tiers: ReadonlyArray<{ upTo: number | null; monthlyMinor: string }> }
    | { model: "HYBRID"; currency: string; basePricePerCycle: Record<string, string | undefined>; includedStudents: number; additionalStudentPerMonthMinor: string };
  billingCycles: readonly string[];
  trialDays: number;
  features: readonly string[];
  limits: Record<string, string | null | undefined>;
  supportLevel: "STANDARD" | "PRIORITY" | "DEDICATED";
}

export interface PublicPlanCatalogResult {
  approvedCatalogAvailable: boolean;
  notice: string;
  plans: PublicPublishedPlanView[];
}

/**
 * Retrieves strictly ACTIVE and publicly marked (`isPublic = true`) subscription plans
 * backed by an approved PlanVersion configuration. Development DRAFT plans from seeds
 * are intentionally excluded so unapproved illustrative numbers never surface as commercial prices.
 */
export async function getPublicPublishedPlans(): Promise<PublicPlanCatalogResult> {
  try {
    const rows = await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.public_catalog_resolution', 'enabled', true)`;
      return tx.subscriptionPlan.findMany({
        where: {
          status: "ACTIVE",
          isPublic: true,
          activeVersionId: { not: null },
        },
        orderBy: { displayOrder: "asc" },
        select: {
          id: true,
          code: true,
          isRecommended: true,
          activeVersion: {
            select: {
              configuration: true,
            },
          },
        },
      });
    });

    const plans: PublicPublishedPlanView[] = [];
    for (const row of rows) {
      if (!row.activeVersion) continue;
      const parsed = planVersionConfigurationSchema.safeParse(row.activeVersion.configuration);
      if (!parsed.success) continue;
      const cfg = parsed.data;
      plans.push({
        planId: row.id,
        code: row.code,
        name: cfg.name,
        description: cfg.marketingDescription ?? cfg.description,
        isRecommended: row.isRecommended,
        pricing: cfg.pricing,
        billingCycles: cfg.billingCycles,
        trialDays: cfg.trialDays,
        features: cfg.features,
        limits: cfg.limits,
        supportLevel: cfg.supportLevel,
      });
    }

    if (plans.length === 0) {
      return {
        approvedCatalogAvailable: false,
        notice:
          "Commercial subscription tariffs have not yet been published to the public catalog. Select your institutional scale below to request a verified institutional proposal.",
        plans: [],
      };
    }

    return {
      approvedCatalogAvailable: true,
      notice: "Approved commercial subscription tariffs loaded from active catalog configuration.",
      plans,
    };
  } catch {
    return {
      approvedCatalogAvailable: false,
      notice:
        "Commercial tariff directory is currently configured for consultation quotes. Configure your school scale below to request verified pricing.",
      plans: [],
    };
  }
}
