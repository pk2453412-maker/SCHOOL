import { websiteTemplateRegistry } from "@arclivo/website-builder";
import { ACADEMY_TUTORIALS } from "../academy/academy-catalog";
import { listPublishedChangelogEntries } from "../changelog/changelog-registry";
import { listPublishedDocs } from "../documentation/docs-catalog";
import { helpDocumentationCatalog } from "../help-center/help-catalog";
import { editorialResourceCatalog } from "../resources/resource-catalog";

const STATIC_MARKETING_PATHS = [
  "/",
  "/product",
  "/features",
  "/products/school-erp",
  "/products/website-builder",
  "/products/mobile-apps",
  "/products/lms",
  "/products/finance",
  "/products/attendance",
  "/products/hr-payroll",
  "/products/examinations",
  "/products/automation",
  "/products/analytics",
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
  "/templates",
  "/book-demo",
  "/about",
  "/company/vision",
  "/technology",
  "/brand",
  "/changelog",
  "/roadmap",
  "/implementation",
  "/docs",
  "/getting-started",
  "/academy",
  "/customers",
  "/status",
  "/status/incidents",
  "/contact",
  "/security",
  "/help",
  "/resources",
  "/faq",
  "/privacy",
  "/terms",
  "/data-protection",
  "/refund-policy",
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
  for (const lesson of ACADEMY_TUTORIALS) paths.add(`/academy/${lesson.slug}`);
  for (const template of websiteTemplateRegistry) {
    if (template.available) paths.add(`/templates/${template.key}`);
  }
  return Array.from(paths);
}
