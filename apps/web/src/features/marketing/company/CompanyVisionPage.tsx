"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useMarketingLocale } from "@/features/marketing/localization";
import { EditorialReveal } from "@/features/marketing/motion/MarketingMotion";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";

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
    title: { en: "Connected Infrastructure Over Patchwork Tools", hi: "बिखरे उपकरणों के स्थान पर एकीकृत आधार" },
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
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#161B22] text-white marketing-blueprint-grid-dark">
        <div className="marketing-container pt-10 pb-18 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            dark
            items={[
              { label: "Home", href: "/" },
              { label: "About", href: "/about" },
              { label: "Vision & Manifesto" },
            ]}
          />

          <EditorialReveal className="mt-5 max-w-4xl space-y-6">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#FFCB70]">
              THE FUTURE OF CONNECTED EDUCATION
            </span>
            <h1 className="marketing-hero-h1 text-white">
              {pick({
                en: "Quiet, reliable digital architecture built to serve learning.",
                hi: "शिक्षा की सेवा के लिए शांत, विश्वसनीय और एकीकृत डिजिटल वास्तुकला।",
              })}
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#AEB6C1]">
              {pick({
                en: "This manifesto outlines why ArclivoLabs builds Arclivo School Cloud as one cohesive multi-tenant system—and cleanly distinguishes our active engineering achievements from forward roadmap aspirations.",
                hi: "यह विज़न दस्तावेज़ बताता है कि हम आर्कलिवो स्कूल क्लाउड क्यों बनाते हैं और वर्तमान क्षमताओं तथा भविष्य के लक्ष्यों में स्पष्ट अंतर रखते हैं।",
              })}
            </p>
          </EditorialReveal>
        </div>
      </section>

      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container py-16 lg:py-22 space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow text-[#3156D8]">
              01 · Manifesto Principles
            </span>
            <h2 className="marketing-section-h2 text-[#161B22]">
              Six commitments guiding every release.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {VISION_PILLARS.map((pillar) => (
              <article
                key={pillar.code}
                className="flex flex-col justify-between rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-7 space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#3156D8]">
                      PRINCIPLE {pillar.code}
                    </span>
                    <span className="rounded-[2px] border border-[#DCDCD5] bg-white px-2 py-0.5 font-mono text-[10px] text-[#565D69]">
                      {pillar.distinction}
                    </span>
                  </div>
                  <h3 className="marketing-h3 text-[#161B22]">{pick(pillar.title)}</h3>
                  <p className="text-sm leading-relaxed text-[#565D69]">{pick(pillar.body)}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-[4px] border border-[#161B22] bg-[#F5F3EE] p-7 grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8 space-y-2">
              <p className="font-mono text-xs font-semibold uppercase text-[#3156D8]">
                Transparent Progress Over Marketing Hype
              </p>
              <h3 className="marketing-font-display text-xl font-semibold text-[#161B22]">
                Track every milestone honestly across our Changelog and Public Roadmap.
              </h3>
              <p className="text-sm text-[#565D69]">
                We publish verified engineering milestones separately from experimental ideas—never labeling planned capabilities as deployed production tools.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                href="/changelog"
                className="inline-flex h-10 items-center gap-1.5 rounded-[3px] bg-[#161B22] px-4 text-xs font-semibold text-white hover:bg-[#3156D8]"
              >
                Read Changelog <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/roadmap"
                className="inline-flex h-10 items-center rounded-[3px] border border-[#161B22] bg-white px-4 text-xs font-semibold text-[#161B22]"
              >
                Inspect Roadmap
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
