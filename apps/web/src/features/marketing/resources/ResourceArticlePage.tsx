import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";
import { EditorialImage, type EditorialPhoto } from "../shared/EditorialImage";
import { resourceCategories } from "./resource-catalog";

export interface PublicResourceDetailView {
  slug: string;
  categorySlug: string;
  title: string;
  subtitle: string;
  summary: string;
  byline: string;
  publishedAt: string;
  readingMinutes: number;
  cover?: EditorialPhoto | undefined;
  relatedProducts: readonly { label: string; href: string }[];
  sections: readonly {
    id: string;
    heading: string;
    paragraphs: readonly string[];
  }[];
}

export function ResourceArticlePage({
  article,
  relatedArticles,
}: {
  article: PublicResourceDetailView;
  relatedArticles: readonly { slug: string; title: string; readingMinutes: number }[];
}) {
  const categoryLabel =
    resourceCategories.find((c) => c.slug === article.categorySlug)?.label ??
    article.categorySlug;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* ARTICLE HEADER */}
      <article>
        <header className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
          <div className="marketing-container pt-10 pb-12 lg:pt-14 lg:pb-16">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <MarketingBreadcrumb
                items={[
                  { label: "Home", href: "/" },
                  { label: "Resources", href: "/resources" },
                  { label: article.title },
                ]}
              />
              <Link
                href="/resources"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#565D69] hover:text-[#161B22]"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                All Articles
              </Link>
            </div>

            <div className="max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-[0.12em]">
                <span className="font-semibold text-[#3156D8]">{categoryLabel}</span>
                <span className="text-[#565D69]">·</span>
                <span className="inline-flex items-center gap-1 text-[#565D69]">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {article.readingMinutes} min read
                </span>
                <span className="text-[#565D69]">·</span>
                <span className="text-[#565D69]">Published {article.publishedAt}</span>
              </div>

              <h1 className="marketing-section-h2 text-[#161B22]">{article.title}</h1>
              {article.subtitle ? (
                <p className="text-xl leading-relaxed text-[#4F5663]">{article.subtitle}</p>
              ) : null}
              <p className="pt-2 text-xs font-medium uppercase tracking-wide text-[#565D69]">
                By {article.byline}
              </p>
            </div>
            {article.cover && (
              <EditorialImage
                photo={article.cover}
                sizes="(min-width: 960px) 896px, calc(100vw - 2.5rem)"
                className="mt-8 aspect-[3/2] max-w-4xl sm:aspect-video"
                imageClassName="object-[center_43%]"
              />
            )}
          </div>
        </header>

        {/* READING LAYOUT: STICKY TOC + BODY */}
        <div className="marketing-container py-12 lg:py-16">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            <aside className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
              <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                  In This Guide
                </p>
                <nav aria-label="Article table of contents" className="mt-4 space-y-2.5">
                  {article.sections.map((section, idx) => (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      className="block text-sm text-[#4F5663] transition-colors hover:text-[#161B22]"
                    >
                      <span className="mr-2 font-mono text-xs text-[#3156D8]">
                        0{idx + 1}.
                      </span>
                      {section.heading}
                    </a>
                  ))}
                </nav>
              </div>

              {article.relatedProducts.length > 0 ? (
                <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6">
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#565D69]">
                    Related Modules
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {article.relatedProducts.map((prod) => (
                      <li key={prod.href}>
                        <Link
                          href={prod.href}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#161B22] hover:text-[#3156D8]"
                        >
                          {prod.label}
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </aside>

            <div className="space-y-10 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-8 sm:p-12 lg:col-span-8 shadow-2xs">
              <p className="marketing-reading-measure border-l-2 border-[#3156D8] pl-5 text-base font-medium leading-relaxed text-[#161B22]">
                {article.summary}
              </p>

              {article.sections.map((section) => (
                <section key={section.id} id={section.id} className="space-y-4 scroll-mt-24">
                  <h2 className="marketing-h3 text-[#161B22]">{section.heading}</h2>
                  {section.paragraphs.map((paragraph, pIdx) => (
                    <p
                      key={pIdx}
                      className="marketing-reading-measure text-base leading-[1.8] text-[#3F4652]"
                    >
                      {paragraph}
                    </p>
                  ))}
                </section>
              ))}
            </div>
          </div>

          {relatedArticles.length > 0 ? (
            <section className="mt-16 border-t border-[#DCDCD5] pt-12">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#565D69]">
                Continue Reading
              </p>
              <div className="mt-6 grid gap-6 md:grid-cols-3">
                {relatedArticles.map((rel) => (
                  <Link
                    key={rel.slug}
                    href={`/resources/${rel.slug}`}
                    className="marketing-surface-card rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 transition-colors hover:border-[#161B22]"
                  >
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#3156D8]">
                      {rel.readingMinutes} min read
                    </p>
                    <h3 className="marketing-font-display mt-2 text-lg font-semibold text-[#161B22]">
                      {rel.title}
                    </h3>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </article>

      <ContextualConversionBand
        eyebrow="NEXT STEP"
        title="Ready to put this architecture into practice?"
        description="Speak with our team about admissions migration, accounting setup, school websites, or institutional portal rollouts."
        primaryLabel="Book a Demo"
        primaryHref="/book-demo?source=resource-article"
        secondaryLabel="Contact Team"
        secondaryHref="/contact"
      />
    </main>
  );
}
