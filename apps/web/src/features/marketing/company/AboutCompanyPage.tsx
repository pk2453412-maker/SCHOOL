import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StoryHero, Portrait } from "../public-pages/Editorial";
import { verifiedCompanyRegistry } from "./company-registry";
import s from "../public-pages/editorial.module.css";

const principles = [
  [
    "A single entry",
    "When an applicant joins a class, the details the office checked at admission carry over to the class register.",
  ],
  [
    "A clear handover",
    "The accounts team can trace a payment to a receipt. A family can find the same receipt when they need it.",
  ],
  [
    "A private record",
    "A teacher sees the class they teach. A parent sees their own child’s work. Each school keeps control of its own records.",
  ],
];
const more = [
  ["Our vision", "/company/vision"],
  ["Technology", "/technology"],
  ["Trust Center", "/security"],
  ["Brand & Media Center", "/brand"],
  ["Help guides", "/help"],
  ["Book a demo", "/book-demo?source=about"],
];
export function AboutCompanyPage() {
  return (
    <main id="main-content" className={s.page}>
      <StoryHero name="about" />
      <section className={s.mission}>
        <div className={"marketing-container " + s.spread}>
          <div>
            <p className={s.label}>Why Arclivo</p>
            <h2>
              One student. <em>One record.</em>
            </h2>
          </div>
          <p>
            When a child changes class, the school office updates a register. The new teacher needs
            a name on the roll. The family needs the right timetable. ArclivoLabs builds Arclivo
            School Cloud so all three can work from the same information.
          </p>
        </div>
      </section>
      <section className={s.values}>
        <div className={"marketing-container " + s.spread}>
          <Portrait photo="connected-classroom" priority={false} />
          <div>
            {principles.map(([title, description], i) => (
              <article key={title}>
                <span>0{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      {/* VERIFIED COMPANY INFORMATION REGISTRY */}
      <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
        <div className={"marketing-container " + s.companyLinks}>
          <div className="space-y-6 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-4">
              <div>
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
                  What We Build &amp; Who We Serve
                </span>
                <h2 className="mt-1 text-2xl font-bold text-[#081B38]">
                  Explore Arclivo School Cloud.
                </h2>
              </div>
              <Link
                href="/careers"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081B38] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1746D1]"
              >
                <span>Careers at ArclivoLabs</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3">
                <p className="text-xs font-bold tracking-wider text-[#1746D1] uppercase">
                  What We Build
                </p>
                <div className="grid gap-2 text-xs sm:grid-cols-2">
                  {[
                    { label: "Complete School ERP", href: "/products/school-erp" },
                    { label: "Academic & Exam Tools", href: "/products/examinations" },
                    { label: "Fees & Ledger Accounting", href: "/products/fees-finance" },
                    { label: "School Website Builder", href: "/products/school-website" },
                    { label: "Mobile Companion Apps", href: "/products/mobile-app" },
                    { label: "Transport, Hostel & Library", href: "/features" },
                  ].map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-3.5 py-2.5 font-semibold text-[#081B38] hover:border-[#1746D1] hover:text-[#1746D1]"
                    >
                      <span>{item.label}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-bold tracking-wider text-[#081B38] uppercase">
                  Who We Serve
                </p>
                <div className="grid gap-2 text-xs sm:grid-cols-2">
                  {[
                    { label: "School Owners & Trusts", href: "/solutions/school-owners" },
                    { label: "Principals & Heads", href: "/solutions/principals" },
                    { label: "School Administrators", href: "/solutions/administrators" },
                    { label: "Teachers & Faculty", href: "/solutions/teachers" },
                    { label: "Parents & Students", href: "/solutions/parents" },
                    { label: "Multi-Branch Schools", href: "/solutions/multi-branch-schools" },
                  ].map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-3.5 py-2.5 font-semibold text-[#081B38] hover:border-[#1746D1] hover:text-[#1746D1]"
                    >
                      <span>{item.label}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* VERIFIED COMPANY INFORMATION REGISTRY */}
          <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#1746D1] uppercase">
                Company information
              </span>
              <span className="font-mono text-[11px] text-[#475467]">
                Unconfirmed details omitted intentionally
              </span>
            </div>
            <dl className="divide-y divide-[#E4E7EC] text-xs">
              {verifiedCompanyRegistry.verifiedFields.map((field) => (
                <div key={field.key} className="grid gap-1 py-3 sm:grid-cols-12 sm:items-center">
                  <dt className="font-semibold text-[#081B38] sm:col-span-4">{field.label.en}</dt>
                  <dd className="text-[#475467] sm:col-span-6">{field.value}</dd>
                  <dd className="sm:col-span-2 sm:text-right">
                    <span
                      className={
                        field.status === "VERIFIED_PUBLIC"
                          ? "rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F3B24]"
                          : "rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]"
                      }
                    >
                      {field.status === "VERIFIED_PUBLIC" ? "Verified" : "Pending"}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <nav aria-label="More about Arclivo">
            {more.map(([title, href]) => (
              <Link key={href} className={s.link} href={href!}>
                {title}
                <ArrowRight size={16} aria-hidden />
              </Link>
            ))}
          </nav>
        </div>
      </section>
    </main>
  );
}
