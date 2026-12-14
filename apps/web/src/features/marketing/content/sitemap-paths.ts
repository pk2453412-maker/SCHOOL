import { websiteTemplateRegistry } from "@arclivo/website-builder";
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
  "/pricing",
  "/templates",
  "/demo",
  "/book-demo",
  "/about",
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
}): string[] {
  const paths = new Set<string>(STATIC_MARKETING_PATHS);
  for (const article of editorialResourceCatalog) {
    if (article.status === "PUBLISHED") paths.add(`/resources/${article.slug}`);
  }
  for (const article of input?.cmsResources ?? []) paths.add(`/resources/${article.slug}`);
  for (const guide of helpDocumentationCatalog) paths.add(`/help/${guide.slug}`);
  for (const guide of input?.cmsHelp ?? []) paths.add(`/help/${guide.slug}`);
  for (const template of websiteTemplateRegistry) {
    if (template.available) paths.add(`/templates/${template.key}`);
  }
  return Array.from(paths);
}
