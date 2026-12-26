import "server-only";
import { getEffectivePlatformPermissionsInTransaction, type VerifiedPlatformActor } from "@arclivo/permissions/server";
import type { ReportingPeriod } from "@/features/platform/reporting-period";
import { getCompanySchoolOwners, getCompanySchoolPopulation } from "./company-school-insights.service";
import { companyTransaction } from "./company-access";
import { getPlatformDashboard, getPlatformSchools } from "./platform-reporting.service";

type Point = { bucket: string; current: string; previous: string };
type Amount = { currency: string; minor: string };
type BillingFlow = Amount & {
  previousMinor: string;
  collectedMinor: string;
  refundedMinor: string;
  reversedMinor: string;
  series: Point[];
};
type InvoiceTotal = { currency: string; issued: string; outstanding: string; overdue: string };
const openTicketStates = ["NEW", "OPEN", "REOPENED", "ESCALATED", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "WAITING_FOR_INTERNAL_TEAM"] as const;

function schoolGrowth(actor: VerifiedPlatformActor, range: ReportingPeriod) {
  const duration = range.end.getTime() - range.start.getTime();
  return companyTransaction(actor, "platform.schools.view", (tx) => tx.$queryRaw<Array<{
    bucket: string; current: number; previous: number;
  }>>`
    WITH registrations AS (
      SELECT "created_at" >= ${range.start} AS current,
        date_trunc(${range.group}, timezone('UTC', "created_at") +
          CASE WHEN "created_at" < ${range.start} THEN ${duration}::bigint * interval '1 millisecond' ELSE interval '0' END) AS bucket
      FROM "schools" WHERE "created_at" >= ${range.previousStart} AND "created_at" < ${range.end}
    )
    SELECT to_char(bucket, 'YYYY-MM-DD') AS bucket,
      count(*) FILTER (WHERE current)::int AS current,
      count(*) FILTER (WHERE NOT current)::int AS previous
    FROM registrations GROUP BY bucket ORDER BY bucket
  `);
}

function collections(actor: VerifiedPlatformActor, range: ReportingPeriod) {
  const duration = range.end.getTime() - range.start.getTime();
  return companyTransaction(actor, "platform.billing.payments.view", (tx) => tx.$queryRaw<BillingFlow[]>`
    WITH cash_events AS (
      SELECT p."currency", p."captured_at" AS event_at, p."amount_minor"::numeric AS amount, 'collection' AS kind
      FROM "billing_payments" p
      WHERE p."captured_at" >= ${range.previousStart} AND p."captured_at" < ${range.end}
        AND p."status" IN ('CAPTURED', 'REFUNDED', 'REVERSED')
      UNION ALL
      SELECT r."currency", r."completed_at", -r."amount_minor"::numeric, 'refund'
      FROM "billing_refunds" r JOIN "billing_payments" p ON p."id" = r."payment_id"
      WHERE r."status" = 'COMPLETED' AND r."completed_at" >= ${range.previousStart} AND r."completed_at" < ${range.end}
        AND p."captured_at" IS NOT NULL AND (p."reversed_at" IS NULL OR r."completed_at" <= p."reversed_at")
      UNION ALL
      SELECT p."currency", p."reversed_at", -GREATEST(p."amount_minor"::numeric - COALESCE((
        SELECT sum(r."amount_minor"::numeric) FROM "billing_refunds" r WHERE r."payment_id" = p."id"
          AND r."status" = 'COMPLETED' AND r."completed_at" <= p."reversed_at"
      ), 0), 0), 'reversal'
      FROM "billing_payments" p WHERE p."status" = 'REVERSED' AND p."captured_at" IS NOT NULL
        AND p."reversed_at" >= ${range.previousStart} AND p."reversed_at" < ${range.end}
    ), buckets AS (
      SELECT currency, date_trunc(${range.group}, timezone('UTC', event_at) + CASE
        WHEN event_at < ${range.start} THEN ${duration}::bigint * interval '1 millisecond' ELSE interval '0' END) AS bucket,
        COALESCE(sum(amount) FILTER (WHERE event_at >= ${range.start}), 0) AS current,
        COALESCE(sum(amount) FILTER (WHERE event_at < ${range.start}), 0) AS previous,
        COALESCE(sum(amount) FILTER (WHERE event_at >= ${range.start} AND kind = 'collection'), 0) AS collected,
        -COALESCE(sum(amount) FILTER (WHERE event_at >= ${range.start} AND kind = 'refund'), 0) AS refunded,
        -COALESCE(sum(amount) FILTER (WHERE event_at >= ${range.start} AND kind = 'reversal'), 0) AS reversed
      FROM cash_events GROUP BY currency, bucket
    )
    SELECT currency, sum(current)::text AS minor, sum(previous)::text AS "previousMinor",
      sum(collected)::text AS "collectedMinor", sum(refunded)::text AS "refundedMinor",
      sum(reversed)::text AS "reversedMinor",
      jsonb_agg(jsonb_build_object('bucket', to_char(bucket, 'YYYY-MM-DD'), 'current', current::text, 'previous', previous::text) ORDER BY bucket) AS series
    FROM buckets GROUP BY currency ORDER BY currency
  `);
}

function billingInvoices(actor: VerifiedPlatformActor, range: ReportingPeriod) {
  return companyTransaction(actor, "platform.billing.invoices.view", (tx) => tx.$queryRaw<InvoiceTotal[]>`
    SELECT "currency",
      COALESCE(sum("total_minor"::numeric) FILTER (WHERE "issue_date" >= ${range.start} AND "issue_date" < ${range.end}), 0)::text AS issued,
      COALESCE(sum(GREATEST("total_minor"::numeric - "paid_minor"::numeric, 0)) FILTER
        (WHERE "status" IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE')), 0)::text AS outstanding,
      COALESCE(sum(GREATEST("total_minor"::numeric - "paid_minor"::numeric, 0)) FILTER
        (WHERE "status" IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE') AND "due_date" < ${range.today}), 0)::text AS overdue
    FROM "billing_invoices" WHERE "status" NOT IN ('DRAFT', 'VOID')
    GROUP BY "currency" ORDER BY "currency"
  `);
}

function subscriptions(actor: VerifiedPlatformActor, range: ReportingPeriod) {
  const inThirtyDays = new Date(range.now.getTime() + 30 * 86_400_000);
  return companyTransaction(actor, "platform.subscriptions.view", async (tx) => {
    const [mrr, plans, soon, expired] = await Promise.all([
      tx.$queryRaw<Amount[]>`
        SELECT "currency", round(sum(
          "agreed_price_minor"::numeric * CASE "billing_cycle"
            WHEN 'MONTHLY' THEN 12 WHEN 'QUARTERLY' THEN 4 WHEN 'HALF_YEARLY' THEN 2 WHEN 'YEARLY' THEN 1 ELSE 0 END
        ) / 12)::text AS minor
        FROM "school_subscriptions"
        WHERE "status" = 'ACTIVE' AND "current_period_start" <= ${range.now} AND "current_period_end" > ${range.now}
          AND "billing_cycle" IN ('MONTHLY','QUARTERLY','HALF_YEARLY','YEARLY')
        GROUP BY "currency" ORDER BY "currency"
      `,
      tx.$queryRaw<Array<{ plan: string; cycle: string; schools: number }>>`
        SELECT COALESCE(pv."configuration"->>'name', p."code") AS plan,
          CASE WHEN s."status" = 'TRIALING' THEN 'TRIAL' ELSE s."billing_cycle" END AS cycle,
          count(DISTINCT s."school_id")::int AS schools
        FROM "school_subscriptions" s JOIN "plan_versions" pv ON s."plan_version_id" = pv."id"
        JOIN "subscription_plans" p ON p."id" = pv."plan_id"
        WHERE (s."status" = 'TRIALING' AND s."trial_ends_at" > ${range.now})
          OR (s."status" = 'ACTIVE' AND s."current_period_start" <= ${range.now} AND s."current_period_end" > ${range.now})
        GROUP BY 1, 2 ORDER BY schools DESC, plan, cycle
      `,
      tx.schoolSubscription.count({ where: {
        status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "GRACE_PERIOD"] },
        cancelAtPeriodEnd: false, renewalAt: { gte: range.now, lt: inThirtyDays },
      } }),
      tx.schoolSubscription.count({ where: { status: "EXPIRED" } }),
    ]);
    return { mrr, plans, soon, expired };
  });
}

function sales(actor: VerifiedPlatformActor, range: ReportingPeriod) {
  return companyTransaction(actor, "platform.sales.leads.assign", async (tx) => {
    const where = { createdAt: { gte: range.start, lt: range.end } };
    const [leads, demos, converted, [partners]] = await Promise.all([
      tx.salesLead.groupBy({ by: ["status"], where, _count: { _all: true } }),
      tx.salesDemoRequest.count({ where }),
      tx.salesSchoolOnboarding.count({ where: { school: { is: { createdAt: { gte: range.start, lt: range.end } } } } }),
      tx.$queryRaw<Array<{ count: number }>>`
        WITH company_roles AS (
          SELECT m.user_id, r.key FROM platform_memberships m
          JOIN users u ON u.id = m.user_id AND u.status = 'ACTIVE'
          JOIN platform_role_assignments a ON a.membership_id = m.id
          JOIN roles r ON r.id = a.role_id
          WHERE m.status = 'ACTIVE' AND a.status = 'ACTIVE' AND a.revoked_at IS NULL AND a.starts_at <= ${range.now}
            AND (a.expires_at IS NULL OR a.expires_at > ${range.now})
            AND r.context = 'PLATFORM' AND r.school_id IS NULL AND r.is_system AND r.is_active AND r.archived_at IS NULL
        )
        SELECT count(DISTINCT partner.user_id)::int AS count FROM company_roles partner
        WHERE partner.key = 'SALES_EXECUTIVE' AND NOT EXISTS (
          SELECT 1 FROM company_roles admin WHERE admin.user_id = partner.user_id AND admin.key = 'SUPER_ADMIN'
        )
      `,
    ]);
    const total = leads.reduce((sum, row) => sum + row._count._all, 0);
    const contacted = leads.filter(({ status }) => ["CONTACTED", "QUALIFIED", "DEMO_REQUESTED", "DEMO_SCHEDULED", "DEMO_COMPLETED", "PROPOSAL_SENT", "NEGOTIATION", "WON"].includes(status))
      .reduce((sum, row) => sum + row._count._all, 0);
    return { total, demos, contacted, converted, partners: partners?.count ?? 0, won: leads.find(({ status }) => status === "WON")?._count._all ?? 0 };
  });
}

function support(actor: VerifiedPlatformActor, range: ReportingPeriod) {
  return companyTransaction(actor, "platform.support.view", async (tx) => {
    const [open, inProgress, resolved, overdue] = await Promise.all([
      tx.supportTicket.count({ where: { status: { in: [...openTicketStates] } } }),
      tx.supportTicket.count({ where: { status: "IN_PROGRESS" } }),
      tx.supportTicket.count({ where: { resolutionAt: { gte: range.start, lt: range.end } } }),
      tx.supportTicket.count({ where: { status: { in: [...openTicketStates] },
        sla: { is: { resolutionDue: { lt: range.now }, resolutionAt: null } } } }),
    ]);
    return { open, inProgress, resolved, overdue };
  });
}

async function recentSchools(actor: VerifiedPlatformActor, input: { search?: string; status?: string; sort?: "recent" | "name"; page: number }, access: { subscriptions: boolean; owners: boolean; analytics: boolean }) {
  const page = await getPlatformSchools(actor, { ...input, pageSize: 6 });
  const ids = page.items.map(({ id }) => id);
  if (!ids.length) return { ...page, subscriptions: [], owners: [], population: [] };
  const [subscriptions, owners, population] = await Promise.all([
    optional(access.subscriptions, "recent school subscriptions", () => companyTransaction(actor, "platform.subscriptions.view", (tx) =>
    tx.schoolSubscription.findMany({
      where: { schoolId: { in: ids } }, distinct: ["schoolId"],
      orderBy: [{ schoolId: "asc" }, { createdAt: "desc" }, { id: "desc" }],
      select: { id: true, schoolId: true, status: true, renewalAt: true, planVersion: { select: { plan: { select: { code: true } }, configuration: true } } },
    }))),
    optional(access.owners, "school owners", () => getCompanySchoolOwners(actor, { ids, limit: 100 })),
    optional(access.analytics, "recent school population", () => getCompanySchoolPopulation(actor, ids)),
  ]);
  return { ...page, owners: owners ?? [], population: population ?? [], subscriptions: subscriptions?.map(({ planVersion, ...row }) => {
    const config = planVersion.configuration;
    const name = config && typeof config === "object" && !Array.isArray(config) && typeof config.name === "string" ? config.name : planVersion.plan.code;
    return { ...row, name };
  }) ?? [] };
}

async function available<T>(label: string, request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    console.warn("Company dashboard section unavailable", { section: label, name: error instanceof Error ? error.name : "UnknownError" });
    return null;
  }
}

const optional = <T>(enabled: boolean, label: string, load: () => Promise<T>) => enabled ? available(label, load()) : Promise.resolve(null);

export async function getCompanyDashboard(
  actor: VerifiedPlatformActor,
  range: ReportingPeriod,
  directory: Parameters<typeof recentSchools>[1],
  view: "overview" | "reports" | "usage" | "all" = "all",
) {
  // The summary export requests all sections. Screen loads only need the visible view.
  const overview = view === "overview" || view === "all";
  const reports = view === "reports" || view === "all";
  const usage = view === "usage" || view === "all";
  const access = await companyTransaction(actor, "platform.schools.view", async (tx) => {
    const grants = await getEffectivePlatformPermissionsInTransaction(tx, actor);
    const keys = new Set(grants.filter((grant) => grant.scopes.includes("PLATFORM")).map((grant) => grant.permissionKey));
    const finance = keys.has("platform.billing.view");
    return {
      finance,
      payments: finance && keys.has("platform.billing.payments.view"),
      invoices: finance && keys.has("platform.billing.invoices.view"),
      subscriptions: keys.has("platform.subscriptions.view"),
      sales: keys.has("platform.sales.leads.assign"),
      support: keys.has("platform.support.view"),
      mobile: keys.has("platform.mobile_apps.view"),
      distribution: keys.has("platform.mobile_apps.analytics.view"),
      websites: keys.has("platform.website_projects.view"),
      websiteUsage: keys.has("platform.websites.view_analytics"),
      analytics: keys.has("platform.analytics.view"),
      owners: keys.has("platform.schools.owners.view"),
      createSchool: keys.has("platform.schools.create"),
      activity: keys.has("platform.activity.view"),
      branches: keys.has("platform.branches.view"),
    };
  });
  const [network, growth, payments, invoices, plans, salesData, tickets, recent, mobile, pendingPayments, population, websiteUsage, distribution] = await Promise.all([
    available("school network", getPlatformDashboard(actor)),
    optional(overview, "school growth", () => schoolGrowth(actor, range)),
    optional((overview || reports) && access.payments, "collections", () => collections(actor, range)),
    optional(reports && access.invoices, "invoices", () => billingInvoices(actor, range)),
    optional((overview || reports) && access.subscriptions, "subscriptions", () => subscriptions(actor, range)),
    optional(reports && access.sales, "sales", () => sales(actor, range)),
    optional(reports && access.support, "support", () => support(actor, range)),
    optional(overview, "recent schools", () => recentSchools(actor, directory, access)),
    optional(usage && access.mobile, "published apps", () => companyTransaction(actor, "platform.mobile_apps.view", (tx) =>
      tx.schoolApplicationRelease.count({ where: { status: "PUBLISHED" } }))),
    optional(reports && access.payments, "pending payments", () => companyTransaction(actor, "platform.billing.payments.view", (tx) =>
      tx.manualPayment.count({ where: { status: "PENDING_VERIFICATION" } }))),
    optional(usage && access.analytics, "school network population", () => getCompanySchoolPopulation(actor)),
    optional(usage && access.websiteUsage, "website usage", () => companyTransaction(actor, "platform.websites.view_analytics", (tx) =>
      tx.$queryRaw<Array<{ page_views: bigint | null }>>`
        SELECT public.company_website_page_views(${range.start.toISOString().slice(0, 10)}::date,
          ${range.end.toISOString().slice(0, 10)}::date) AS page_views
      `)),
    optional(usage && access.distribution, "school app distribution", () => companyTransaction(actor, "platform.mobile_apps.analytics.view", (tx) =>
      tx.applicationDownloadEvent.groupBy({
        by: ["eventType"], where: { occurredAt: { gte: range.start, lt: range.end },
          eventType: { in: ["ANDROID_DOWNLOAD_REQUESTED", "PWA_STANDALONE_LAUNCH"] } },
        _count: { _all: true },
      }))),
  ]);
  return { access, network, growth, payments, invoices, plans, sales: salesData, tickets, recent, mobile, pendingPayments, population: population?.[0] ?? null, websiteViews: websiteUsage?.[0]?.page_views ?? null, distribution,
    refreshedAt: [network, growth, payments, invoices, plans, salesData, tickets, recent, mobile, pendingPayments].some((value) => value !== null) ? new Date() : null };
}
