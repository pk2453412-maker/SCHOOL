import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Wrench } from "lucide-react";
import { helpCategories } from "./help-catalog";
import { HelpArticleFeedback } from "./HelpArticleFeedback";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";

export interface PublicHelpDetailView {
  slug: string;
  categorySlug: string;
  title: string;
  summary: string;
  productName: string;
  productRoute: string;
  lastReviewed: string;
  previewNotice?: string;
  prerequisites: readonly string[];
  steps: readonly string[];
  troubleshooting: string;
}

export function HelpArticlePage({
  guide,
  siblingGuides,
  prevGuide,
  nextGuide,
}: {
  guide: PublicHelpDetailView;
  siblingGuides: readonly { slug: string; title: string }[];
  prevGuide: { slug: string; title: string } | null;
  nextGuide: { slug: string; title: string } | null;
}) {
  const categoryTitle =
    helpCategories.find((c) => c.slug === guide.categorySlug)?.title ?? guide.categorySlug;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <header className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-12 lg:pt-14 lg:pb-14">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Help Center", href: "/help" },
                { label: categoryTitle },
              ]}
            />
            <Link
              href="/help"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#565D69] hover:text-[#161B22]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All Help Guides
            </Link>
          </div>

          <div className="max-w-4xl space-y-3">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-[0.12em]">
              <span className="font-semibold text-[#3156D8]">{categoryTitle}</span>
              <span className="text-[#565D69]">·</span>
              <span className="text-[#565D69]">Last reviewed {guide.lastReviewed}</span>
            </div>
            <h1 className="marketing-section-h2 text-[#161B22]">{guide.title}</h1>
            <p className="text-lg leading-relaxed text-[#4F5663]">{guide.summary}</p>
          </div>
        </div>
      </header>

      <section className="marketing-container py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* LEFT: SAME-CATEGORY NAVIGATION */}
          <aside className="space-y-6 lg:col-span-3">
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#565D69]">
                In {categoryTitle}
              </p>
              <ul className="mt-3 space-y-2 text-xs">
                {siblingGuides.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/help/${item.slug}`}
                      aria-current={item.slug === guide.slug ? "page" : undefined}
                      className={
                        item.slug === guide.slug
                          ? "block font-semibold text-[#3156D8]"
                          : "block text-[#4F5663] hover:text-[#161B22]"
                      }
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* CENTER: CLEAN STEP-BY-STEP READER */}
          <article className="space-y-8 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-8 shadow-2xs sm:p-10 lg:col-span-6">
            {guide.previewNotice ? (
              <div className="flex items-start gap-3 rounded-[3px] border border-[#E3B252] bg-[#FFCB70]/25 p-4 text-sm text-[#3D2800]">
                <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Preview &amp; Operational Readiness Notice</p>
                  <p className="mt-1 text-xs leading-relaxed">{guide.previewNotice}</p>
                </div>
              </div>
            ) : null}

            <section id="prerequisites" className="scroll-mt-24">
              <h2 className="marketing-h3 text-[#161B22]">Prerequisites</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-[#3F4652]">
                {guide.prerequisites.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section id="steps" className="scroll-mt-24 border-t border-[#DCDCD5] pt-8">
              <h2 className="marketing-h3 text-[#161B22]">Step-by-Step Procedure</h2>
              <ol className="mt-5 space-y-4">
                {guide.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-4 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE]/60 p-4 text-sm leading-relaxed text-[#161B22]"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-[2px] bg-[#161B22] font-mono text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section id="troubleshooting" className="scroll-mt-24 border-t border-[#DCDCD5] pt-8 space-y-6">
              <div>
                <div className="flex items-center gap-2">
                  <Wrench className="size-4 text-[#B45309]" aria-hidden="true" />
                  <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                    Troubleshooting Note
                  </h2>
                </div>
                <p className="marketing-reading-measure mt-2.5 text-sm leading-relaxed text-[#4F5663]">
                  {guide.troubleshooting}
                </p>
              </div>
              <HelpArticleFeedback slug={guide.slug} />
            </section>

            {/* PREV / NEXT NAVIGATION */}
            <nav
              aria-label="Guide pagination"
              className="grid gap-4 border-t border-[#DCDCD5] pt-6 sm:grid-cols-2"
            >
              {prevGuide ? (
                <Link
                  href={`/help/${prevGuide.slug}`}
                  className="rounded-[3px] border border-[#DCDCD5] p-4 transition-colors hover:border-[#161B22]"
                >
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#565D69]">
                    Previous Guide
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-[#161B22]">
                    &larr; {prevGuide.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}
              {nextGuide ? (
                <Link
                  href={`/help/${nextGuide.slug}`}
                  className="rounded-[3px] border border-[#DCDCD5] p-4 text-right transition-colors hover:border-[#161B22]"
                >
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#565D69]">
                    Next Guide
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-[#161B22]">
                    {nextGuide.title} &rarr;
                  </span>
                </Link>
              ) : (
                <div />
              )}
            </nav>
          </article>

          {/* RIGHT: RELATED MODULE & TOC */}
          <aside className="space-y-6 lg:sticky lg:top-24 lg:col-span-3">
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                On This Page
              </p>
              <nav aria-label="On this page" className="mt-3 space-y-2 text-xs">
                <a href="#prerequisites" className="block text-[#4F5663] hover:text-[#161B22]">
                  1. Prerequisites
                </a>
                <a href="#steps" className="block text-[#4F5663] hover:text-[#161B22]">
                  2. Step-by-Step Procedure
                </a>
                <a href="#troubleshooting" className="block text-[#4F5663] hover:text-[#161B22]">
                  3. Troubleshooting Note
                </a>
              </nav>
            </div>

            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#565D69]">
                Related Capability
              </p>
              <h2 className="marketing-font-display mt-2 text-base font-semibold text-[#161B22]">
                {guide.productName}
              </h2>
              <Link
                href={guide.productRoute}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3156D8] hover:underline"
              >
                View Product Architecture
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <ContextualConversionBand
        eyebrow="CAMPUS SUPPORT"
        title="Still stuck on an authenticated school portal workflow?"
        description="Sign in to open a tenant-scoped help request or coordinate onboarding support with our specialists."
        primaryLabel="Sign In to Portal"
        primaryHref="/login"
        secondaryLabel="Contact Us"
        secondaryHref="/contact"
      />
    </main>
  );
}
