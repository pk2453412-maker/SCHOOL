import { z } from "zod";
import { billingCycles } from "../billing-periods";
import { MAX_MINOR_UNITS } from "../money";

const currencyCodeSchema = z.string().regex(/^[A-Z]{3}$/, "Currency must be an uppercase three-letter code");

export const minorUnitAmountSchema = z
  .string()
  .max(19, "Amount exceeds PostgreSQL BIGINT capacity")
  .regex(/^(0|[1-9]\d*)$/, "Amount must be an integer string in minor currency units")
  .transform((value: string) => BigInt(value))
  .refine((value: bigint) => value <= MAX_MINOR_UNITS, "Amount exceeds PostgreSQL BIGINT capacity");

const fixedPricingSchema = z.object({
  model: z.literal("FIXED"),
  currency: currencyCodeSchema,
  pricePerCycleMinor: minorUnitAmountSchema,
}).strict();

const perStudentPricingSchema = z.object({
  model: z.literal("PER_STUDENT"),
  currency: currencyCodeSchema,
  pricePerStudentPerMonthMinor: minorUnitAmountSchema,
  minimumBillableStudents: z.number().int().safe().nonnegative().optional(),
  minimumMonthlyChargeMinor: minorUnitAmountSchema.optional(),
}).strict();

const hybridPricingSchema = z.object({
  model: z.literal("HYBRID"),
  currency: currencyCodeSchema,
  basePricePerCycleMinor: minorUnitAmountSchema,
  includedStudents: z.number().int().safe().nonnegative(),
  additionalStudentPerMonthMinor: minorUnitAmountSchema,
}).strict();

export const pricingConfigurationSchema = z.discriminatedUnion("model", [
  fixedPricingSchema,
  perStudentPricingSchema,
  hybridPricingSchema,
]);

export const billingCycleSchema = z.enum(billingCycles);
