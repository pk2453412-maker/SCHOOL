import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction, withTenantTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import {
  generatePhase13InventoryManifest,
  type WebsiteComponentLifecycleStatus,
} from "@arclivo/website-builder";
import {
  buildStaticClientComponentCatalog,
  type ComponentCatalogItemView,
} from "@/components/website-builder/component-catalog-client";
import { WebsiteBuilderServiceError, type BuilderActorContext } from "./website-builder.service";

export type UnifiedComponentCatalogItem = ComponentCatalogItemView;

interface MetadataOverrideRow {
  component_key: string;
  lifecycle_status: WebsiteComponentLifecycleStatus;
  entitlement_tier: string;
  display_order: number;
  tags: unknown;
  supported_website_types: unknown;
}

export const componentMetadataPatchSchema = z
  .object({
    lifecycleStatus: z.enum(["DRAFT", "ACTIVE", "DEPRECATED", "ARCHIVED"]).optional(),
    entitlementTier: z.enum(["standard", "premium"]).optional(),
    displayOrder: z.number().int().min(0).max(10_000).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  })
  .strict();

export const componentFavoriteInputSchema = z
  .object({
    componentKey: z.string().trim().min(1).max(80),
  })
  .strict();

export function buildUnifiedStaticCatalog(): UnifiedComponentCatalogItem[] {
  return buildStaticClientComponentCatalog();
}

function getRegisteredStaticComponent(key: string): UnifiedComponentCatalogItem | undefined {
  return buildUnifiedStaticCatalog().find((item) => item.key === key);
}

async function fetchMetadataOverridesMap(): Promise<Map<string, MetadataOverrideRow>> {
  const prisma = getPrismaClient();
  try {
    const rows = await prisma.$queryRaw<MetadataOverrideRow[]>`
      SELECT "component_key", "lifecycle_status", "entitlement_tier", "display_order", "tags", "supported_website_types"
      FROM "website_component_metadata"
    `;
    return new Map(rows.map((r) => [r.component_key, r]));
  } catch {
    return new Map();
  }
}

export async function listComponentMetadataCatalog(
  filters?: {
    category?: string;
    search?: string;
    tag?: string;
    websiteType?: string;
    lifecycleStatus?: string;
    tier?: string;
    includeNonActive?: boolean;
  },
): Promise<{
  items: UnifiedComponentCatalogItem[];
  manifest: ReturnType<typeof generatePhase13InventoryManifest>;
}> {
  const overrides = await fetchMetadataOverridesMap();
  const baseCatalog = buildUnifiedStaticCatalog().map((item) => {
    const ov = overrides.get(item.key);
    if (!ov) return item;
    const isPremium = ov.entitlement_tier === "premium";
    return {
      ...item,
      lifecycleStatus: ov.lifecycle_status,
      entitlementTier: isPremium ? ("premium" as const) : ("standard" as const),
      isPremium,
      displayOrder: ov.display_order ?? item.displayOrder,
      tags: Array.isArray(ov.tags) && ov.tags.length > 0 ? (ov.tags as string[]) : item.tags,
      supportedWebsiteTypes:
        Array.isArray(ov.supported_website_types) && ov.supported_website_types.length > 0
          ? (ov.supported_website_types as string[])
          : item.supportedWebsiteTypes,
    };
  });

  const searchQ = filters?.search?.trim().toLowerCase() ?? "";
  const categoryQ = filters?.category?.trim().toLowerCase() ?? "";
  const tagQ = filters?.tag?.trim().toLowerCase() ?? "";
  const typeQ = filters?.websiteType?.trim().toLowerCase() ?? "";
  const statusQ = filters?.lifecycleStatus?.trim().toUpperCase() ?? "";
  const tierQ = filters?.tier?.trim().toLowerCase() ?? "";

  const filtered = baseCatalog
    .filter((item) => {
      if (!filters?.includeNonActive && !statusQ && item.lifecycleStatus === "DRAFT") {
        return false;
      }
      if (categoryQ && categoryQ !== "all" && item.category.toLowerCase() !== categoryQ) return false;
      if (statusQ && item.lifecycleStatus !== statusQ) return false;
      if (tierQ && item.entitlementTier !== tierQ) return false;
      if (tagQ && !item.tags.some((t) => t.toLowerCase().includes(tagQ))) return false;
      if (
        typeQ &&
        typeQ !== "all" &&
        !item.supportedWebsiteTypes.some((w) => w.toLowerCase() === typeQ || w === "all")
      ) {
        return false;
      }
      if (searchQ) {
        const hay = `${item.key} ${item.displayName} ${item.description} ${item.category} ${item.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    })
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return {
    items: filtered,
    manifest: generatePhase13InventoryManifest(),
  };
}

export async function getComponentMetadataDetail(componentKey: string): Promise<UnifiedComponentCatalogItem | null> {
  const base = getRegisteredStaticComponent(componentKey);
  if (!base) return null;
  const overrides = await fetchMetadataOverridesMap();
  const ov = overrides.get(base.key);
  if (!ov) return base;
  return {
    ...base,
    lifecycleStatus: ov.lifecycle_status,
    entitlementTier: ov.entitlement_tier === "premium" ? "premium" : "standard",
    isPremium: ov.entitlement_tier === "premium",
    displayOrder: ov.display_order ?? base.displayOrder,
    tags: Array.isArray(ov.tags) && ov.tags.length > 0 ? (ov.tags as string[]) : base.tags,
  };
}

export async function updateComponentMetadataOverride(
  actorCtx: BuilderActorContext,
  componentKey: string,
  rawBody: unknown,
): Promise<UnifiedComponentCatalogItem> {
  if (actorCtx.kind !== "platform" || !actorCtx.actor.platformMembershipId) {
    throw new WebsiteBuilderServiceError("Only platform administrators can update component metadata.", 403, "FORBIDDEN");
  }
  const base = getRegisteredStaticComponent(componentKey);
  if (!base) {
    throw new WebsiteBuilderServiceError("Registered component not found.", 404, "COMPONENT_NOT_FOUND");
  }

  const parsed = componentMetadataPatchSchema.parse(rawBody);
  const nextStatus = parsed.lifecycleStatus ?? base.lifecycleStatus;
  const nextTier = parsed.entitlementTier ?? base.entitlementTier;
  const nextOrder = parsed.displayOrder ?? base.displayOrder;
  const nextTags = parsed.tags ?? [...base.tags];

  const prisma = getPrismaClient();
  await withPlatformTransaction(
    prisma,
    { userId: actorCtx.actor.userId, platformMembershipId: actorCtx.actor.platformMembershipId },
    async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, {
        actor: actorCtx.actor,
        permission: "platform.websites.manage_templates",
      });
      if (!decision.allowed || decision.scope !== "PLATFORM") {
        throw new WebsiteBuilderServiceError("Forbidden.", 403, "FORBIDDEN");
      }

      const tagsJson = JSON.stringify(nextTags);
      const typesJson = JSON.stringify(base.supportedWebsiteTypes);
      await tx.$executeRaw`
        INSERT INTO "website_component_metadata" (
          "id", "component_key", "version", "category", "display_name",
          "lifecycle_status", "entitlement_tier", "display_order",
          "tags", "supported_website_types", "updated_at"
        ) VALUES (
          ${randomUUID()}::uuid, ${base.key}, ${base.version}, ${base.category}, ${base.displayName},
          ${nextStatus}::"WebsiteComponentLifecycleStatus", ${nextTier}, ${nextOrder},
          ${tagsJson}::jsonb, ${typesJson}::jsonb, CURRENT_TIMESTAMP
        )
        ON CONFLICT ("component_key") DO UPDATE SET
          "lifecycle_status" = EXCLUDED."lifecycle_status",
          "entitlement_tier" = EXCLUDED."entitlement_tier",
          "display_order" = EXCLUDED."display_order",
          "tags" = EXCLUDED."tags",
          "updated_at" = CURRENT_TIMESTAMP
      `;

      await writePlatformAuditEvent(tx, {
        actorId: actorCtx.actor.userId,
        platformMembershipId: actorCtx.actor.platformMembershipId!,
      }, {
        action: "WEBSITE_COMPONENT_METADATA_UPDATED",
        entityType: "website_component_metadata",
        entityId: base.key,
        metadata: {
          lifecycleStatus: nextStatus,
          entitlementTier: nextTier,
          displayOrder: nextOrder,
        },
      });
    },
  );

  return (await getComponentMetadataDetail(base.key)) ?? base;
}

export async function listUserComponentFavorites(actorCtx: BuilderActorContext): Promise<string[]> {
  const prisma = getPrismaClient();
  const userId = actorCtx.actor.userId;

  if (actorCtx.kind === "school") {
    return withTenantTransaction(
      prisma,
      { schoolId: actorCtx.actor.schoolId!, requestId: randomUUID() },
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
        try {
          const rows = await tx.$queryRaw<Array<{ component_key: string }>>`
            SELECT "component_key" FROM "website_component_favorites"
            WHERE "user_id" = ${userId}::uuid AND "school_id" = ${actorCtx.actor.schoolId!}::uuid
            ORDER BY "sort_order" ASC, "created_at" DESC
          `;
          return rows.map((r) => r.component_key);
        } catch {
          return [];
        }
      },
    );
  }

  return withPlatformTransaction(
    prisma,
    { userId, platformMembershipId: actorCtx.actor.platformMembershipId! },
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
      try {
        const rows = await tx.$queryRaw<Array<{ component_key: string }>>`
          SELECT "component_key" FROM "website_component_favorites"
          WHERE "user_id" = ${userId}::uuid AND "school_id" IS NULL
          ORDER BY "sort_order" ASC, "created_at" DESC
        `;
        return rows.map((r) => r.component_key);
      } catch {
        return [];
      }
    },
  );
}

export async function addUserComponentFavorite(
  actorCtx: BuilderActorContext,
  rawBody: unknown,
): Promise<string[]> {
  const parsed = componentFavoriteInputSchema.parse(rawBody);
  if (!getRegisteredStaticComponent(parsed.componentKey)) {
    throw new WebsiteBuilderServiceError("Invalid registered component key.", 400, "INVALID_COMPONENT");
  }

  const prisma = getPrismaClient();
  const userId = actorCtx.actor.userId;

  if (actorCtx.kind === "school") {
    const schoolId = actorCtx.actor.schoolId!;
    await withTenantTransaction(prisma, { schoolId, requestId: randomUUID() }, async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
      await tx.$executeRaw`
        INSERT INTO "website_component_favorites" ("id", "user_id", "school_id", "component_key", "sort_order")
        VALUES (${randomUUID()}::uuid, ${userId}::uuid, ${schoolId}::uuid, ${parsed.componentKey}, 0)
        ON CONFLICT ("user_id", "school_id", "component_key") DO NOTHING
      `;
    });
  } else {
    await withPlatformTransaction(
      prisma,
      { userId, platformMembershipId: actorCtx.actor.platformMembershipId! },
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
        await tx.$executeRaw`
          INSERT INTO "website_component_favorites" ("id", "user_id", "school_id", "component_key", "sort_order")
          VALUES (${randomUUID()}::uuid, ${userId}::uuid, NULL, ${parsed.componentKey}, 0)
          ON CONFLICT ("user_id", "school_id", "component_key") DO NOTHING
        `;
      },
    );
  }

  return listUserComponentFavorites(actorCtx);
}

export async function removeUserComponentFavorite(
  actorCtx: BuilderActorContext,
  componentKey: string,
): Promise<string[]> {
  const prisma = getPrismaClient();
  const userId = actorCtx.actor.userId;

  if (actorCtx.kind === "school") {
    const schoolId = actorCtx.actor.schoolId!;
    await withTenantTransaction(prisma, { schoolId, requestId: randomUUID() }, async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
      await tx.$executeRaw`
        DELETE FROM "website_component_favorites"
        WHERE "user_id" = ${userId}::uuid AND "school_id" = ${schoolId}::uuid AND "component_key" = ${componentKey}
      `;
    });
  } else {
    await withPlatformTransaction(
      prisma,
      { userId, platformMembershipId: actorCtx.actor.platformMembershipId! },
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}::text, true)`;
        await tx.$executeRaw`
          DELETE FROM "website_component_favorites"
          WHERE "user_id" = ${userId}::uuid AND "school_id" IS NULL AND "component_key" = ${componentKey}
        `;
      },
    );
  }

  return listUserComponentFavorites(actorCtx);
}
