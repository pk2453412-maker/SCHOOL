"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCheck2 } from "lucide-react";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import type { ApprovedCustomerStory } from "./customer-stories-registry";

export function CustomerStoriesPageClient({
  stories,
}: {
  stories: readonly ApprovedCustomerStory[];
}) {
  const { pick } = useMarketingLocale();

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Customer Stories" }]}
          />

          <div className="mt-6 max-w-3xl space-y-4">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              REAL SCHOOLS · VERIFIED AUTHORIZATION ONLY
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "Real schools. Real experiences.",
                hi: "वास्तविक विद्यालय और प्रमाणित अनुभव।",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Arclivo publishes school case studies only when participating institutions grant explicit written approval, media sign-off, and independently verified outcome summaries—never fabricated testimonials or synthetic savings percentages.",
                hi: "आर्कलिवो केवल उन्हीं विद्यालयों की कहानियाँ प्रकाशित करता है जिन्होंने लिखित स्वीकृति दी हो—कभी भी काल्पनिक उद्धरण या नकली आँकड़े नहीं।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-12 lg:py-16">
        {stories.length === 0 ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-8 lg:col-span-7 space-y-5">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase text-[#B45309]">
                <FileCheck2 className="size-4" aria-hidden="true" />
                Zero Approved External Stories Currently Published
              </div>
              <h2 className="marketing-h3 text-[#161B22]">
                Authentic case studies await commercial deployment approvals.
              </h2>
              <p className="text-sm leading-relaxed text-[#565D69]">
                Rather than inventing placeholder partner logos, anonymous testimonials, or fictional ROI percentages, this archive remains cleanly empty until verified institutional partners approve publication.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/demo/school"
                  className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white hover:bg-[#2746B9]"
                >
                  Explore Fictional Demo Academy <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/studio"
                  className="inline-flex h-10 items-center rounded-[3px] border border-[#161B22] bg-white px-4 text-xs font-semibold text-[#161B22]"
                >
                  Open School Studio
                </Link>
              </div>
            </div>

            <aside className="rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-6 lg:col-span-5 space-y-3 text-xs">
              <p className="font-mono font-semibold uppercase text-[#3156D8]">
                Mandatory Story Approval Gates
              </p>
              {[
                "Signed institutional publication consent on file",
                "Zero minor or confidential student PII in photography/text",
                "Verified media copyright permission",
                "Measurable operational claims reviewed against real system telemetry",
              ].map((gate) => (
                <p key={gate} className="flex items-start gap-2 text-[#161B22]">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                  <span>{gate}</span>
                </p>
              ))}
            </aside>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {stories.map((st) => (
              <article key={st.slug} className="rounded-[4px] border border-[#DCDCD5] bg-white p-6">
                <h2 className="marketing-h3 text-[#161B22]">{st.schoolName}</h2>
                <p className="mt-2 text-sm text-[#565D69]">{st.summary}</p>
                <Link
                  href={`/customers/${st.slug}`}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#3156D8]"
                >
                  Read Approved Story →
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
