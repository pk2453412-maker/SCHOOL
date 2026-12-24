import type {
  PublicPlanCatalogResult,
  PublicPublishedPlanView,
} from "@/server/marketing/public-plans.service";

export interface SoftwareCostInput {
  students: number;
  branches: number;
  selectedModules: readonly string[];
  needsWebsite: boolean;
  needsMobileConcept: boolean;
  billingCycle: "MONTHLY" | "ANNUAL";
  optionalServices: readonly string[];
}

export interface SoftwareCostEvaluation {
  approvedCatalogAvailable: boolean;
  recommendedTierName: string;
  matchedPlan: PublicPublishedPlanView | null;
  currency: string;
  recurringChargeMinor: string | null;
  oneTimeServicesListed: readonly string[];
  notice: string;
  billingCycleLabel: string;
}

export function evaluateSoftwareCostFromCatalog(
  catalog: PublicPlanCatalogResult,
  input: SoftwareCostInput,
): SoftwareCostEvaluation {
  const students = Math.max(10, Math.min(50000, Math.trunc(input.students || 400)));
  const branches = Math.max(1, Math.min(100, Math.trunc(input.branches || 1)));

  const needsMultiBranch = branches > 1 || input.selectedModules.includes("automation");
  const needsComprehensive =
    students > 350 ||
    input.selectedModules.includes("finance") ||
    input.selectedModules.includes("lms") ||
    input.selectedModules.includes("hr-payroll");

  const recommendedTierName = needsMultiBranch
    ? "Multi-Branch / Institutional Group Architecture"
    : needsComprehensive
      ? "Comprehensive Connected School Architecture"
      : "Foundation School Core Architecture";

  if (!catalog.approvedCatalogAvailable || catalog.plans.length === 0) {
    return {
      approvedCatalogAvailable: false,
      recommendedTierName,
      matchedPlan: null,
      currency: "INR",
      recurringChargeMinor: null,
      oneTimeServicesListed: input.optionalServices,
      notice:
        "Approved commercial pricing tariffs are not currently published in this database environment. Recurring, one-time onboarding, and optional add-on totals are intentionally left uncomputed rather than inventing placeholder prices.",
      billingCycleLabel: input.billingCycle === "ANNUAL" ? "Annual Cycle" : "Monthly Cycle",
    };
  }

  // Match active published SubscriptionPlan conservatively
  const matchedPlan =
    catalog.plans.find((p) => {
      const codeUpper = p.code.toUpperCase();
      if (needsMultiBranch && (codeUpper.includes("GROUP") || codeUpper.includes("ENTERPRISE"))) {
        return true;
      }
      if (needsComprehensive && (codeUpper.includes("COMPREHENSIVE") || p.isRecommended)) {
        return true;
      }
      return codeUpper.includes("FOUNDATION");
    }) ?? catalog.plans[0]!;

  const cycleKey = input.billingCycle === "ANNUAL" ? "ANNUAL" : "MONTHLY";
  const multiplier = input.billingCycle === "ANNUAL" ? 12n : 1n;
  let recurringChargeMinor: string | null = null;
  let currency = "INR";

  if (matchedPlan.pricing.model === "FIXED") {
    currency = matchedPlan.pricing.currency;
    const raw =
      matchedPlan.pricing.prices[cycleKey] ?? matchedPlan.pricing.prices.MONTHLY ?? null;
    recurringChargeMinor = raw ?? null;
  } else if (matchedPlan.pricing.model === "PER_STUDENT") {
    currency = matchedPlan.pricing.currency;
    const billableStudents = Math.max(
      students,
      matchedPlan.pricing.minimumBillableStudents ?? 0,
    );
    const monthly = BigInt(billableStudents) * BigInt(matchedPlan.pricing.pricePerStudentPerMonthMinor);
    const floor = matchedPlan.pricing.minimumMonthlyChargeMinor
      ? BigInt(matchedPlan.pricing.minimumMonthlyChargeMinor)
      : 0n;
    const boundedMonthly = monthly > floor ? monthly : floor;
    recurringChargeMinor = (boundedMonthly * multiplier).toString();
  } else if (matchedPlan.pricing.model === "TIERED") {
    currency = matchedPlan.pricing.currency;
    let monthly = 0n;
    let previous = 0;
    let selected = false;
    for (const tier of matchedPlan.pricing.tiers) {
      const limit = tier.upTo;
      const price = BigInt(tier.monthlyMinor);
      if (matchedPlan.pricing.method === "GRADUATED") {
        monthly += price * BigInt(Math.max(0, Math.min(students, limit ?? students) - previous));
      } else if (!selected && students > 0 && (limit === null || students <= limit)) {
        monthly = matchedPlan.pricing.method === "VOLUME" ? price * BigInt(students) : price;
        selected = true;
      }
      if (limit !== null) previous = limit;
    }
    recurringChargeMinor = (monthly * multiplier).toString();
  } else {
    currency = matchedPlan.pricing.currency;
    const baseRaw =
      matchedPlan.pricing.basePricePerCycle[cycleKey] ??
      matchedPlan.pricing.basePricePerCycle.MONTHLY ??
      null;
    if (baseRaw !== null) {
      const extraStudents = Math.max(0, students - matchedPlan.pricing.includedStudents);
      const extraTotal =
        BigInt(extraStudents) *
        BigInt(matchedPlan.pricing.additionalStudentPerMonthMinor) *
        multiplier;
      recurringChargeMinor = (BigInt(baseRaw) + extraTotal).toString();
    }
  }

  return {
    approvedCatalogAvailable: true,
    recommendedTierName: matchedPlan.name,
    matchedPlan,
    currency,
    recurringChargeMinor,
    oneTimeServicesListed: input.optionalServices,
    notice: recurringChargeMinor
      ? "Calculated strictly from approved active public SubscriptionPlan rules. Illustrative planning estimate only—not a formal commercial tax invoice."
      : "Matched plan does not specify a tariff for the selected billing cycle in published pricing metadata.",
    billingCycleLabel: input.billingCycle === "ANNUAL" ? "Annual Cycle" : "Monthly Cycle",
  };
}
