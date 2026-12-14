import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";
import {
  curatedWebsiteTemplates,
  totalPublishedWebsiteTemplatesCount,
} from "../content/website-studio-data";

export function Section06WebsiteStudio() {
  return (
    <section
      id="website-studio"
      aria-labelledby="website-studio-heading"
      className="border-b border-[#DCDCD5] bg-[#F5F3EE]"
    >
      <div className="marketing-container py-20 lg:py-28">
        {/* Top Split Header */}
        <div className="grid gap-8 border-b border-[#DCDCD5] pb-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7 space-y-3">
            <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#3156D8] uppercase">
              06 / WEBSITE DESIGN STUDIO
            </span>
            <h2 id="website-studio-heading" className="marketing-section-h2 text-[#161B22]">
              A school website worthy of the education inside.
            </h2>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <p className="text-base leading-relaxed text-[#565D69]">
              Every school launches on its own verified custom domain using any of {totalPublishedWebsiteTemplatesCount} purpose-built educational layouts, draft autosave, approval review, SEO sitemaps, and version rollback.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#161B22]">
              <span className="border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5">
                {totalPublishedWebsiteTemplatesCount} Curated Templates Included
              </span>
              <span className="border border-[#DCDCD5] bg-[#FFFFFF] px-3 py-1.5">
                Tenant-Isolated Custom Domains
              </span>
            </div>
          </div>
        </div>

        {/* Architectural Website Frame Grid */}
        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {curatedWebsiteTemplates.map((tpl, index) => (
            <article
              key={tpl.templateKey}
              className="flex flex-col justify-between border border-[#DCDCD5] bg-[#FFFFFF]"
            >
              {/* Simulated School Browser Frame */}
              <div className="border-b border-[#DCDCD5] bg-[#F9F8F4] p-4">
                <div className="mb-3 flex items-center justify-between text-[10px] font-mono text-[#565D69]">
                  <span>TEMPLATE {String(index + 1).padStart(2, "0")}</span>
                  <span>{tpl.templateKey}</span>
                </div>

                {/* Live Proportion Template Mini-Mockup */}
                <div
                  className="overflow-hidden border border-[#DCDCD5]"
                  style={{ backgroundColor: tpl.surfaceHex }}
                >
                  {/* Site top chrome */}
                  <div
                    className="flex items-center justify-between px-3 py-2 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: tpl.primaryHex }}
                  >
                    <span className="truncate">{tpl.sampleSchoolName}</span>
                    <span
                      className="px-1.5 py-0.5 text-[9px] text-[#161B22]"
                      style={{ backgroundColor: tpl.accentHex }}
                    >
                      Portal
                    </span>
                  </div>

                  {/* Hero Band Composition */}
                  <div className="p-4 space-y-2">
                    <p
                      className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em]"
                      style={{ color: tpl.accentHex }}
                    >
                      {tpl.sampleEyebrow}
                    </p>
                    <p
                      className="marketing-font-display text-sm font-semibold leading-snug"
                      style={{ color: tpl.primaryHex }}
                    >
                      {tpl.sampleHeadline}
                    </p>
                    <div className="pt-2 flex items-center gap-2">
                      <span
                        className="inline-block h-1.5 w-10"
                        style={{ backgroundColor: tpl.primaryHex }}
                      />
                      <span
                        className="inline-block h-1.5 w-6"
                        style={{ backgroundColor: tpl.accentHex }}
                      />
                    </div>
                  </div>

                  {/* Footer sliver */}
                  <div
                    className="h-2.5 w-full"
                    style={{ backgroundColor: tpl.darkFooterHex }}
                  />
                </div>
              </div>

              {/* Template Narrative */}
              <div className="flex-1 space-y-2 p-5">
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
            </article>
          ))}
        </div>

        {/* Bottom Studio Note */}
        <div className="mt-10 flex flex-col gap-4 border border-[#DCDCD5] bg-[#FFFFFF] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="marketing-font-display text-base font-semibold text-[#161B22]">
              School websites update seamlessly alongside ERP &amp; app downloads.
            </p>
            <p className="text-sm text-[#565D69]">
              Changes remain in isolated draft previews until an authorized school reviewer publishes the release snapshot.
            </p>
          </div>
          <Link
            href={marketingRoutes.sections.bookDemo}
            className="inline-flex h-11 shrink-0 items-center gap-2 bg-[#161B22] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#3156D8]"
          >
            <span>Tour Website Studio</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
