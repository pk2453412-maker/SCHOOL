import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { schoolTopics } from "@/features/marketing/product-assistant/school-guide";

export async function readVisibility(tx: Prisma.TransactionClient, schoolId: string) {
  const [row] = await tx.$queryRaw<Array<{ hidden: unknown }>>`
 SELECT coalesce(settings->'assistantHiddenTopics','[]'::jsonb) AS hidden
 FROM school_settings WHERE school_id=${schoolId}::uuid`;
  const value = row ? row.hidden : [];
  if (!Array.isArray(value) || value.some((t) => !schoolTopics.includes(t)))
    return [...schoolTopics];
  return schoolTopics.filter((t) => value.includes(t));
}
