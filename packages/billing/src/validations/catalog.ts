import { z } from "zod";
import { billingCycles } from "../billing-periods";

const currencyCodeSchema = z.string().regex(/^[A-Z]{3}$/);
const minorUnitAmountStringSchema = z.string().max(19).refine(
  (value) => /^(0|[1-9]\d*)$/.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n,
  "Amount must be a non-negative PostgreSQL BIGINT string in minor units",
);
const limitValueSchema = z.string().max(19).refine(
  (value) => /^(0|[1-9]\d*)$/.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n,
  "Limit must be a non-negative PostgreSQL BIGINT string",
).nullable();

const fixedPricingSchema = z.object({
  model: z.literal("FIXED"),
  currency: currencyCodeSchema,
  prices: z.partialRecord(z.enum(billingCycles), minorUnitAmountStringSchema),
}).strict();

const perStudentPricingSchema = z.object({
  model: z.literal("PER_STUDENT"),
  currency: currencyCodeSchema,
  pricePerStudentPerMonthMinor: minorUnitAmountStringSchema,
  minimumBillableStudents: z.number().int().safe().nonnegative().optional(),
  minimumMonthlyChargeMinor: minorUnitAmountStringSchema.optional(),
}).strict();

const hybridPricingSchema = z.object({
  model: z.literal("HYBRID"),
  currency: currencyCodeSchema,
  basePricePerCycle: z.partialRecord(z.enum(billingCycles), minorUnitAmountStringSchema),
  includedStudents: z.number().int().safe().nonnegative(),
  additionalStudentPerMonthMinor: minorUnitAmountStringSchema,
}).strict();

const tieredPricingSchema = z.object({
  model: z.literal("TIERED"), currency: currencyCodeSchema, method: z.enum(["VOLUME", "GRADUATED", "FIXED_RANGE"]),
  tiers: z.array(z.object({ upTo: z.number().int().safe().positive().nullable(), monthlyMinor: minorUnitAmountStringSchema }).strict())
    .min(1).max(30).refine((tiers) => tiers.at(-1)?.upTo === null && tiers.every((tier, index) =>
      tier.upTo === null ? index === tiers.length - 1 : tier.upTo > (tiers[index - 1]?.upTo ?? 0)),
    "Tier limits must increase and the last tier must be unlimited."),
}).strict();

const limitNames = [
  "activeStudents",
  "teachers",
  "staff",
  "branches",
  "storageBytes",
  "websites",
  "websitePages",
  "customDomains",
  "customRoles",
  "notificationCredits",
] as const;

export const planVersionConfigurationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000),
  marketingDescription: z.string().trim().max(2000).optional(),
  pricing: z.discriminatedUnion("model", [
    fixedPricingSchema,
    perStudentPricingSchema,
    hybridPricingSchema,
    tieredPricingSchema,
  ]),
  billingCycles: z.array(z.enum(billingCycles)).min(1).max(billingCycles.length)
    .refine((cycles) => new Set(cycles).size === cycles.length),
  trialDays: z.number().int().min(0).max(365),
  gracePeriodDays: z.number().int().min(0).max(90),
  features: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,79}$/)).max(100)
    .refine((features) => new Set(features).size === features.length),
  limits: z.partialRecord(z.enum(limitNames), limitValueSchema),
  supportLevel: z.enum(["STANDARD", "PRIORITY", "DEDICATED"]),
}).strict().superRefine((configuration, context) => {
  const enabledCycles = new Set<string>(configuration.billingCycles);
  for (const cycle of configuration.billingCycles) {
    if (configuration.pricing.model === "FIXED" && !(cycle in configuration.pricing.prices)) {
      context.addIssue({
        code: "custom",
        path: ["pricing", "prices", cycle],
        message: `A fixed price is required for ${cycle}`,
      });
    }
    if (configuration.pricing.model === "HYBRID" && !(cycle in configuration.pricing.basePricePerCycle)) {
      context.addIssue({
        code: "custom",
        path: ["pricing", "basePricePerCycle", cycle],
        message: `A hybrid base price is required for ${cycle}`,
      });
    }
  }
  if (configuration.pricing.model === "FIXED") {
    for (const cycle of Object.keys(configuration.pricing.prices)) {
      if (!enabledCycles.has(cycle)) {
        context.addIssue({
          code: "custom",
          path: ["pricing", "prices", cycle],
          message: `${cycle} is not an enabled billing cycle`,
        });
      }
    }
  }
  if (configuration.pricing.model === "HYBRID") {
    for (const cycle of Object.keys(configuration.pricing.basePricePerCycle)) {
      if (!enabledCycles.has(cycle)) {
        context.addIssue({
          code: "custom",
          path: ["pricing", "basePricePerCycle", cycle],
          message: `${cycle} is not an enabled billing cycle`,
        });
      }
    }
  }
});

export const createPlanInputSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Z][A-Z0-9_]*$/),
  displayOrder: z.number().int().min(0).max(10_000).default(0),
  isRecommended: z.boolean().default(false),
  publish: z.boolean().default(false),
  configuration: planVersionConfigurationSchema,
}).strict();

export const createPlanVersionInputSchema = z.object({
  effectiveFrom: z.iso.datetime({ offset: true }),
  publish: z.boolean().default(false),
  configuration: planVersionConfigurationSchema,
}).strict();
