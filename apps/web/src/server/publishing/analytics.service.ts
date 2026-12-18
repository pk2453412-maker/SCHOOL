import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  classifyAnalyticsDeviceCategory,
  extractSafeReferrerHost,
  sanitizeAnalyticsPagePath,
  summarizeDailyAnalyticsRows,
} from "@arclivo/website-builder";
import { runAuthorizedWebsiteTx } from "./publishing-auth";

export async function recordPublicWebsitePageView(input: {
  schoolId: string;
  pagePath: string;
  userAgent?: string | null;
  referrer?: string | null;
  ownHostname?: string | null;
}) {
  if (process.env.WEBSITE_ANALYTICS_ENABLED !== "true") {
    return { recorded: false, reason: "WEBSITE_ANALYTICS_ENABLED=false" };
  }
  const cleanPath = sanitizeAnalyticsPagePath(input.pagePath);
  if (!cleanPath) return { recorded: false, reason: "Excluded or invalid path" };
  const deviceCategory = classifyAnalyticsDeviceCategory(input.userAgent);
  const referrerDomain = extractSafeReferrerHost(input.referrer, input.ownHostname);
  const metricDate = new Date().toISOString().slice(0, 10);

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: input.schoolId, requestId: randomUUID() },
    async (tx) => {
      const website = await tx.website.findUnique({ where: { schoolId: input.schoolId }, select: { id: true, publicationStatus: true } });
      if (!website || website.publicationStatus !== "PUBLISHED") {
        return { recorded: false, reason: "Website not published" };
      }

      await tx.$executeRaw`
        INSERT INTO "website_analytics_daily" (
          "id", "school_id", "website_id", "metric_date", "page_path", "device_category", "referrer_domain", "page_views"
        ) VALUES (
          ${randomUUID()}::uuid, ${input.schoolId}::uuid, ${website.id}::uuid, ${metricDate}::date, ${cleanPath}, ${deviceCategory}, ${referrerDomain}, 1
        )
        ON CONFLICT ("school_id", "website_id", "metric_date", "page_path", "device_category") DO UPDATE SET
          "page_views" = "website_analytics_daily"."page_views" + 1
      `;
      return { recorded: true };
    },
  );
}

export async function getWebsiteAnalyticsDashboardData(websiteId: string, days = 30) {
  const safeDays = Math.min(365, Math.max(1, Math.floor(days)));
  const since = new Date(Date.now() - safeDays * 86400_000).toISOString().slice(0, 10);
  const prevSince = new Date(Date.now() - safeDays * 2 * 86400_000).toISOString().slice(0, 10);

  return runAuthorizedWebsiteTx(
    websiteId,
    { schoolPermission: "school.website.view_analytics", platformPermission: "platform.websites.view_analytics" },
    async (tx, ctx) => {
      const [rows, prevRows, enquiryCounts, appCounts, contactCounts, perfRows] = await Promise.all([
        tx.$queryRaw<Array<{ metric_date: Date | string; page_path: string; device_category: string; referrer_domain: string | null; page_views: number; enquiry_submissions: number; contact_submissions: number }>>`
          SELECT "metric_date", "page_path", "device_category", "referrer_domain", "page_views", "enquiry_submissions", "contact_submissions"
          FROM "website_analytics_daily"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid AND "metric_date" >= ${since}::date
          ORDER BY "metric_date" ASC
        `.catch(() => []),
        tx.$queryRaw<Array<{ cnt: bigint }>>`
          SELECT COALESCE(SUM("page_views"), 0)::bigint AS cnt
          FROM "website_analytics_daily"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
            AND "metric_date" >= ${prevSince}::date AND "metric_date" < ${since}::date
        `.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "admission_enquiries" WHERE "school_id" = ${ctx.schoolId}::uuid AND "created_at" >= ${since}::date`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "admission_applications" WHERE "school_id" = ${ctx.schoolId}::uuid AND "submitted_at" >= ${since}::date`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<{ cnt: bigint }>>`SELECT COUNT(*)::bigint AS cnt FROM "contact_enquiries" WHERE "school_id" = ${ctx.schoolId}::uuid AND "created_at" >= ${since}::date`.catch(() => [{ cnt: 0n }]),
        tx.$queryRaw<Array<Record<string, unknown>>>`
          SELECT * FROM "website_performance_snapshots"
          WHERE "school_id" = ${ctx.schoolId}::uuid AND "website_id" = ${ctx.websiteId}::uuid
          ORDER BY "measured_at" DESC LIMIT 10
        `.catch(() => []),
      ]);

      const normalizedRows = rows.map((r) => ({
        date:
          r.metric_date instanceof Date
            ? r.metric_date.toISOString().slice(0, 10)
            : String(r.metric_date ?? "").slice(0, 10),
        pagePath: r.page_path,
        deviceCategory: r.device_category,
        referrerDomain: r.referrer_domain,
        pageViews: Number(r.page_views ?? 0),
        enquirySubmissions: Number(r.enquiry_submissions ?? 0),
        contactSubmissions: Number(r.contact_submissions ?? 0),
      }));

      const summary = summarizeDailyAnalyticsRows(normalizedRows);

      // Fill genuine aggregate form intake totals without fabricating non-collected pageviews
      summary.totalEnquirySubmissions = Number(enquiryCounts[0]?.cnt ?? 0);
      summary.totalContactSubmissions = Number(contactCounts[0]?.cnt ?? 0);

      let admissionPageViews = 0;
      let contactPageViews = 0;
      let schoolAppViews = 0;
      const referrerTotals = new Map<string, number>();
      const dailyTotals = new Map<string, { pageViews: number; formSubmissions: number }>();

      for (const row of normalizedRows) {
        if (row.pagePath.includes("admission") || row.pagePath.includes("application")) {
          admissionPageViews += row.pageViews;
        }
        if (row.pagePath.includes("contact")) {
          contactPageViews += row.pageViews;
        }
        if (row.pagePath.includes("school-app") || row.pagePath.includes("download")) {
          schoolAppViews += row.pageViews;
        }
        if (row.referrerDomain) {
          referrerTotals.set(
            row.referrerDomain,
            (referrerTotals.get(row.referrerDomain) ?? 0) + row.pageViews,
          );
        }
        if (row.date) {
          const prev = dailyTotals.get(row.date) ?? { pageViews: 0, formSubmissions: 0 };
          dailyTotals.set(row.date, {
            pageViews: prev.pageViews + row.pageViews,
            formSubmissions: prev.formSubmissions + row.enquirySubmissions + row.contactSubmissions,
          });
        }
      }

      const referrerSources = [...referrerTotals.entries()]
        .map(([host, views]) => ({ host, views }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10);

      const dailySeries = [...dailyTotals.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, vals]) => ({ date, ...vals }));

      return {
        analyticsEnabled: process.env.WEBSITE_ANALYTICS_ENABLED === "true",
        days: safeDays,
        summary,
        submittedApplicationsCount: Number(appCounts[0]?.cnt ?? 0),
        admissionPageViews,
        contactPageViews,
        schoolAppViews,
        previousPeriodViews: Number(prevRows[0]?.cnt ?? 0),
        referrerSources,
        dailySeries,
        performanceSnapshots: perfRows,
      };
    },
  );
}
