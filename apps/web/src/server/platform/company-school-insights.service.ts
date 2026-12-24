import "server-only";
import { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { companyTransaction } from "./company-access";

type Owner = { membership_id: string; school_id: string; school: string; code: string; owner: string; total: bigint };

export function getCompanySchoolOwners(
  actor: VerifiedPlatformActor,
  input: { search?: string; page?: number; ids?: string[]; limit?: number } = {},
) {
  const limit = Math.min(Math.max(input.limit ?? 30, 1), 100);
  const offset = Math.max(input.page ?? 0, 0) * limit;
  if (input.ids?.length === 0) return Promise.resolve([]);
  const ids = input.ids ? Prisma.sql`ARRAY[${Prisma.join(input.ids)}]::uuid[]` : Prisma.sql`NULL::uuid[]`;
  return companyTransaction(actor, "platform.schools.owners.view", (tx) => tx.$queryRaw<Owner[]>`
    SELECT * FROM public.company_school_owners(${input.search?.trim().slice(0, 100) || null}, ${limit}, ${offset}, ${ids})
  `);
}

export function getCompanySchoolPopulation(actor: VerifiedPlatformActor, ids?: string[]) {
  if (ids?.length === 0) return Promise.resolve([]);
  const selection = ids ? Prisma.sql`ARRAY[${Prisma.join(ids)}]::uuid[]` : Prisma.sql`NULL::uuid[]`;
  return companyTransaction(actor, "platform.analytics.view", (tx) => tx.$queryRaw<Array<{
    school_id: string | null; students: number; employees: number; logo: string | null;
  }>>`SELECT * FROM public.company_school_population(${selection})`);
}

export async function getCompanySchoolDistribution(actor: VerifiedPlatformActor) {
  const rows = await companyTransaction(actor, "platform.schools.view", (tx) => tx.$queryRaw<Array<{
    group_name: string; key: string; label: string; count: bigint;
  }>>`SELECT group_name, filter_key AS key, filter_label AS label, school_count AS count FROM public.company_school_distribution()`);
  return rows.map((row) => ({ ...row, count: Number(row.count) }));
}

export function getSchoolNetworkAccounts(actor: VerifiedPlatformActor, administrators: boolean, search: string, page: number) {
  return companyTransaction(actor, "platform.schools.owners.view", (tx) => tx.$queryRaw<Array<{
    assignment_id: string; school_id: string; school: string; code: string; member_name: string; role_key: string; scope_label: string; total: bigint;
  }>>`SELECT * FROM public.company_school_access_directory(${administrators}, ${search || null}, 30, ${page * 30})`);
}

export function getSchoolOverviewSubscriptionMetrics(actor: VerifiedPlatformActor, now: Date) {
  return companyTransaction(actor, "platform.subscriptions.view", async (tx) => {
    const [trend, averages] = await Promise.all([
      tx.$queryRaw<Array<{ month: string; count: number }>>`
        SELECT to_char(date_trunc('month', created_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS month,
          count(DISTINCT subscription_id)::int AS count
        FROM subscription_events WHERE event_type = 'TRIAL_CONVERTED'
          AND created_at >= date_trunc('month', ${now}::timestamptz AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' - interval '11 months'
        GROUP BY 1 ORDER BY 1`,
      tx.$queryRaw<Array<{ currency: string; cycle: string; average: string }>>`
        SELECT currency, billing_cycle AS cycle, round(avg(agreed_price_minor::numeric))::text AS average
        FROM school_subscriptions WHERE status = 'ACTIVE' AND current_period_start <= ${now} AND current_period_end > ${now}
        GROUP BY currency, billing_cycle ORDER BY currency, billing_cycle`,
    ]);
    return { trend, averages };
  });
}

export function getSchoolOverviewMobileMetrics(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.mobile_apps.view", async (tx) => {
    const [android, iphone] = await Promise.all([
      tx.schoolApplication.count({ where: { status: { in: ["CONFIGURED", "BUILDING", "READY"] }, androidBuilds: { some: { status: "COMPLETED", signatureVerified: true } } } }),
      tx.schoolApplication.count({ where: { status: { in: ["CONFIGURED", "BUILDING", "READY"] }, pwaManifest: { isNot: null } } }),
    ]);
    return { android, iphone };
  });
}


export async function getSchoolOverviewCounts(actor: VerifiedPlatformActor, month: string, year: string) {
  const [data] = await companyTransaction(actor, "platform.schools.view", (tx) => tx.$queryRaw<Array<{
    due: number; expired: number; missing_owner: number; direct: number; partner: number; registered_month: number;
    registered_year: number; follow_up: number; missing_site: number; missing_app: number; expiring_trials: number;
  }>>`SELECT * FROM public.company_school_overview_counts(${month}::date, ${year}::date)`);
  if (!data) throw new Error("School overview totals are unavailable.");
  return data;
}
