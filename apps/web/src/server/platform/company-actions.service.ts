import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { companyTransaction, hasCompanyPermission } from "./company-access";

type Task = { id: string; title: string; subject: string; priority: "urgent" | "high" | "normal"; status: string; date: Date; href: string };

export async function getCompanyActions(actor: VerifiedPlatformActor, now = new Date()) {
  const domains = [
    "platform.schools.view", "platform.subscriptions.view", "platform.billing.invoices.view",
    "platform.billing.payments.view", "platform.billing.refunds.request", "platform.websites.view",
    "platform.mobile_apps.view", "platform.support.view", "platform.incidents.manage", "platform.automation.view", "platform.sales.manage_onboarding",
  ];
  const access = await companyTransaction(actor, "platform.schools.view", async (tx) => {
    const allowed = await Promise.all(domains.map((key) => hasCompanyPermission(tx, actor, key)));
    return domains.filter((_, index) => allowed[index]);
  });
  const tasks = await Promise.allSettled(access.map((permission) =>
    companyTransaction(actor, permission, async (tx): Promise<Task[]> => {
      const school = { select: { name: true } } as const;
      const take = 8;
      switch (permission) {
        case "platform.schools.view": return (await tx.school.findMany({
          where: { status: { in: ["DRAFT", "PENDING"] } }, select: { id: true, name: true, status: true, createdAt: true },
          orderBy: { createdAt: "asc" }, take,
        })).map((row) => ({ id: "school:" + row.id, title: row.status === "PENDING" ? "Review school activation" : "Review school onboarding",
          subject: row.name, priority: row.status === "PENDING" ? "high" : "normal", status: row.status, date: row.createdAt,
          href: "/admin/schools/" + row.id }));
        case "platform.subscriptions.view": return (await tx.schoolSubscription.findMany({
          where: { status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "GRACE_PERIOD"] }, cancelAtPeriodEnd: false,
            renewalAt: { gte: now, lt: new Date(now.getTime() + 7 * 86_400_000) } },
          select: { id: true, school, status: true, renewalAt: true }, orderBy: { renewalAt: "asc" }, take,
        })).map((row) => ({ id: "renewal:" + row.id, title: row.status === "TRIALING" ? "Trial ending soon" : "Subscription renewal",
          subject: row.school.name, priority: "high", status: row.status, date: row.renewalAt ?? now, href: "/admin/subscriptions?record=" + row.id }));
        case "platform.billing.invoices.view": return (await tx.billingInvoice.findMany({
          where: { status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] }, dueDate: { lt: now } },
          select: { id: true, invoiceNumber: true, school, dueDate: true, totalMinor: true, paidMinor: true },
          orderBy: { dueDate: "asc" }, take,
        })).filter((row) => BigInt(row.totalMinor) > BigInt(row.paidMinor)).map((row) => ({
          id: "invoice:" + row.id, title: "Review overdue invoice", subject: row.invoiceNumber + " · " + row.school.name,
          priority: "urgent", status: "OVERDUE", date: row.dueDate ?? now, href: "/admin/billing/invoices?record=" + row.id,
        }));
        case "platform.billing.payments.view": return (await tx.billingPayment.findMany({
          where: { manual: { is: { status: "PENDING_VERIFICATION" } } }, select: { id: true, school, createdAt: true },
          orderBy: { createdAt: "asc" }, take,
        })).map((row) => ({ id: "payment:" + row.id, title: "Verify manual payment", subject: row.school.name,
          priority: "high", status: "PENDING VERIFICATION", date: row.createdAt, href: "/admin/billing/payments?record=" + row.id }));
        case "platform.billing.refunds.request": return (await tx.billingRefund.findMany({
          where: { status: "REQUESTED" }, select: { id: true, payment: { select: { school } }, createdAt: true },
          orderBy: { createdAt: "asc" }, take,
        })).map((row) => ({ id: "refund:" + row.id, title: "Review refund request", subject: row.payment.school.name,
          priority: "high", status: "REQUESTED", date: row.createdAt, href: "/admin/billing/refunds?record=" + row.id }));
        case "platform.websites.view": return (await tx.websitePublicationApproval.findMany({
          where: { status: "PENDING_APPROVAL" }, select: { id: true, school, websiteId: true, createdAt: true },
          orderBy: { createdAt: "asc" }, take,
        })).map((row) => ({ id: "website:" + row.id, title: "Review website publication", subject: row.school.name,
          priority: "normal", status: "PENDING APPROVAL", date: row.createdAt, href: "/admin/websites/" + row.websiteId + "/approvals" }));
        case "platform.mobile_apps.view": {
          const [builds, releases] = await Promise.all([
            tx.applicationBuildJob.findMany({ where: { status: "FAILED" }, select: { id: true, school, applicationId: true, updatedAt: true },
              orderBy: { updatedAt: "desc" }, take }),
            tx.schoolApplicationRelease.findMany({ where: { status: "PENDING_APPROVAL" }, select: { id: true, school, updatedAt: true },
              orderBy: { updatedAt: "asc" }, take }),
          ]);
          return [
            ...builds.map((row): Task => ({ id: "build:" + row.id, title: "Investigate failed school app build", subject: row.school.name,
              priority: "high", status: "FAILED", date: row.updatedAt, href: "/admin/mobile-apps/" + row.applicationId + "/builds" })),
            ...releases.map((row): Task => ({ id: "release:" + row.id, title: "Review school application release", subject: row.school.name,
              priority: "high", status: "PENDING APPROVAL", date: row.updatedAt, href: "/admin/mobile-apps/releases/" + row.id })),
          ];
        }
        case "platform.support.view": return (await tx.supportTicket.findMany({
          where: { priority: { in: ["HIGH", "URGENT", "CRITICAL"] }, status: { notIn: ["RESOLVED", "CLOSED", "CANCELLED"] } },
          select: { id: true, subject: true, school, priority: true, status: true, createdAt: true },
          orderBy: [{ priority: "desc" }, { createdAt: "asc" }], take,
        })).map((row) => ({ id: "ticket:" + row.id, title: row.subject, subject: row.school.name,
          priority: row.priority === "URGENT" || row.priority === "CRITICAL" ? "urgent" : "high", status: row.status, date: row.createdAt, href: "/admin/support/tickets/" + row.id }));
        case "platform.incidents.manage": return (await tx.platformIncident.findMany({
          where: { status: { not: "RESOLVED" } }, select: { id: true, title: true, severity: true, status: true, detectedAt: true },
          orderBy: [{ severity: "desc" }, { detectedAt: "asc" }], take,
        })).map((row) => ({ id: "incident:" + row.id, title: row.title, subject: "Platform operations",
          priority: row.severity === "CRITICAL" ? "urgent" : "high", status: row.status, date: row.detectedAt, href: "/admin/support/incidents" }));
        case "platform.automation.view": return (await tx.$queryRaw<Array<{ id: string; status: string; school: string; created_at: Date }>>`
          SELECT * FROM public.company_automation_failures(${new Date(now.getTime() - 90 * 86_400_000)}, true, ${take})
        `).map((row) => ({ id: "automation:" + row.id, title: "Review failed automation job", subject: row.school,
          priority: "high", status: row.status, date: row.created_at, href: "/admin/automation/workers#failed-jobs" }));
        case "platform.sales.manage_onboarding": return (await tx.salesSchoolOnboarding.findMany({
          where: { stage: { in: ["ADMINISTRATIVE_REVIEW", "PROVISIONING_PENDING"] } },
          select: { id: true, schoolName: true, stage: true, updatedAt: true }, orderBy: { updatedAt: "asc" }, take,
        })).map((row) => ({ id: "sales-onboarding:" + row.id, title: "Review sales onboarding handoff", subject: row.schoolName,
          priority: "high", status: row.stage, date: row.updatedAt, href: "/admin/sales/onboarding/" + row.id }));
        default: return [];
      }
    })));
  const priority = { urgent: 0, high: 1, normal: 2 };
  return {
    unavailable: tasks.filter((result) => result.status === "rejected").length,
    items: tasks.flatMap((result) => result.status === "fulfilled" ? result.value : []).sort((left, right) =>
      priority[left.priority] - priority[right.priority] || left.date.getTime() - right.date.getTime() || left.id.localeCompare(right.id)).slice(0, 18),
  };
}
