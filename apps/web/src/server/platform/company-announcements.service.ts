import "server-only";
import { randomUUID } from "node:crypto";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { sanitizeSupportText } from "@arclivo/support";
import { z } from "zod";
import { companyTransaction } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

const permission = "platform.announcements.publish";
const announcement = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("draft"), title: z.string().trim().min(3).max(200), body: z.string().trim().min(10).max(20000),
    priority: z.enum(["NORMAL", "HIGH", "URGENT"]), audienceType: z.enum(["COMPANY_ADMIN", "SALES_PARTNER"]).default("COMPANY_ADMIN") }).strict(),
  z.object({ mode: z.literal("publish"), id: z.uuid() }).strict(),
]);

export function listCompanyAnnouncements(actor: VerifiedPlatformActor, page: number) {
  return companyTransaction(actor, permission, async (tx) => {
    const where = { audiences: { some: { audienceType: { in: ["COMPANY_ADMIN", "SALES_PARTNER"] } } } };
    const [items, total] = await Promise.all([
      tx.platformAnnouncement.findMany({ where, include: { audiences: { select: { audienceType: true } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 25, skip: page * 25 }),
      tx.platformAnnouncement.count({ where }),
    ]);
    return { items, total };
  });
}

export function saveCompanyAnnouncement(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = announcement.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Enter a valid title, announcement, and priority.", "INVALID_INPUT");
  const values = parsed.data;
  return companyTransaction(actor, permission, async (tx, membershipId) => {
    let id: string;
    if (values.mode === "draft") {
      const title = sanitizeSupportText(values.title);
      const body = sanitizeSupportText(values.body, 20000);
      if (title.length < 3 || body.length < 10) throw new PlatformReportingError("Enter a title and message in plain text.", "INVALID_INPUT");
      const created = await tx.platformAnnouncement.create({
        data: { id: randomUUID(), title, body,
          type: "INTERNAL", priority: values.priority, status: "DRAFT",
          audiences: { create: { id: randomUUID(), audienceType: values.audienceType, audienceRef: "company" } } },
        select: { id: true },
      });
      id = created.id;
    } else {
      id = values.id;
      const updated = await tx.platformAnnouncement.updateMany({
        where: { id, status: "DRAFT", audiences: { some: { audienceType: { in: ["COMPANY_ADMIN", "SALES_PARTNER"] } } } },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      });
      if (!updated.count) throw new PlatformReportingError("That draft is unavailable for publication.", "INVALID_INPUT");
    }
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: values.mode === "publish" ? "company.announcement.published" : "company.announcement.drafted",
      entityType: "PlatformAnnouncement", entityId: id,
      metadata: values.mode === "draft" ? { audienceType: values.audienceType, priority: values.priority } : {},
    });
    return { id };
  });
}
