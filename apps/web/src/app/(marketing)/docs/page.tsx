import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import {
  DocsPortalClient,
  getPublishedDocBySlug,
  listPublishedDocs,
} from "@/features/marketing/documentation";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/docs",
  title: "Product Documentation Archive — The Connected Campus | Arclivo",
  description:
    "Structured product documentation covering School Administration, Academics, Minor-Unit Finance, Website Builder, Mobile Previews, and Tenant Security.",
  hasHindiTranslation: true,
});

export default function DocsHomeRoute() {
  const articles = listPublishedDocs();
  const initial = getPublishedDocBySlug(articles[0]!.slug)!;
  return (
    <DocsPortalClient
      articles={articles}
      activeDoc={initial.doc}
      previous={initial.previous}
      next={initial.next}
    />
  );
}
