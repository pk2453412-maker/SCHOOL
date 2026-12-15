import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import type { LegalDocumentDefinition } from "./legal-documents-data";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";
import { LegalLanguageNotice } from "../localization";

const POLICY_NAV_LINKS = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Data Protection", href: "/data-protection" },
  { label: "Refund Policy", href: "/refund-policy" },
] as const;

export function LegalDocumentView({
  document,
}: {
  document: LegalDocumentDefinition;
}) {
  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <header className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-12 lg:pt-14 lg:pb-16">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Trust & Policies", href: "/security" },
              { label: document.title },
            ]}
          />

          <div className="max-w-4xl space-y-4">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-[0.12em]">
              <span className="border border-[#E3B252] bg-[#FFCB70]/35 px-2.5 py-1 font-semibold text-[#3D2800]">
                {document.approvalStatus.replaceAll("_", " ")}
              </span>
              <span className="text-[#565D69]">Version {document.versionLabel}</span>
              <span className="text-[#565D69]">·</span>
              <span className="text-[#565D69]">Updated {document.lastUpdated}</span>
            </div>

            <h1 className="marketing-section-h2 text-[#161B22]">{document.title}</h1>
            <p className="text-lg leading-relaxed text-[#4F5663]">{document.summary}</p>
            <LegalLanguageNotice />
          </div>
        </div>
      </header>

      <section className="marketing-container py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* LEFT NAVIGATION & TOC */}
          <aside className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                Sections
              </p>
              <nav aria-label="Document sections" className="mt-4 space-y-2.5">
                {document.sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="block text-sm text-[#4F5663] hover:text-[#161B22]"
                  >
                    {section.heading}
                  </a>
                ))}
              </nav>
            </div>

            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#565D69]">
                Legal &amp; Trust Policies
              </p>
              <ul className="mt-3 divide-y divide-[#DCDCD5] text-sm">
                {POLICY_NAV_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={item.href === document.route ? "page" : undefined}
                      className={
                        item.href === document.route
                          ? "flex items-center justify-between py-2.5 font-semibold text-[#3156D8]"
                          : "flex items-center justify-between py-2.5 text-[#4F5663] hover:text-[#161B22]"
                      }
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* RIGHT PRINT-READY DOCUMENT */}
          <article className="space-y-8 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-8 shadow-2xs sm:p-12 lg:col-span-8">
            <div
              role="note"
              className="flex items-start gap-3 rounded-[3px] border border-[#E3B252] bg-[#FFCB70]/25 p-5 text-sm text-[#3D2800]"
            >
              <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Pending Authorized Legal / Commercial Sign-Off</p>
                <p className="mt-1 text-xs leading-relaxed">{document.reviewNotice}</p>
              </div>
            </div>

            {document.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="space-y-3 border-b border-[#DCDCD5] pb-8 last:border-b-0 last:pb-0 scroll-mt-24"
              >
                <h2 className="marketing-h3 text-[#161B22]">{section.heading}</h2>
                {section.body.map((paragraph, pIdx) => (
                  <p key={pIdx} className="marketing-reading-measure text-base leading-[1.78] text-[#3F4652]">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}

            <div className="border-t border-[#DCDCD5] pt-6 text-xs text-[#565D69]">
              <p>
                Questions regarding institutional compliance, data processing boundaries, or review scheduling may be sent via{" "}
                <Link href="/contact" className="font-semibold text-[#3156D8] underline">
                  /contact
                </Link>{" "}
                or reviewed alongside our{" "}
                <Link href="/security" className="font-semibold text-[#3156D8] underline">
                  Trust Center
                </Link>
                .
              </p>
            </div>
          </article>
        </div>
      </section>

      <ContextualConversionBand
        eyebrow="INSTITUTIONAL GOVERNANCE"
        title="Reviewing technical data separation with school leadership?"
        description="Inspect Arclivo's Row-Level Security architecture or coordinate a structured review through our team."
        primaryLabel="Visit Trust Center"
        primaryHref="/security"
        secondaryLabel="Contact Team"
        secondaryHref="/contact"
      />
    </main>
  );
}
