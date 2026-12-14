import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";

export function Section13ConversionCta() {
  return (
    <section
      id="book-demo"
      aria-labelledby="conversion-heading"
      className="bg-[#3156D8] text-white"
    >
      <div className="marketing-container py-20 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-7">
            <span className="font-mono text-xs font-medium tracking-[0.14em] text-[#E8EEFF] uppercase">
              13 / BRING YOUR INSTITUTION ONTO ONE ARCHITECTURE
            </span>
            <h2 id="conversion-heading" className="marketing-section-h2 text-white">
              Ready to run one connected campus from admission to graduation?
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-[#E8EEFF]">
              Explore how Arclivo School Cloud structures academics, balanced fee ledgers, school websites, and branded family access inside a single tenant-isolated platform.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href={marketingRoutes.bookDemo}
                className="inline-flex h-12 items-center gap-2 bg-[#FFFFFF] px-6 text-sm font-semibold text-[#161B22] transition-colors hover:bg-[#F5F3EE]"
              >
                <span>Schedule Institutional Walkthrough</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href={marketingRoutes.login}
                className="inline-flex h-12 items-center border border-white/60 bg-transparent px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
              >
                <span>Portal Sign In</span>
              </Link>
            </div>
          </div>

          <aside className="border border-white/25 bg-[#161B22] p-7 text-white lg:col-span-5 space-y-5">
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
              <Link href={marketingRoutes.privacyPolicy} className="text-[#FFCB70] underline underline-offset-4">
                Privacy &amp; Child Safeguarding
              </Link>
              <Link href={marketingRoutes.terms} className="text-[#E8EEFF] underline underline-offset-4">
                Platform Service Terms
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
