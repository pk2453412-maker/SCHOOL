import "server-only";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { companyTransaction, hasCompanyPermission } from "./company-access";
import { listPlatformWebsiteProjects } from "./platform-website.service";
import { getCompanySchoolOwners } from "./company-school-insights.service";
import { getPlatformBranches, getPlatformDomains, PlatformReportingError } from "./platform-reporting.service";

type Result = { id: string; label: string; detail?: string; href: string };
type Category = { label: string; items: Result[] };

export async function searchCompany(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = z.string().trim().min(2).max(80).safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Enter 2 to 80 search characters.", "INVALID_INPUT");
  const value = parsed.data;
  // Prisma maps contains to LIKE on PostgreSQL.
  const match = { contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const uid = z.uuid().safeParse(value).success ? value : undefined;
  const authorized = await companyTransaction(actor, "platform.search.use", async (tx) => {
    const domains = [
      "platform.schools.view", "platform.schools.owners.view", "platform.branches.view", "platform.website_projects.view", "platform.domains.view",
      "platform.subscriptions.view", "platform.billing.invoices.view", "platform.billing.payments.view",
      "platform.sales.leads.assign", "platform.roles.view", "platform.support.view", "platform.mobile.manage_releases",
    ];
    const flags = await Promise.all(domains.map((key) => hasCompanyPermission(tx, actor, key)));
    return new Set(domains.filter((_, index) => flags[index]));
  });
  const limit = 5;
  const search = (
    key: string, label: string, callback: (tx: Prisma.TransactionClient) => Promise<Result[]>,
  ): Promise<Category> | null => authorized.has(key)
    ? companyTransaction(actor, key, async (tx) => ({ label, items: await callback(tx) }))
    : null;
  const queries = [
    authorized.has("platform.schools.owners.view") ? getCompanySchoolOwners(actor, { search: value, limit }).then((rows) => ({
      label: "School owners",
      items: rows.map((row) => ({ id: row.membership_id, label: row.owner, detail: row.school, href: "/admin/schools/" + row.school_id })),
    })) : null,
    search("platform.schools.view", "Schools", async (tx) => (await tx.school.findMany({
      where: { OR: [{ name: match }, { schoolCode: match }, { slug: match }] },
      select: { id: true, name: true, schoolCode: true }, orderBy: [{ name: "asc" }, { id: "asc" }], take: limit,
    })).map((row) => ({ id: row.id, label: row.name, detail: row.schoolCode, href: "/admin/schools/" + row.id }))),
    authorized.has("platform.branches.view") ? getPlatformBranches(actor, { search: value, pageSize: limit }).then((page) => ({
      label: "Branches", items: page.items.map((row) => ({ id: row.id, label: row.name, detail: row.schoolName, href: "/admin/branches?schoolId=" + row.schoolId + "&search=" + encodeURIComponent(row.code) })),
    })) : null,
    authorized.has("platform.website_projects.view") ? listPlatformWebsiteProjects(actor, { search: value.replace(/[\\%_]/g, "\\$&"), pageSize: limit }).then((page) => ({
      label: "Websites", items: page.items.map((row) => ({ id: row.id, label: row.name, detail: row.school.name, href: "/admin/websites/" + row.id })),
    })) : null,
    authorized.has("platform.domains.view") ? getPlatformDomains(actor, { search: value, pageSize: limit }).then((page) => ({
      label: "Domains", items: page.items.map((row) => ({ id: row.id, label: row.hostname, href: "/admin/domains/" + row.id })),
    })) : null,
    search("platform.subscriptions.view", "Subscriptions", async (tx) => (await tx.schoolSubscription.findMany({
      where: { OR: [{ school: { name: match } }, { school: { schoolCode: match } }, { planVersion: { plan: { code: match } } }, ...(uid ? [{ id: uid }] : [])] },
      select: { id: true, status: true, school: { select: { name: true } }, planVersion: { select: { plan: { select: { code: true } } } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: limit,
    })).map((row) => ({ id: row.id, label: row.school.name, detail: row.planVersion.plan.code + " · " + row.status, href: "/admin/subscriptions?record=" + row.id }))),
    search("platform.billing.invoices.view", "Invoices", async (tx) => (await tx.billingInvoice.findMany({
      where: { invoiceNumber: match }, select: { id: true, invoiceNumber: true, school: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: limit,
    })).map((row) => ({ id: row.id, label: row.invoiceNumber, detail: row.school.name, href: "/admin/billing/invoices?record=" + row.id }))),
    search("platform.billing.payments.view", "Payments", async (tx) => (await tx.billingPayment.findMany({
      where: { OR: [{ providerPaymentId: match }, { providerOrderId: match }, { manual: { is: { transactionRef: match } } }, ...(uid ? [{ id: uid }] : [])] },
      select: { id: true, providerPaymentId: true, providerOrderId: true, school: { select: { name: true } }, manual: { select: { transactionRef: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: limit,
    })).map((row) => ({ id: row.id, label: row.manual?.transactionRef ?? row.providerPaymentId ?? row.providerOrderId ?? row.id,
      detail: row.school.name, href: "/admin/billing/payments?record=" + row.id }))),
    search("platform.sales.leads.assign", "Sales leads", async (tx) => (await tx.salesLead.findMany({
      where: { OR: [{ schoolName: match }, { referenceCode: match }] },
      select: { id: true, schoolName: true, referenceCode: true }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: limit,
    })).map((row) => ({ id: row.id, label: row.schoolName, detail: row.referenceCode, href: "/admin/sales/leads/" + row.id }))),
    search("platform.roles.view", "Sales partners", async (tx) => {
      const now = new Date();
      const rows = await tx.platformMembership.findMany({
        where: { status: "ACTIVE", user: { status: "ACTIVE", OR: [{ displayName: match }, { email: match }] },
          roleAssignments: { some: {
            status: "ACTIVE", revokedAt: null, startsAt: { lte: now },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            role: { key: "SALES_EXECUTIVE", context: "PLATFORM", isSystem: true, isActive: true, archivedAt: null },
          } },
        }, select: { id: true, user: { select: { displayName: true } } },
        orderBy: [{ user: { displayName: "asc" } }, { id: "asc" }], take: limit,
      });
      return rows.map((row) => ({ id: row.id, label: row.user.displayName, href: "/platform/roles#member-" + row.id }));
    }),
    search("platform.support.view", "Support tickets", async (tx) => (await tx.supportTicket.findMany({
      where: { OR: [{ ticketNumber: match }, { subject: match }] }, select: { id: true, ticketNumber: true, subject: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: limit,
    })).map((row) => ({ id: row.id, label: row.ticketNumber, detail: row.subject, href: "/admin/support/tickets/" + row.id }))),
    search("platform.mobile.manage_releases", "Application releases", async (tx) => (await tx.schoolApplicationRelease.findMany({
      where: { OR: [{ releaseIdentifier: match }, { versionName: match }] },
      select: { id: true, releaseIdentifier: true, school: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: limit,
    })).map((row) => ({ id: row.id, label: row.releaseIdentifier, detail: row.school.name, href: "/admin/mobile-apps/releases/" + row.id }))),
  ].filter((query) => query !== null);
  const results = await Promise.allSettled(queries);
  return {
    categories: results.flatMap((result) => result.status === "fulfilled" && result.value.items.length ? [result.value] : []),
    unavailable: results.filter((result) => result.status === "rejected").length,
  };
}
