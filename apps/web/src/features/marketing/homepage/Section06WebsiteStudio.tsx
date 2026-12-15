import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";
import { templatePhotos } from "../content/template-photos";
import {
  curatedWebsiteTemplates,
  totalPublishedWebsiteTemplatesCount,
} from "../content/website-studio-data";
import { EditorialReveal } from "../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";

export function Section06WebsiteStudio() {
  return (
    <section
      id="website-studio"
      aria-labelledby="website-studio-heading"
      className="border-b border-[#DCDCD5] bg-[#F5F3EE]"
    >
      <div className="marketing-container py-20 lg:py-28">
        {/* Top Split Header */}
        <EditorialReveal className="grid gap-8 border-b border-[#DCDCD5] pb-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7 space-y-3">
            <span className="marketing-eyebrow">
              06 / WEBSITE DESIGN STUDIO
            </span>
            <h2 id="website-studio-heading" className="marketing-section-h2 text-[#161B22]">
              A school website worthy of the education inside.
            </h2>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <p className="marketing-lead">
              Every school launches on its own verified custom domain using any of {totalPublishedWebsiteTemplatesCount} purpose-built educational layouts, draft autosave, approval review, SEO sitemaps, and version rollback.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#161B22]">
              <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5">
                {totalPublishedWebsiteTemplatesCount} Curated Templates Included
              </span>
              <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5">
                Tenant-Isolated Custom Domains
              </span>
            </div>
          </div>
        </EditorialReveal>

        {/* Architectural Website Frame Exhibition Grid */}
        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {curatedWebsiteTemplates.map((tpl, index) => {
            const heroPhoto = templatePhotos[tpl.templateKey];
            return (
              <EditorialReveal
                key={tpl.templateKey}
                delay={Math.min(index * 0.04, 0.2)}
                className="flex"
              >
                <article className="marketing-surface-card group flex w-full flex-col justify-between overflow-hidden rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF]">
                  {/* Simulated School Browser Frame */}
                  <div className="border-b border-[#DCDCD5] bg-[#F9F8F4] p-4">
                    <div className="mb-3 flex items-center justify-between text-[10px] font-mono text-[#565D69]">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1" aria-hidden="true">
                          <span className="size-1.5 rounded-full bg-[#DCDCD5]" />
                          <span className="size-1.5 rounded-full bg-[#DCDCD5]" />
                        </span>
                        <span>TEMPLATE {String(index + 1).padStart(2, "0")}</span>
                      </div>
                      <span>{tpl.templateKey}</span>
                    </div>

                    {/* Live Proportion Template Mini-Mockup with Real Campus Photo */}
                    <div
                      className="overflow-hidden rounded-[3px] border border-[#DCDCD5] shadow-xs"
                      style={{ backgroundColor: tpl.surfaceHex }}
                    >
                      {/* Site top chrome */}
                      <div
                        className="flex items-center justify-between px-3 py-2 text-[10px] font-semibold text-white"
                        style={{ backgroundColor: tpl.primaryHex }}
                      >
                        <span className="truncate">{tpl.sampleSchoolName}</span>
                        <span
                          className="rounded-[2px] px-1.5 py-0.5 text-[9px] text-[#161B22]"
                          style={{ backgroundColor: tpl.accentHex }}
                        >
                          Portal
                        </span>
                      </div>

                      {/* Real Architectural Campus Visual inside Mockup */}
                      {heroPhoto ? (
                        <div className="relative h-28 w-full overflow-hidden border-b border-[#DCDCD5]/70">
                          <EditorialImage
                            photo={heroPhoto}
                            sizes={editorialImageSizes.third}
                            className="size-full rounded-none border-0"
                            imageClassName="group-hover:scale-[1.03]"
                          />
                        </div>
                      ) : null}

                      {/* Hero Band Composition */}
                      <div className="space-y-1.5 p-3.5">
                        <p
                          className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em]"
                          style={{ color: tpl.accentHex }}
                        >
                          {tpl.sampleEyebrow}
                        </p>
                        <p
                          className="marketing-font-display text-sm font-semibold leading-snug line-clamp-2"
                          style={{ color: tpl.primaryHex }}
                        >
                          {tpl.sampleHeadline}
                        </p>
                      </div>

                      {/* Footer sliver */}
                      <div
                        className="h-2 w-full"
                        style={{ backgroundColor: tpl.darkFooterHex }}
                      />
                    </div>
                  </div>

                  {/* Template Narrative */}
                  <div className="flex flex-1 flex-col justify-between space-y-4 p-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium text-[#3156D8]">
                          {tpl.categoryLabel}
                        </span>
                        <span className="text-[11px] text-[#565D69]">{tpl.institutionFit}</span>
                      </div>
                      <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                        {tpl.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#565D69]">{tpl.summary}</p>
                    </div>

                    <div className="border-t border-[#DCDCD5] pt-3">
                      <Link
                        href={`${marketingRoutes.templates}/${tpl.templateKey}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#161B22] transition-colors hover:text-[#3156D8]"
                      >
                        <span>Inspect Layout in Gallery</span>
                        <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              </EditorialReveal>
            );
          })}
        </div>

        {/* Bottom Studio Note */}
        <EditorialReveal delay={0.12} className="mt-10 flex flex-col gap-4 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="marketing-font-display text-base font-semibold text-[#161B22]">
              School websites update seamlessly alongside ERP &amp; app downloads.
            </p>
            <p className="text-sm text-[#565D69]">
              Changes remain in isolated draft previews until an authorized school reviewer publishes the release snapshot.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href={marketingRoutes.templates}
              className="inline-flex h-11 items-center gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-4 text-xs font-semibold text-[#161B22] transition-colors hover:border-[#3156D8] hover:bg-[#FFFFFF]"
            >
              <span>Browse All {totalPublishedWebsiteTemplatesCount} Templates</span>
            </Link>
            <Link
              href={marketingRoutes.sections.bookDemo}
              className="inline-flex h-11 items-center gap-2 rounded-[3px] bg-[#161B22] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#3156D8]"
            >
              <span>Tour Website Studio</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </EditorialReveal>
      </div>
    </section>
  );
}
