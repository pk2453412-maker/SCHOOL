import "server-only";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { hasPlatformPermission, platformTx, SalesCrmError } from "./sales-crm.service";

const readInput = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("one"), announcementId: z.uuid() }).strict(),
  z.object({ mode: z.literal("all") }).strict(),
]);

async function requireActivePartner(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.view")) {
    throw new SalesCrmError("Sales Partner notifications are forbidden.", 403, "FORBIDDEN");
  }
  const [profile] = await tx.$queryRaw<Array<{ status: string }>>`
    SELECT status FROM sales_partner_profiles WHERE user_id = ${actor.userId}::uuid`;
  if (profile?.status !== "ACTIVE") throw new SalesCrmError("An active Sales Partner account is required.", 403, "FORBIDDEN");
}

export async function listSalesPartnerNotifications(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requireActivePartner(tx, actor);
    const [items, counts] = await Promise.all([
      tx.$queryRaw<Array<{
        id: string; title: string; body: string; priority: string; published_at: Date | null; is_read: boolean;
      }>>`
      SELECT a.id, a.title, a.body, a.priority, a.published_at, (r.read_at IS NOT NULL) AS is_read
      FROM platform_announcements a
      JOIN platform_announcement_audiences audience ON audience.announcement_id = a.id
        AND audience.audience_type = 'SALES_PARTNER'
      LEFT JOIN platform_announcement_reads r ON r.announcement_id = a.id
        AND r.membership_id = ${actor.platformMembershipId}::uuid
      WHERE a.status = 'PUBLISHED'
        AND (a.publish_at IS NULL OR a.publish_at <= CURRENT_TIMESTAMP)
        AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
      ORDER BY a.published_at DESC NULLS LAST, a.created_at DESC
      LIMIT 100`,
      tx.$queryRaw<Array<{ total: bigint }>>`
        SELECT count(*) AS total
        FROM platform_announcements a
        JOIN platform_announcement_audiences audience ON audience.announcement_id = a.id
          AND audience.audience_type = 'SALES_PARTNER'
        WHERE a.status = 'PUBLISHED'
          AND (a.publish_at IS NULL OR a.publish_at <= CURRENT_TIMESTAMP)
          AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
          AND NOT EXISTS (SELECT 1 FROM platform_announcement_reads r WHERE r.announcement_id = a.id
            AND r.membership_id = ${actor.platformMembershipId}::uuid)`,
    ]);
    return {
      items: items.map((item) => ({ ...item, publishedAt: item.published_at?.toISOString() ?? null, isRead: item.is_read })),
      unreadCount: Number(counts[0]?.total ?? 0n),
    };
  });
}

export async function markSalesPartnerNotificationsRead(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = readInput.safeParse(rawInput);
  if (!parsed.success) throw new SalesCrmError("Choose an available announcement to mark as read.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireActivePartner(tx, actor);
    if (parsed.data.mode === "one") {
      await tx.$executeRaw`
        INSERT INTO platform_announcement_reads (membership_id, announcement_id)
        SELECT ${actor.platformMembershipId}::uuid, a.id
        FROM platform_announcements a
        JOIN platform_announcement_audiences audience ON audience.announcement_id = a.id
          AND audience.audience_type = 'SALES_PARTNER'
        WHERE a.id = ${parsed.data.announcementId}::uuid AND a.status = 'PUBLISHED'
          AND (a.publish_at IS NULL OR a.publish_at <= CURRENT_TIMESTAMP)
          AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        ON CONFLICT (membership_id, announcement_id) DO NOTHING`;
    } else {
      await tx.$executeRaw`
        INSERT INTO platform_announcement_reads (membership_id, announcement_id)
        SELECT ${actor.platformMembershipId}::uuid, a.id
        FROM platform_announcements a
        JOIN platform_announcement_audiences audience ON audience.announcement_id = a.id
          AND audience.audience_type = 'SALES_PARTNER'
        WHERE a.status = 'PUBLISHED'
          AND (a.publish_at IS NULL OR a.publish_at <= CURRENT_TIMESTAMP)
          AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        ON CONFLICT (membership_id, announcement_id) DO NOTHING`;
    }
    return { ok: true };
  });
}
