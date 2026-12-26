"use client";
import { StoryHero } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { AcademicCalendarIllustration } from "@/features/marketing/illustrations/AcademicCalendarIllustration";
import { useMarketingLocale } from "@/features/marketing/localization";

const VISION_PILLARS = [
  {
    code: "01",
    title: { en: "Accessible Institutional Technology", hi: "सुलभ एवं व्यावहारिक विद्यालय तकनीक" },
    body: {
      en: "Every school—whether a single primary academy or a multi-campus education trust—should operate with clean attendance, exam records, and accounts without hiring dedicated IT engineering departments.",
      hi: "प्रत्येक विद्यालय को बिना भारी तकनीकी टीम रखे स्वच्छ उपस्थिति, परीक्षा व शुल्क प्रणाली मिलनी चाहिए।",
    },
    distinction: "Direction & Active Core Engineering",
  },
  {
    code: "02",
    title: {
      en: "Connected Infrastructure Over Patchwork Tools",
      hi: "बिखरे उपकरणों के स्थान पर एकीकृत आधार",
    },
    body: {
      en: "Admissions, homeroom attendance, learning classrooms, tuition ledgers, school websites, and companion apps belong on one coherent data model rather than synced awkwardly over overnight CSV spreadsheets.",
      hi: "प्रवेश, उपस्थिति, डिजिटल कक्षाएँ, शुल्क बही व वेबसाइट एक ही सुरक्षित प्रणाली पर संचालित होने चाहिए।",
    },
    distinction: "Implemented Architecture · Expanding Operations",
  },
  {
    code: "03",
    title: { en: "School-Owned Public Voice & Identity", hi: "विद्यालय की अपनी डिजिटल पहचान" },
    body: {
      en: "Technology must elevate the institution’s own name, crest, domain, and parent trust—never replacing a school’s reputation with generic third-party vendor branding.",
      hi: "तकनीक को हमेशा विद्यालय के अपने नाम, प्रतीक चिह्न और डोमेन को प्राथमिकता देनी चाहिए।",
    },
    distinction: "Website Studio Live · Mobile Apps in Preview",
  },
  {
    code: "04",
    title: { en: "Calm Software Built for Human Judgement", hi: "स्पष्ट निर्णय और शांतिपूर्ण कार्यप्रवाह" },
    body: {
      en: "Teachers need fast period registers and clean lesson units; bursars need deterministic integer calculations; principals need audited approval gates rather than noisy notifications.",
      hi: "शिक्षकों के लिए सरल कक्षा कार्यप्रवाह और लेखाकारों के लिए सटीक पूर्णांक गणना।",
    },
    distinction: "Continuous Product Refinement",
  },
] as const;

export function CompanyVisionPage() {
  const { pick } = useMarketingLocale();

  return (
    <main id="main-content" className={s.page}>
      <StoryHero name="vision" />{" "}
      <section id="explore" className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
        <div className="marketing-container space-y-10 py-16 lg:py-22">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow text-[#1746D1]">01 · Manifesto Principles</span>
            <h2 className="marketing-section-h2 text-[#081B38]">
              Six commitments guiding every release.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {VISION_PILLARS.map((pillar) => (
              <article
                key={pillar.code}
                className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-7"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#1746D1]">
                      PRINCIPLE {pillar.code}
                    </span>
                    <span className="rounded-md border border-[#E4E7EC] bg-white px-2.5 py-0.5 font-mono text-[10px] text-[#475467]">
                      {pillar.distinction}
                    </span>
                  </div>
                  <h3 className="marketing-h3 text-[#081B38]">{pick(pillar.title)}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{pick(pillar.body)}</p>
                </div>
              </article>
            ))}
          </div>

          <AcademicCalendarIllustration />

          <div className="grid gap-6 rounded-2xl border border-[#081B38] bg-[#F8FAFC] p-7 lg:grid-cols-12 lg:items-center">
            <div className="space-y-2 lg:col-span-8">
              <p className="font-mono text-xs font-semibold text-[#1746D1] uppercase">
                Product updates
              </p>
              <h3 className="marketing-font-display text-xl font-semibold text-[#081B38]">
                See what’s new and what’s coming next.
              </h3>
              <p className="text-sm text-[#475467]">
                We publish verified engineering milestones separately from experimental ideas—never
                labeling planned capabilities as deployed production tools.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                href="/changelog"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#081B38] px-4 text-xs font-semibold text-white hover:bg-[#1746D1]"
              >
                Read Changelog <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/roadmap"
                className="inline-flex h-10 items-center rounded-xl border border-[#081B38] bg-white px-4 text-xs font-semibold text-[#081B38]"
              >
                View roadmap
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
