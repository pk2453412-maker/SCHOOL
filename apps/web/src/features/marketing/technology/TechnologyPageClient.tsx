"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { AvailabilityPill } from "@/features/marketing/shared/AvailabilityPill";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import type { MarketingFeatureStatus } from "@/features/marketing/config/marketing-config";

interface ArchitectureNode {
  id: string;
  layer: "Surface" | "Application" | "Data";
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  status: MarketingFeatureStatus;
  role: string;
  securityNote: string;
  linkHref: string;
}

const ARCHITECTURE_NODES: readonly ArchitectureNode[] = [
  {
    id: "public-web",
    layer: "Surface",
    name: "Public Website & Studio",
    x: 24,
    y: 26,
    width: 176,
    height: 58,
    status: "AVAILABLE",
    role: "Serves Next.js App Router marketing pages, School Studio, documentation, calculators, and approved public status feeds without exposing private tenant records.",
    securityNote: "Strictly isolated from ERP sessions; zero direct tenant database mutations.",
    linkHref: "/studio",
  },
  {
    id: "school-websites",
    layer: "Surface",
    name: "Individual School Websites",
    x: 224,
    y: 26,
    width: 176,
    height: 58,
    status: "AVAILABLE",
    role: "Renders approved release snapshots onto verified school domains using curated templates managed inside the Website Builder.",
    securityNote: "Unpublished website drafts stay hidden under database RLS policies until principal approval.",
    linkHref: "/templates",
  },
  {
    id: "admin-erp",
    layer: "Surface",
    name: "School Admin Workspace",
    x: 424,
    y: 26,
    width: 176,
    height: 58,
    status: "AVAILABLE",
    role: "Manages institutional admissions, classes, timetables, minor-unit tuition ledgers, double-entry accounts, and staff records.",
    securityNote: "Bound by school context, academic session lock, and branch-level RBAC grants.",
    linkHref: "/products/school-erp",
  },
  {
    id: "portals",
    layer: "Surface",
    name: "Student, Parent & Staff Portals",
    x: 24,
    y: 112,
    width: 276,
    height: 58,
    status: "AVAILABLE",
    role: "Dedicated portals for teachers, employees, learners, and guardians verifying child attendance, homework, receipts, and published exam scores.",
    securityNote: "Parents only inspect explicitly verified linked students; students cannot inspect unpublished evaluations or payroll.",
    linkHref: "/demo/school",
  },
  {
    id: "mobile-companion",
    layer: "Surface",
    name: "Android APK & iPhone PWA",
    x: 324,
    y: 112,
    width: 276,
    height: 58,
    status: "PREVIEW",
    role: "School-specific branding configurations for direct domain Android APK delivery concepts and Safari Add-to-Home-Screen iPhone PWA installation.",
    securityNote: "Mobile white-label building awaits Android signing build-host commissioning; disclosed publicly as Architecture Preview.",
    linkHref: "/studio/mobile-app",
  },
  {
    id: "api-rbac",
    layer: "Application",
    name: "Authorized API & RBAC Layer",
    x: 24,
    y: 212,
    width: 276,
    height: 64,
    status: "AVAILABLE",
    role: "Validates authenticated memberships, permission scopes, Zod payload boundaries, idempotency keys, and SSRF allowlists on every server route.",
    securityNote: "Zero client-trusted tenant headers or UI-only hiding; permissions verified in transaction scope.",
    linkHref: "/security",
  },
  {
    id: "core-workers",
    layer: "Application",
    name: "Shared Next.js Core & BullMQ Workers",
    x: 324,
    y: 212,
    width: 276,
    height: 64,
    status: "AVAILABLE",
    role: "Shared TypeScript monorepo packages coordinating academics, finance, LMS, notifications, automation queues, and publication workflows.",
    securityNote: "Background queues consume Redis tasks with consent & condition validation before external dispatch.",
    linkHref: "/products/automation",
  },
  {
    id: "postgres-rls",
    layer: "Data",
    name: "PostgreSQL RLS & Controlled File Storage",
    x: 24,
    y: 316,
    width: 576,
    height: 66,
    status: "AVAILABLE",
    role: "Structured institutional relational store paired with transaction-scoped Row-Level Security and local VPS private document streaming.",
    securityNote: "Non-owner runtime connections prevent cross-school queries while separating public media from private receipts and student PDFs.",
    linkHref: "/data-protection",
  },
] as const;

const ENGINEERING_PRINCIPLES = [
  {
    code: "01",
    title: "Shared Modular Codebase",
    state: "Implemented Monorepo",
    detail:
      "Domain packages (academics, attendance, finance, examinations, LMS, website-builder, storage) share validated TypeScript schemas cleanly.",
  },
  {
    code: "02",
    title: "Tenant Isolation by Policy",
    state: "PostgreSQL RLS Policies (48 Migrations)",
    detail:
      "Institutional tables bind queries via transaction-local settings executed by restricted non-superuser PostgreSQL runtime roles.",
  },
  {
    code: "03",
    title: "Exact Integer Money Arithmetic",
    state: "Implemented Across Finance & Tools",
    detail:
      "Tuition fees, concessions, double-entry journals, and calculators operate strictly in integer minor units (paise) to avoid floating-point rounding bugs.",
  },
  {
    code: "04",
    title: "Truthful Readiness Separation",
    state: "Documented Deployment Gates",
    detail:
      "Code implementation is explicitly separated from live VPS provisioning (PostgreSQL/Redis instances, Android signing keystores, encrypted backup restoration drills).",
  },
] as const;

export function TechnologyPageClient() {
  const { pick } = useMarketingLocale();
  const [selectedNodeId, setSelectedNodeId] = useState<string>(ARCHITECTURE_NODES[5]!.id);

  const activeNode =
    ARCHITECTURE_NODES.find((n) => n.id === selectedNodeId) ?? ARCHITECTURE_NODES[0]!;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "About", href: "/about" },
              { label: "Platform Technology" },
            ]}
          />

          <div className="mt-6 max-w-4xl space-y-4">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              THE ENGINEERING BEHIND THE CONNECTED CAMPUS
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "One shared architecture designed for institutional independence.",
                hi: "संस्थागत स्वतंत्रता और डेटा सुरक्षा के लिए निर्मित एकीकृत वास्तुकला।",
              })}
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Inspect how Arclivo School Cloud structures public websites, school portals, background queues, and PostgreSQL tenant separation—with zero exposure of private secrets or internal network addresses.",
                hi: "जानें कि आर्कलिवो किस प्रकार वेबसाइट, पोर्टल, कतार श्रमिक और PostgreSQL सुरक्षा अलगाव को जोड़ता है।",
              })}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Platform Topology Explorer */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-12 lg:py-16 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="marketing-eyebrow text-[#3156D8]">
                01 · Interactive System Schematic
              </span>
              <h2 className="marketing-h3 text-[#161B22]">
                Select any architectural component to inspect boundaries
              </h2>
            </div>
            <p className="font-mono text-[11px] text-[#565D69]">
              Public Conceptual Blueprint · Zero Sensitive Hostnames or Keys
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* SVG Interactive Schematic */}
            <div className="rounded-[4px] border border-[#161B22] bg-[#161B22] p-4 sm:p-6 lg:col-span-7">
              <svg
                viewBox="0 0 624 410"
                className="w-full h-auto"
                role="img"
                aria-label="Interactive Arclivo Connected Campus technology architecture schematic"
              >
                {/* Structural Layer Dividers */}
                <line x1="16" y1="190" x2="608" y2="190" stroke="#2C3442" strokeDasharray="4 4" />
                <line x1="16" y1="296" x2="608" y2="296" stroke="#2C3442" strokeDasharray="4 4" />

                {/* Connecting Lines */}
                <path
                  d="M112 84 V212 M312 84 V112 M512 84 V112 M162 170 V212 M462 170 V212 M162 276 V316 M462 276 V316"
                  stroke="#3B475C"
                  strokeWidth="1.5"
                  fill="none"
                />

                {ARCHITECTURE_NODES.map((node) => {
                  const isActive = node.id === activeNode.id;
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${node.name}`}
                      aria-pressed={isActive}
                      onClick={() => setSelectedNodeId(node.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedNodeId(node.id);
                        }
                      }}
                      className="cursor-pointer outline-none"
                    >
                      <rect
                        x={node.x}
                        y={node.y}
                        width={node.width}
                        height={node.height}
                        rx="4"
                        fill={isActive ? "#3156D8" : "#1E2530"}
                        stroke={isActive ? "#FFCB70" : "#3B475C"}
                        strokeWidth={isActive ? "2" : "1"}
                      />
                      <text
                        x={node.x + 12}
                        y={node.y + 22}
                        fill={isActive ? "#FFCB70" : "#9CA3AF"}
                        fontSize="9"
                        fontFamily="monospace"
                        fontWeight="600"
                      >
                        {node.layer.toUpperCase()}
                      </text>
                      <text
                        x={node.x + 12}
                        y={node.y + 42}
                        fill="#FFFFFF"
                        fontSize="11.5"
                        fontWeight="600"
                        fontFamily="sans-serif"
                      >
                        {node.name}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Accessible Quick Button List for Screen Readers & Touch */}
              <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Architecture component buttons">
                {ARCHITECTURE_NODES.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={cn(
                      "cursor-pointer rounded-[2px] border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      activeNode.id === node.id
                        ? "border-[#FFCB70] bg-[#3156D8] text-white"
                        : "border-[#2C3442] bg-[#1E2530] text-[#AEB6C1] hover:text-white",
                    )}
                  >
                    {node.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Component Explanation */}
            <aside className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 lg:col-span-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3.5">
                <span className="font-mono text-xs font-semibold uppercase text-[#3156D8]">
                  {activeNode.layer} Layer
                </span>
                <AvailabilityPill status={activeNode.status} />
              </div>

              <h3 className="marketing-h3 text-[#161B22]">{activeNode.name}</h3>
              <p className="text-sm leading-relaxed text-[#565D69]">{activeNode.role}</p>

              <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 space-y-1.5 text-xs">
                <p className="flex items-center gap-1.5 font-mono font-semibold text-[#0F3B24] uppercase">
                  <ShieldCheck className="size-4 text-[#0F766E]" aria-hidden="true" />
                  Control &amp; Separation Boundary
                </p>
                <p className="text-[#161B22] leading-relaxed">{activeNode.securityNote}</p>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={activeNode.linkHref}
                  className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#161B22] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3156D8]"
                >
                  Open Related Area <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/security"
                  className="inline-flex items-center rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-4 py-2 text-xs font-semibold text-[#161B22]"
                >
                  Inspect Trust Center
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Engineering Principles & Readiness Distinction */}
      <section className="bg-[#FFFFFF]">
        <div className="marketing-container py-12 lg:py-16 space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow text-[#3156D8]">
              02 · Verified Engineering Standards
            </span>
            <h2 className="marketing-h3 text-[#161B22]">
              Distinguishing implemented architecture from commissioned deployment operations.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {ENGINEERING_PRINCIPLES.map((item) => (
              <article
                key={item.code}
                className="rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#3156D8]">
                    ENG-{item.code}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F3B24]">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    {item.state}
                  </span>
                </div>
                <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#565D69] leading-relaxed">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
