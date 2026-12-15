"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";
import { useMarketingLocale } from "../localization";
import { EditorialReveal } from "../motion/MarketingMotion";

export function Section13ConversionCta() {
  const { locale, pick } = useMarketingLocale();
  return (
    <section
      id="book-demo"
      aria-labelledby="conversion-heading"
      className="bg-[#3156D8] marketing-blueprint-grid-dark text-white"
    >
      <div className="marketing-container py-20 lg:py-28">
        <EditorialReveal className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-7">
            <span className="font-mono text-xs font-medium tracking-[0.14em] text-[#E8EEFF] uppercase">
              13 / BRING YOUR INSTITUTION ONTO ONE ARCHITECTURE
            </span>
            <h2 id="conversion-heading" className="marketing-section-h2 text-white">
              {locale === "hi" ? (
                <>
                  क्या आप प्रवेश से स्नातक तक एक{" "}
                  <span className="text-[#FFCB70]">एकीकृत डिजिटल परिसर</span>{" "}
                  चलाने के लिए तैयार हैं?
                </>
              ) : (
                <>
                  Ready to run one{" "}
                  <span className="marketing-serif-emphasis text-[#FFCB70]">connected</span>{" "}
                  campus from admission to graduation?
                </>
              )}
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-[#E8EEFF]">
              {pick({
                en: "Explore how Arclivo School Cloud structures academics, balanced fee ledgers, school websites, and branded family access inside a single tenant-isolated platform.",
                hi: "देखें कि आर्कलिवो स्कूल क्लाउड किस प्रकार अकादमिक कार्य, संतुलित शुल्क बही, विद्यालय वेबसाइट और अभिभावक पहुंच को एक पृथक प्रणाली में जोड़ता है।",
              })}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href={marketingRoutes.bookDemo}
                className="inline-flex h-12 items-center gap-2 rounded-[3px] bg-[#FFFFFF] px-6 text-sm font-semibold text-[#161B22] shadow-sm transition-colors hover:bg-[#F5F3EE]"
              >
                <span>{pick({ en: "Schedule Institutional Walkthrough", hi: "संस्थागत वॉकथ्रू शेड्यूल करें" })}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/tools"
                className="inline-flex h-12 items-center rounded-[3px] border border-white/60 bg-transparent px-5 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
              >
                <span>{pick({ en: "Free School Tools", hi: "निःशुल्क स्कूल उपकरण" })}</span>
              </Link>
              <Link
                href={marketingRoutes.login}
                className="inline-flex h-12 items-center rounded-[3px] px-3 text-sm font-semibold text-white/90 hover:text-white underline-offset-4 hover:underline"
              >
                <span>{pick({ en: "Portal Sign In", hi: "पोर्टल लॉगिन" })}</span>
              </Link>
            </div>
          </div>

          <aside className="rounded-[4px] border border-white/20 bg-[#161B22] p-7 text-white shadow-lg lg:col-span-5 space-y-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 text-[#FFCB70]" aria-hidden="true" />
              <h3 className="marketing-font-display text-lg font-semibold">
                Institutional Provisioning &amp; Walkthroughs
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-[#AEB6C1]">
              School onboarding, custom domain mapping, and subscription entitlements are provisioned intentionally by platform administrators to preserve strict multi-tenant hygiene.
            </p>
            <div className="space-y-2 border-t border-[#2C3442] pt-4 text-xs text-[#AEB6C1]">
              <p>
                <strong className="text-white">Existing School Members:</strong> Use your school code or registered credentials at Portal Sign In.
              </p>
              <p>
                <strong className="text-white">Compliance &amp; Safeguarding:</strong> Review published legal notices anytime prior to adoption.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium">
              <Link href={marketingRoutes.privacyPolicy} className="text-[#FFCB70] underline underline-offset-4 hover:text-white">
                Privacy &amp; Child Safeguarding
              </Link>
              <Link href={marketingRoutes.terms} className="text-[#E8EEFF] underline underline-offset-4 hover:text-white">
                Platform Service Terms
              </Link>
            </div>
          </aside>
        </EditorialReveal>
      </div>
    </section>
  );
}
