"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  CheckSquare,
  Compass,
  Globe,
  IndianRupee,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";

const FREE_TOOLS_LIST = [
  {
    id: "readiness",
    href: "/tools/readiness",
    icon: CheckSquare,
    title: {
      en: "School Digital Readiness Assessment",
      hi: "विद्यालय डिजिटल तैयारी मूल्यांकन",
    },
    who: {
      en: "Principals, School Owners & Coordinators",
      hi: "प्रधानाचार्य एवं विद्यालय संचालक",
    },
    inputs: {
      en: "22 practical campus workflow questions across 10 categories",
      hi: "10 श्रेणियों में 22 व्यावहारिक प्रश्न",
    },
    output: {
      en: "Normalized 0–100 score, category breakdown, & printable benchmark report",
      hi: "0–100 स्कोर, श्रेणी विश्लेषण और प्रिंट-योग्य रिपोर्ट",
    },
    description: {
      en: "Benchmark how well your admissions, attendance, fee journals, LMS, and website connect today without sharing any contact details.",
      hi: "बिना किसी संपर्क विवरण के अपने विद्यालय की डिजिटल प्रणालियों का आत्म-मूल्यांकन करें।",
    },
  },
  {
    id: "fee-calculator",
    href: "/tools/fee-calculator",
    icon: IndianRupee,
    title: {
      en: "School Fee Collection Calculator",
      hi: "विद्यालय शुल्क संग्रह कैलकुलेटर",
    },
    who: {
      en: "School Trustees, Bursars & Finance Teams",
      hi: "प्रबंधन समिति एवं लेखाकार",
    },
    inputs: {
      en: "Student count, monthly fee, billing months, collection %, discount %",
      hi: "छात्र संख्या, मासिक शुल्क, माह, संग्रह व छूट प्रतिशत",
    },
    output: {
      en: "Exact paise-precision gross, discount, net, collected & receivable ledger figures",
      hi: "सटीक कुल शुल्क, छूट, शुद्ध देय और संभावित बकाया राशि",
    },
    description: {
      en: "Model annual fee receivables cleanly in your browser using integer minor-unit arithmetic—never saved on servers.",
      hi: "सटीक पूर्णांक पैसे गणना द्वारा वार्षिक शुल्क अनुमान देखें।",
    },
  },
  {
    id: "software-cost",
    href: "/tools/software-cost",
    icon: Calculator,
    title: {
      en: "School Software Cost Estimator",
      hi: "स्कूल सॉफ्टवेयर लागत अनुमानक",
    },
    who: {
      en: "School Evaluators & Multi-Branch Administrators",
      hi: "मूल्यांकन समितियाँ एवं प्रशासक",
    },
    inputs: {
      en: "Students, campus branches, required modules, cadence, optional onboarding services",
      hi: "छात्र संख्या, शाखाएँ, आवश्यक मॉड्यूल और बिलिंग अवधि",
    },
    output: {
      en: "Matched tier & authoritative tariff calculation strictly when approved plans exist",
      hi: "स्वीकृत योजना होने पर सटीक लागत अनुमान एवं मॉड्यूल अनुशंसा",
    },
    description: {
      en: "Evaluates your campus scale against published active platform plans with strict honesty when commercial pricing is unpublished.",
      hi: "प्रकाशित सक्रिय योजनाओं के आधार पर पारदर्शी लागत एवं स्तर आकलन।",
    },
  },
  {
    id: "erp-selector",
    href: "/tools/erp-selector",
    icon: Layers,
    title: {
      en: "School ERP Selection Guide",
      hi: "स्कूल ईआरपी चयन मार्गदर्शक",
    },
    who: {
      en: "Schools Moving Beyond Paper or Spreadsheets",
      hi: "डिजिटलीकरण की योजना बना रहे विद्यालय",
    },
    inputs: {
      en: "Institution size, branches, current workflow, attendance, finance, LMS & website goals",
      hi: "विद्यालय का आकार, वर्तमान प्रक्रिया व शैक्षणिक आवश्यकताएँ",
    },
    output: {
      en: "Essential vs Recommended vs Optional module blueprint with honest rationales",
      hi: "आवश्यक, अनुशंसित और वैकल्पिक मॉड्यूल का स्पष्ट खाका",
    },
    description: {
      en: "Deterministic recommendation logic recommending only what matches your stage—never inflating unrequested enterprise add-ons.",
      hi: "केवल आपकी वास्तविक आवश्यकता के अनुरूप मॉड्यूल अनुशंसा।",
    },
  },
  {
    id: "website-audit",
    href: "/tools/website-audit",
    icon: Globe,
    title: {
      en: "School Website Hygiene Audit",
      hi: "विद्यालय वेबसाइट स्वास्थ्य जाँच",
    },
    who: {
      en: "Schools Auditing Public Admission Sites",
      hi: "अपनी मौजूदा स्कूल वेबसाइट की जाँच करने वाले विद्यालय",
    },
    inputs: {
      en: "Public HTTPS/HTTP URL (SSRF-guarded) or pasted HTML excerpt",
      hi: "सार्वजनिक विद्यालय वेबसाइट URL या HTML कोड",
    },
    output: {
      en: "Passed, Warning, Failed & Unavailable checks covering TLS, mobile viewport, alt text & links",
      hi: "HTTPS, मोबाइल व्यूपोर्ट, शीर्षक, Alt टैग और लिंक जाँच रिपोर्ट",
    },
    description: {
      en: "Inspect public HTML metadata, viewport hygiene, and bounded same-origin links safely with SSRF protection.",
      hi: "सुरक्षित SSRF सुरक्षा के साथ अपनी सार्वजनिक वेबसाइट की तकनीकी स्वच्छता जाँचें।",
    },
  },
] as const;

export function ToolsDirectoryPage() {
  const { pick, t } = useMarketingLocale();

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb items={[{ label: "Home", href: "/" }, { label: "Free School Tools" }]} />

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                {t("toolsBadge")}
              </span>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">{t("toolsTitle")}</h1>
              <p className="max-w-3xl text-base leading-relaxed text-[#565D69]">
                {t("toolsSubtitle")}
              </p>
            </div>

            <aside className="rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 text-xs lg:col-span-4 space-y-2">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase text-[#0F3B24]">
                <ShieldCheck className="size-3.5 text-[#0F766E]" aria-hidden="true" />
                Zero Email Gates · No Hidden CRM Capture
              </p>
              <p className="text-[#565D69] leading-relaxed">
                Every calculator and readiness assessment runs transparently for your school evaluation with instant browser results and downloadable reports.
              </p>
            </aside>
          </div>
        </div>
      </section>

      <section className="marketing-container py-12 lg:py-16 space-y-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FREE_TOOLS_LIST.map((tool) => {
            const Icon = tool.icon;
            return (
              <article
                key={tool.id}
                className="flex flex-col justify-between rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 transition-colors hover:border-[#3156D8]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] text-[#3156D8]">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                      Free Utility
                    </span>
                  </div>

                  <div>
                    <h2 className="marketing-font-display text-xl font-semibold text-[#161B22]">
                      {pick(tool.title)}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#565D69]">
                      {pick(tool.description)}
                    </p>
                  </div>

                  <dl className="space-y-2 border-t border-[#DCDCD5] pt-3 text-xs">
                    <div>
                      <dt className="font-mono text-[10px] uppercase text-[#565D69]">Useful For</dt>
                      <dd className="font-medium text-[#161B22]">{pick(tool.who)}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase text-[#565D69]">Inputs</dt>
                      <dd className="text-[#565D69]">{pick(tool.inputs)}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase text-[#565D69]">Result</dt>
                      <dd className="text-[#565D69]">{pick(tool.output)}</dd>
                    </div>
                  </dl>
                </div>

                <Link
                  href={tool.href}
                  className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-[3px] bg-[#161B22] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3156D8]"
                >
                  <span>Open Utility</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}

          {/* School Studio Card */}
          <article className="flex flex-col justify-between rounded-[4px] border border-[#161B22] bg-[#161B22] p-6 text-white">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-[3px] border border-[#2C3442] bg-[#1E2530] text-[#FFCB70]">
                  <Compass className="size-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-[10px] font-semibold uppercase text-[#FFCB70]">
                  Interactive Studio
                </span>
              </div>
              <h2 className="marketing-font-display text-xl font-semibold">
                {t("studioBadge")}
              </h2>
              <p className="text-sm leading-relaxed text-[#AEB6C1]">
                Preview your school name, logo crest, palette, website template, and mobile app concepts side by side.
              </p>
            </div>
            <Link
              href="/studio"
              className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white hover:bg-[#2746B9]"
            >
              <span>Launch School Studio</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>
    </main>
  );
}
