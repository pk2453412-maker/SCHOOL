import "server-only";
import { z } from "zod";
import { Prisma } from "../../generated/client/client";
import type { TenantContext } from "../tenant/tenant-context";
import { assertCurrentTenantContext } from "../tenant/tenant-validation";

const numberSeriesInputSchema = z
  .object({
    seriesKey: z.string().trim().min(1).max(80).regex(/^[A-Z0-9_-]+$/),
    prefix: z.string().max(32).regex(/^[A-Z0-9-]*$/),
    padding: z.number().int().min(1).max(12).default(5),
  })
  .strict();

interface NumberSeriesRow {
  prefix: string;
  current_value: bigint;
  padding: number;
}

function getScopeKey(context: TenantContext): string {
  if (context.branchId && context.academicSessionId) {
    return `branch-session:${context.branchId}:${context.academicSessionId}`;
  }
  if (context.branchId) {
    return `branch:${context.branchId}`;
  }
  if (context.academicSessionId) {
    return `session:${context.academicSessionId}`;
  }
  return "school";
}

function formatNumber(row: NumberSeriesRow, requestedPrefix: string, requestedPadding: number): string {
  if (row.prefix !== requestedPrefix || row.padding !== requestedPadding) {
    throw new Error("Number series configuration does not match the stored series");
  }
  return `${row.prefix}${row.current_value.toString().padStart(row.padding, "0")}`;
}

export async function nextTenantNumber(
  transaction: Prisma.TransactionClient,
  context: TenantContext,
  input: unknown,
): Promise<string> {
  const series = numberSeriesInputSchema.parse(input);
  await assertCurrentTenantContext(transaction, context);
  const scopeKey = getScopeKey(context);
  const rows = await transaction.$queryRaw<NumberSeriesRow[]>(Prisma.sql`
    INSERT INTO "number_series"
      ("id", "school_id", "branch_id", "academic_session_id", "series_key",
       "scope_key", "prefix", "current_value", "padding", "created_at", "updated_at")
    VALUES
      (gen_random_uuid(), ${context.schoolId}::uuid, ${context.branchId ?? null}::uuid,
       ${context.academicSessionId ?? null}::uuid, ${series.seriesKey}, ${scopeKey},
       ${series.prefix}, 1, ${series.padding}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("school_id", "series_key", "scope_key") WHERE "school_id" IS NOT NULL
    DO UPDATE SET
      "current_value" = "number_series"."current_value" + 1,
      "updated_at" = CURRENT_TIMESTAMP
    WHERE "number_series"."prefix" = EXCLUDED."prefix"
      AND "number_series"."padding" = EXCLUDED."padding"
      AND "number_series"."branch_id" IS NOT DISTINCT FROM EXCLUDED."branch_id"
      AND "number_series"."academic_session_id" IS NOT DISTINCT FROM EXCLUDED."academic_session_id"
    RETURNING "prefix", "current_value", "padding"
  `);
  const row = rows[0];
  if (!row) {
    throw new Error("The number series could not be allocated");
  }
  return formatNumber(row, series.prefix, series.padding);
}

export async function nextPlatformNumber(
  transaction: Prisma.TransactionClient,
  input: unknown,
): Promise<string> {
  const series = numberSeriesInputSchema.parse(input);
  const rows = await transaction.$queryRaw<NumberSeriesRow[]>(Prisma.sql`
    INSERT INTO "number_series"
      ("id", "school_id", "branch_id", "academic_session_id", "series_key",
       "scope_key", "prefix", "current_value", "padding", "created_at", "updated_at")
    VALUES
      (gen_random_uuid(), NULL, NULL, NULL, ${series.seriesKey}, 'platform',
       ${series.prefix}, 1, ${series.padding}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("series_key", "scope_key") WHERE "school_id" IS NULL
    DO UPDATE SET
      "current_value" = "number_series"."current_value" + 1,
      "updated_at" = CURRENT_TIMESTAMP
    WHERE "number_series"."prefix" = EXCLUDED."prefix"
      AND "number_series"."padding" = EXCLUDED."padding"
      AND "number_series"."branch_id" IS NULL
      AND "number_series"."academic_session_id" IS NULL
    RETURNING "prefix", "current_value", "padding"
  `);
  const row = rows[0];
  if (!row) {
    throw new Error("The platform number series could not be allocated");
  }
  return formatNumber(row, series.prefix, series.padding);
}

