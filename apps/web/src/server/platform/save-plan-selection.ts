import "server-only";
import type { Prisma } from "@arclivo/database/client";
import type { Selection } from "@arclivo/database/school-plan";
import type { StorageTerms } from "@arclivo/portal-core";

// Preserve the storage agreement when saving only feature, role or billing changes.
export async function savePlanSelection(
  tx: Prisma.TransactionClient,
  id: string,
  version: number,
  selection: Selection,
  storage?: StorageTerms,
) {
  const [saved] = await tx.$queryRaw<{ version: number }[]>`
   INSERT INTO school_access_plans (school_id,selection) VALUES (${id}::uuid,${JSON.stringify({ ...selection, storage })}::jsonb)
   ON CONFLICT (school_id) DO UPDATE SET selection=CASE
     WHEN excluded.selection ? 'storage' THEN excluded.selection
     WHEN school_access_plans.selection ? 'storage' THEN excluded.selection || jsonb_build_object('storage',school_access_plans.selection->'storage')
     ELSE excluded.selection
   END, version=school_access_plans.version+1, updated_at=now()
   WHERE school_access_plans.version=${version} RETURNING version`;
  return saved;
}
