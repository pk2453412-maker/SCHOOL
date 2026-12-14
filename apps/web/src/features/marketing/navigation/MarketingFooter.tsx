import Link from "next/link";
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
    heading: "Commercial & Studio",
    links: [
      { label: "Pricing & Configurator", href: marketingRoutes.pricing },
      { label: "Website Template Gallery", href: marketingRoutes.templates },
      { label: "Guided Interactive Demo", href: marketingRoutes.demo },
      { label: "Book a Consultation", href: marketingRoutes.bookDemo },
      { label: "For Single Schools", href: "/solutions/schools" },
      { label: "For School Groups", href: "/solutions/school-groups" },
    ],
  },
  {
    heading: "Resources & Company",
    links: [
      { label: "Resources & Journal", href: marketingRoutes.resources },
      { label: "Help Center", href: marketingRoutes.helpCenter },
      { label: "Frequently Asked Questions", href: marketingRoutes.faq },
      { label: "About Arclivo", href: marketingRoutes.about },
      { label: "Contact Our Team", href: marketingRoutes.contact },
    ],
  },
  {
    heading: "Trust & Policies",
    links: [
      { label: "Portal Login", href: marketingRoutes.login },
      { label: "Security & Trust Center", href: marketingRoutes.security },
      { label: "Privacy & Safeguarding", href: marketingRoutes.privacyPolicy },
      { label: "Terms of Service", href: marketingRoutes.terms },
      { label: "Data Protection", href: marketingRoutes.dataProtection },
      { label: "Refund Policy", href: marketingRoutes.refundPolicy },
      { label: "System Status", href: marketingRoutes.systemStatus },
    ],
  },
] as const;

export function MarketingFooter() {
  return (
    <footer className="border-t border-[#2C3442] bg-[#161B22] text-white">
      <div className="marketing-container pt-16 pb-10">
        {/* Top grid: Brand positioning + 4 architectural link columns */}
        <div className="grid gap-12 border-b border-[#2C3442] pb-14 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <ArclivoBrandMark variant="dark-bg" />
            <p className="max-w-xs text-sm leading-relaxed text-[#AEB6C1]">
              One centralized multi-tenant architecture uniting institutional operations, teaching, financial precision, school websites, and branded family access.
            </p>
            <div className="pt-2">
              <Link
                href={marketingRoutes.sections.bookDemo}
                className="inline-flex h-10 items-center bg-[#3156D8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2746B9]"
              >
                Request Institutional Walkthrough
              </Link>
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-4">
            {footerColumns.map((col) => (
              <div key={col.heading} className="space-y-3">
                <h2 className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#FFCB70] uppercase">
                  {col.heading}
                </h2>
                <ul className="space-y-2.5">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="text-sm text-[#AEB6C1] transition-colors hover:text-white"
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
        <div className="py-10 border-b border-[#2C3442] overflow-hidden">
          <p
            aria-hidden="true"
            className="marketing-font-display text-[clamp(2.5rem,9vw,7.25rem)] leading-none font-semibold tracking-[-0.04em] text-white/95 select-none"
          >
            Arclivo School Cloud
          </p>
        </div>

        {/* Bottom Legal & Architecture Statement */}
        <div className="mt-8 flex flex-col gap-4 text-xs text-[#AEB6C1] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Arclivo School Cloud. Centralized School ERP &amp; Connected Campus Platform.
          </p>
          <p className="font-mono text-[11px] text-[#AEB6C1]">
            One Platform · Tenant-Isolated PostgreSQL Architecture
          </p>
        </div>
      </div>
    </footer>
  );
}
