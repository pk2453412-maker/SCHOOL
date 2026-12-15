import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { marketingRoutes } from "../config/marketing-config";
import { infrastructurePrinciples } from "../content/roles-automation-data";
import { InfrastructureBlueprint } from "../illustrations/InfrastructureBlueprint";
import { EditorialReveal } from "../motion/MarketingMotion";

export function Section10InfrastructureSecurity() {
  return (
    <section
      id="infrastructure"
      aria-labelledby="infrastructure-heading"
      className="border-b border-[#DCDCD5] bg-[#F5F3EE] marketing-blueprint-grid"
    >
      <div className="marketing-container py-20 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          {/* Left Architectural Plate */}
          <EditorialReveal className="lg:col-span-6">
            <InfrastructureBlueprint />
          </EditorialReveal>

          {/* Right Factual Engineering Specifications */}
          <EditorialReveal delay={0.08} className="space-y-8 lg:col-span-6">
            <div className="space-y-3">
              <span className="marketing-eyebrow">
                10 / PLATFORM INFRASTRUCTURE &amp; TRUST
              </span>
              <h2 id="infrastructure-heading" className="marketing-section-h2 text-[#161B22]">
                Engineered so school boundaries hold under pressure.
              </h2>
              <p className="marketing-lead">
                Schools trust Arclivo with minors’ academic records, verified guardian details, payroll books, and private documents. Multi-tenancy is enforced cleanly in application policies and database transactions—never left solely to browser routing.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {infrastructurePrinciples.map((item) => (
                <article
                  key={item.code}
                  className="marketing-surface-card rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-2"
                >
                  <span className="font-mono text-[11px] font-semibold text-[#3156D8]">
                    {item.code}
                  </span>
                  <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#565D69]">{item.summary}</p>
                  <p className="pt-2 border-t border-[#DCDCD5] text-[11px] font-medium text-[#161B22]">
                    {item.architecturalBasis}
                  </p>
                </article>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-6 border-t border-[#DCDCD5] pt-5 text-xs font-semibold">
              <Link
                href={marketingRoutes.privacyPolicy}
                className="inline-flex items-center gap-1 text-[#161B22] transition-colors hover:text-[#3156D8]"
              >
                <span>Read Privacy &amp; Child Safeguarding Notice</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href={marketingRoutes.terms}
                className="inline-flex items-center gap-1 text-[#565D69] transition-colors hover:text-[#161B22]"
              >
                <span>Review Platform Service Terms</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
