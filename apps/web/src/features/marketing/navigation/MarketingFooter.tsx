import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ArclivoBrandMark } from "../brand/ArclivoBrandMark";
import { marketingRoutes } from "../config/marketing-config";

const footerColumns = [
  {
    heading: "Platform & Modules",
    links: [
      { label: "Platform Directory", href: "/product" },
      { label: "All 16 Feature Categories", href: "/features" },
      { label: "School ERP Command Center", href: "/products/school-erp" },
      { label: "Website Design Studio", href: "/products/website-builder" },
      { label: "School Mobile Apps", href: "/products/mobile-apps" },
      { label: "Fees & Accounting", href: "/products/finance" },
      { label: "Learning & Examinations", href: "/products/lms" },
    ],
  },
  {
    heading: "Studio & Interactive Tools",
    links: [
      { label: "Arclivo School Studio", href: marketingRoutes.studio },
      { label: "Live Role ERP Demo", href: marketingRoutes.demoSchool },
      { label: "10-Chapter Guided Tour", href: marketingRoutes.tour },
      { label: "Free School Tools", href: marketingRoutes.tools },
      { label: "Compare Campus Systems", href: marketingRoutes.compare },
      { label: "Pricing & Configurator", href: marketingRoutes.pricing },
      { label: "Website Template Gallery", href: marketingRoutes.templates },
    ],
  },
  {
    heading: "Knowledge & Updates",
    links: [
      { label: "Documentation Archive", href: marketingRoutes.docs },
      { label: "Role Getting Started", href: marketingRoutes.gettingStarted },
      { label: "Arclivo Video Academy", href: marketingRoutes.academy },
      { label: "Implementation Journey", href: marketingRoutes.implementation },
      { label: "Product Changelog", href: marketingRoutes.changelog },
      { label: "Public Roadmap", href: marketingRoutes.roadmap },
      { label: "Help Center & FAQ", href: marketingRoutes.helpCenter },
    ],
  },
  {
    heading: "Company & Trust",
    links: [
      { label: "About Arclivo", href: marketingRoutes.about },
      { label: "Vision Manifesto", href: marketingRoutes.vision },
      { label: "Platform Technology", href: marketingRoutes.technology },
      { label: "Brand & Media Center", href: marketingRoutes.brandCenter },
      { label: "Customer Stories", href: marketingRoutes.customers },
      { label: "Security & Trust Center", href: marketingRoutes.security },
      { label: "Data Protection", href: marketingRoutes.dataProtection },
      { label: "Platform Status", href: marketingRoutes.systemStatus },
      { label: "Contact Our Team", href: marketingRoutes.contact },
    ],
  },
] as const;

export function MarketingFooter() {
  return (
    <footer className="border-t border-[#2C3442] bg-[#161B22] text-white marketing-blueprint-grid-dark">
      <div className="marketing-container pt-16 pb-10">
        {/* Top grid: Brand positioning + 4 architectural link columns */}
        <div className="grid gap-12 border-b border-[#2C3442] pb-14 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-4">
            <ArclivoBrandMark variant="dark-bg" />
            <p className="max-w-xs text-sm leading-relaxed text-[#AEB6C1]">
              One centralized multi-tenant architecture uniting institutional operations, teaching, financial precision, school websites, and branded family access.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={marketingRoutes.sections.bookDemo}
                className="marketing-dark-focus inline-flex h-10 items-center gap-1.5 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2746B9]"
              >
                <span>Request Institutional Walkthrough</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href={marketingRoutes.demo}
                className="marketing-dark-focus inline-flex h-10 items-center rounded-[3px] border border-[#2C3442] bg-[#1E2530] px-4 text-xs font-medium text-[#E5E7EB] transition-colors hover:border-[#728EF5]"
              >
                Guided Demo
              </Link>
            </div>
            <p className="pt-1 font-mono text-[10px] tracking-[0.12em] text-[#BCE6CB] uppercase">
              The Connected Campus · K-12 Institutional Core
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-4">
            {footerColumns.map((col) => (
              <div key={col.heading} className="space-y-3.5">
                <h2 className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#FFCB70] uppercase">
                  {col.heading}
                </h2>
                <ul className="space-y-2.5">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="marketing-dark-focus inline-block text-sm text-[#AEB6C1] transition-colors hover:text-white"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Oversized Editorial Wordmark Row */}
        <div className="border-b border-[#2C3442] py-9 lg:py-11 overflow-hidden">
          <p
            aria-hidden="true"
            className="marketing-font-display text-[clamp(2.25rem,8.6vw,7rem)] leading-none font-semibold tracking-[-0.04em] text-white/95 select-none"
          >
            Arclivo School Cloud
          </p>
        </div>

        {/* Bottom Legal & Architecture Statement */}
        <div className="mt-7 flex flex-col gap-3 text-xs text-[#AEB6C1] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p>
              © {new Date().getFullYear()} Arclivo School Cloud. Centralized School ERP &amp; Connected Campus Platform.
            </p>
            <nav aria-label="Legal and access footer links" className="flex flex-wrap items-center gap-4">
              <Link href={marketingRoutes.login} className="marketing-dark-focus hover:text-white">
                Portal Login
              </Link>
              <Link href={marketingRoutes.privacyPolicy} className="marketing-dark-focus hover:text-white">
                Privacy Policy
              </Link>
              <Link href={marketingRoutes.terms} className="marketing-dark-focus hover:text-white">
                Terms of Service
              </Link>
              <Link href={marketingRoutes.refundPolicy} className="marketing-dark-focus hover:text-white">
                Refund Policy
              </Link>
            </nav>
          </div>
          <p className="font-mono text-[11px] text-[#AEB6C1]">
            One Platform · Tenant-Isolated PostgreSQL Architecture
          </p>
        </div>
      </div>
    </footer>
  );
}
