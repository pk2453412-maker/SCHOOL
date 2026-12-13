import Link from "next/link";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@arclivo/ui";

const platformCapabilities = [
  {
    title: "Multi-Tenant School ERP",
    description:
      "Manage students, guardians, admissions, HR, timetables, attendance, fees, accounting, payroll, examinations, LMS, library, transport, hostel, inventory, and procurement in one tenant-isolated workspace.",
  },
  {
    title: "Role-Specific Portals",
    description:
      "Dedicated workspaces for Students, Parents, Teachers, Employees, and School Administrators enforced server-side via RBAC and PostgreSQL Row-Level Security.",
  },
  {
    title: "Website Builder & Custom Domains",
    description:
      "Customizable school websites with draft saving, review approval, publication history, SEO controls, and verified custom domain routing.",
  },
  {
    title: "Arclivo School Cloud Mobile (Android & iOS)",
    description:
      "Unified React Native & Expo companion application built for offline-safe homework/attendance drafts, fee checkouts via approved gateways, document viewing, and school-scoped push notifications (release builds subject to store review and school rollout configuration).",
  },
] as const;

export default function MarketingHomePage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#101828] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <header className="border-b border-[#E4E7EC] bg-white/90 backdrop-blur dark:border-[#27272A] dark:bg-[#18181B]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-base font-semibold tracking-tight">Arclivo School Cloud</span>
            <Badge variant="secondary">Enterprise SaaS ERP</Badge>
          </div>
          <nav aria-label="Primary marketing navigation" className="flex flex-wrap items-center gap-4 text-sm">
            <Link href="/help" className="text-[#64748B] hover:text-[#101828] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]">
              Help Center
            </Link>
            <Link href="/status" className="text-[#64748B] hover:text-[#101828] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]">
              System Status
            </Link>
            <Link href="/privacy-policy" className="text-[#64748B] hover:text-[#101828] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]">
              Privacy Policy
            </Link>
            <Link
              href="/login"
              className="rounded-md bg-[#4F46E5] px-3.5 py-1.5 font-medium text-white hover:bg-[#4338CA] dark:bg-[#818CF8] dark:text-[#09090B]"
            >
              Portal Sign In
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-6xl space-y-10 px-6 py-14">
        <div className="max-w-3xl space-y-4">
          <Badge variant="info">Unified Multi-Tenant School Architecture</Badge>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Enterprise School ERP, Portals, Website Engine & Mobile Suite
          </h1>
          <p className="text-base leading-relaxed text-[#64748B] dark:text-[#A1A1AA]">
            Arclivo School Cloud runs schools, multi-branch operations, student & guardian portals,
            accounting, examinations, and public school websites from one centralized PostgreSQL
            architecture engineered for strict tenant data isolation.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/login"
              className="rounded-md bg-[#4F46E5] px-4 py-2 text-sm font-medium text-white hover:bg-[#4338CA] dark:bg-[#818CF8] dark:text-[#09090B]"
            >
              Sign in to School Portal
            </Link>
            <Link
              href="/admin"
              className="rounded-md border border-[#E4E7EC] bg-white px-4 py-2 text-sm font-medium hover:bg-[#F8FAFC] dark:border-[#27272A] dark:bg-[#18181B]"
            >
              Platform Administration
            </Link>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {platformCapabilities.map((item) => (
            <Card key={item.title} className="border-[#E4E7EC] bg-white dark:border-[#27272A] dark:bg-[#18181B]">
              <CardHeader>
                <CardTitle className="text-base">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-[#64748B] dark:text-[#A1A1AA]">
                  {item.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border-[#E4E7EC] bg-white dark:border-[#27272A] dark:bg-[#18181B]">
          <CardHeader>
            <CardTitle className="text-base">Onboarding & Commercial Licensing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[#64748B] dark:text-[#A1A1AA]">
            <p>
              School accounts, subscription tiers, storage quotas, and custom domain bindings are provisioned
              by authorized platform administrators. School administrators configure branches, roles, fee
              schedules, academic sessions, and public websites prior to portal activation.
            </p>
            <p>
              Review our{" "}
              <Link href="/privacy-policy" className="underline text-[#4F46E5] dark:text-[#818CF8]">
                Privacy & Child Safeguarding Policy
              </Link>{" "}
              and{" "}
              <Link href="/terms" className="underline text-[#4F46E5] dark:text-[#818CF8]">
                Platform Service Terms
              </Link>{" "}
              before school onboarding.
            </p>
          </CardContent>
        </Card>
      </section>

      <footer className="border-t border-[#E4E7EC] bg-white py-6 text-xs text-[#64748B] dark:border-[#27272A] dark:bg-[#18181B] dark:text-[#A1A1AA]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <span>Arclivo School Cloud · Tenant-Isolated School Operations Platform</span>
          <div className="flex gap-4">
            <Link href="/privacy-policy" className="hover:underline">Privacy Policy</Link>
            <Link href="/terms" className="hover:underline">Terms of Service</Link>
            <Link href="/help" className="hover:underline">Help Center</Link>
            <Link href="/status" className="hover:underline">Status</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
