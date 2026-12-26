import { websiteTemplateRegistry } from "@arclivo/website-builder";
import { ACADEMY_TUTORIALS } from "../academy/academy-catalog";
import { blogArticlesCatalog } from "../blog/blog-catalog";
import { listPublishedChangelogEntries } from "../changelog/changelog-registry";
import { listPublishedDocs } from "../documentation/docs-catalog";
import { helpDocumentationCatalog } from "../help-center/help-catalog";
import { editorialResourceCatalog } from "../resources/resource-catalog";

const STATIC_MARKETING_PATHS = [
  "/",
  "/product",
  "/products",
  "/solutions",
  "/features",
  "/products/school-erp",
  "/products/student-management",
  "/products/admissions",
  "/products/attendance",
  "/products/timetable",
  "/products/homework",
  "/products/examinations",
  "/products/fees-finance",
  "/products/finance",
  "/products/hr-payroll",
  "/products/library",
  "/products/transport",
  "/products/hostel",
  "/products/inventory",
  "/products/communication",
  "/products/documents",
  "/products/school-website",
  "/products/website-builder",
  "/products/mobile-app",
  "/products/mobile-apps",
  "/products/multi-branch",
  "/products/lms",
  "/products/automation",
  "/products/analytics",
  "/solutions/school-owners",
  "/solutions/principals",
  "/solutions/administrators",
  "/solutions/teachers",
  "/solutions/parents",
  "/solutions/students",
  "/solutions/accountants",
  "/solutions/multi-branch-schools",
  "/solutions/residential-schools",
  "/solutions/school-operations",
  "/solutions/schools",
  "/solutions/school-groups",
  "/studio",
  "/studio/website",
  "/studio/mobile-app",
  "/demo",
  "/demo/school",
  "/tour",
  "/tools",
  "/tools/readiness",
  "/tools/software-cost",
  "/tools/fee-calculator",
  "/tools/erp-selector",
  "/tools/website-audit",
  "/compare",
  "/pricing",
  "/pricing-calculator",
  "/templates",
  "/book-demo",
  "/request-quote",
  "/request-callback",
  "/partners",
  "/about",
  "/company/vision",
  "/careers",
  "/technology",
  "/brand",
  "/changelog",
  "/updates",
  "/roadmap",
  "/implementation",
  "/docs",
  "/getting-started",
  "/academy",
  "/tutorials",
  "/customers",
  "/status",
  "/status/incidents",
  "/contact",
  "/customer-support",
  "/security",
  "/trust-center",
  "/help",
  "/resources",
  "/blog",
  "/faq",
  "/privacy",
  "/terms",
  "/data-protection",
  "/refund-policy",
  "/cancellation-policy",
  "/cookie-policy",
  "/acceptable-use",
] as const;

export function buildMarketingSitemapPaths(input?: {
  cmsResources?: readonly { slug: string }[];
  cmsHelp?: readonly { slug: string }[];
  cmsDocs?: readonly { slug: string }[];
  cmsChangelog?: readonly { slug: string }[];
}): string[] {
  const paths = new Set<string>(STATIC_MARKETING_PATHS);
  for (const article of editorialResourceCatalog) {
    if (article.status === "PUBLISHED") paths.add(`/resources/${article.slug}`);
  }
  for (const article of input?.cmsResources ?? []) paths.add(`/resources/${article.slug}`);
  for (const guide of helpDocumentationCatalog) paths.add(`/help/${guide.slug}`);
  for (const guide of input?.cmsHelp ?? []) paths.add(`/help/${guide.slug}`);
  for (const doc of listPublishedDocs()) paths.add(`/docs/${doc.slug}`);
  for (const doc of input?.cmsDocs ?? []) paths.add(`/docs/${doc.slug}`);
  for (const entry of listPublishedChangelogEntries()) paths.add(`/changelog/${entry.slug}`);
  for (const entry of input?.cmsChangelog ?? []) paths.add(`/changelog/${entry.slug}`);
  for (const lesson of ACADEMY_TUTORIALS) {
    paths.add(`/academy/${lesson.slug}`);
    paths.add(`/tutorials/${lesson.slug}`);
  }
  for (const post of blogArticlesCatalog) {
    paths.add(`/blog/${post.slug}`);
  }
  for (const template of websiteTemplateRegistry) {
    if (template.available) paths.add(`/templates/${template.key}`);
  }
  return Array.from(paths);
}
