"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@arclivo/ui";
import { EditorialReveal, PlateSwitchPanel } from "../motion/MarketingMotion";
import { AvailabilityPill } from "../shared/AvailabilityPill";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { SchoolErpCommandPage } from "../products/erp/SchoolErpCommandPage";
import { FinanceClarityPage } from "../products/finance/FinanceClarityPage";
import { LmsDigitalClassroomPage } from "../products/lms/LmsDigitalClassroomPage";
import { AttendanceTimelinePage } from "../products/attendance/AttendanceTimelinePage";
import { WebsiteStudioPage } from "../products/website-builder/WebsiteStudioPage";
import { MobileAppsSuitePage } from "../products/mobile-apps/MobileAppsSuitePage";
import { AnalyticsIntelligencePage } from "../products/analytics/AnalyticsIntelligencePage";

type DemoMode = "guided" | "product" | "role";
type DemoAreaId =
  | "erp"
  | "attendance"
  | "finance"
  | "lms"
  | "website"
  | "mobile"
  | "analytics";

const guidedStops: readonly {
  id: DemoAreaId;
  code: string;
  label: string;
  problem: string;
  workflow: string;
  disclosure: string;
}[] = [
  {
    id: "erp",
    code: "01",
    label: "School Administration & Admissions",
    problem: "Disconnected enquiry sheets and duplicate student records across terms.",
    workflow: "Convert approved applications cleanly into active enrollments with branch & session locks.",
    disclosure: "Interactive Fictional Concept",
  },
  {
    id: "attendance",
    code: "02",
    label: "Attendance Registers",
    problem: "Blank homeroom sheets getting tallied silently as absences.",
    workflow: "Keep Unmarked separated from Absent, Late, and Approved Leave across every period.",
    disclosure: "Interactive Fictional Concept",
  },
  {
    id: "finance",
    code: "03",
    label: "Fees & Double-Entry Accounting",
    problem: "Tuition receipt books drifting away from accounts journals.",
    workflow: "Calculate exact integer minor-unit billing synced directly to official receipts.",
    disclosure: "Interactive Fictional Concept",
  },
  {
    id: "lms",
    code: "04",
    label: "Teacher & Learning Workspace",
    problem: "Study sheets scattered across public chat threads without deadline audits.",
    workflow: "Deliver lesson units, rubric homework revisions, and server-timed assessments cleanly.",
    disclosure: "Interactive Fictional Concept",
  },
  {
    id: "website",
    code: "05",
    label: "Website Builder",
    problem: "Stale static school websites needing developer tickets for routine updates.",
    workflow: "Edit draft layouts visually, submit for principal review, and publish on your custom domain.",
    disclosure: "Interactive Fictional Concept",
  },
  {
    id: "mobile",
    code: "06",
    label: "School-Branded Mobile Identity",
    problem: "Parents searching third-party brand stores instead of recognizing their own school.",
    workflow: "Configure Android APK & Safari Web App identities per school (Preview architecture).",
    disclosure: "Architecture Preview · Not Native Release Build",
  },
  {
    id: "analytics",
    code: "07",
    label: "Analytics & Institutional Reports",
    problem: "Combining mismatched chart scales or exporting unsafe CSV spreadsheets.",
    workflow: "Inspect consistent domain datasets backed by role scoping and formula escaping.",
    disclosure: "Interactive Fictional Concept",
  },
];

const demoRoles = [
  { role: "School Owner", stop: "erp" as DemoAreaId, summary: "Oversee branch compliance, billing boundaries, and approvals." },
  { role: "Principal", stop: "analytics" as DemoAreaId, summary: "Monitor daily campus completion, examination locks, and draft websites." },
  { role: "Administrator", stop: "attendance" as DemoAreaId, summary: "Coordinate admissions conversions, timetables, and daily registers." },
  { role: "Teacher", stop: "lms" as DemoAreaId, summary: "Publish lessons, grade assignment rubrics, and mark period attendance." },
  { role: "Parent", stop: "mobile" as DemoAreaId, summary: "Inspect verified child attendance, fee receipts, and circulars." },
  { role: "Student", stop: "lms" as DemoAreaId, summary: "Follow active timetables, submit coursework, and sit timed quizzes." },
] as const;

export function GuidedProductDemoPage() {
  const [mode, setMode] = useState<DemoMode>("guided");
  const [selectedStop, setSelectedStop] = useState<DemoAreaId>("erp");
  const [selectedRole, setSelectedRole] = useState<string>("Principal");

  const activeStop = guidedStops.find((s) => s.id === selectedStop) ?? guidedStops[0]!;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* Architectural Tour Banner */}
      <section className="border-b border-[#161B22] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-10 lg:pt-14">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Platform", href: "/product" },
              { label: "Interactive Campus Demo" },
            ]}
          />

          <EditorialReveal className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#3156D8] uppercase">
                  Step Inside the Digital Campus
                </span>
                <AvailabilityPill status="AVAILABLE" detail="Isolated interactive marketing sandbox — zero live ERP mutations." />
              </div>
              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Explore workflows before{" "}
                <span className="marketing-serif-emphasis text-[#3156D8]">
                  booking a walkthrough.
                </span>
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <p className="text-sm leading-relaxed text-[#565D69]">
                All views run on deterministic fictional datasets isolated strictly inside your browser session—never connected to live school tenants or Super Admin credentials.
              </p>

              {/* Mode Switcher */}
              <div className="inline-flex rounded-[3px] border border-[#161B22] bg-[#F5F3EE] p-1" role="tablist" aria-label="Demo exploration mode">
                {(
                  [
                    { id: "guided", label: "Guided Tour" },
                    { id: "product", label: "By Product" },
                    { id: "role", label: "By Role" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={mode === m.id}
                    onClick={() => setMode(m.id)}
                    className={cn(
                      "rounded-[2px] px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors",
                      mode === m.id ? "bg-[#161B22] text-white" : "text-[#161B22]",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </EditorialReveal>

          {/* Controls per Selected Mode */}
          <div className="mt-8 border-t border-[#DCDCD5] pt-6">
            {mode === "role" ? (
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {demoRoles.map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    aria-pressed={selectedRole === r.role}
                    onClick={() => {
                      setSelectedRole(r.role);
                      setSelectedStop(r.stop);
                    }}
                    className={cn(
                      "rounded-[3px] border p-3 text-left text-xs cursor-pointer transition-colors",
                      selectedRole === r.role
                        ? "border-[#3156D8] bg-[#3156D8] text-white"
                        : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                    )}
                  >
                    <span className="block font-semibold">{r.role}</span>
                    <span className="mt-1 block text-[11px] opacity-85">{r.summary}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Demo module stops">
                {guidedStops.map((stop) => (
                  <button
                    key={stop.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedStop === stop.id}
                    onClick={() => setSelectedStop(stop.id)}
                    className={cn(
                      "rounded-[3px] border px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors",
                      selectedStop === stop.id
                        ? "border-[#161B22] bg-[#161B22] text-white"
                        : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                    )}
                  >
                    <span className="font-mono opacity-75 mr-1.5">{stop.code}</span>
                    {stop.label}
                  </button>
                ))}
              </div>
            )}

            {/* Context Explanation Strip */}
            <div className="mt-6 flex flex-col gap-4 rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#3156D8] uppercase">
                    {activeStop.disclosure}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#161B22]">
                  Challenge: {activeStop.problem}
                </p>
                <p className="text-xs text-[#565D69]">Workflow: {activeStop.workflow}</p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/demo/school"
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#161B22] transition-colors hover:bg-[#161B22] hover:text-white"
                >
                  <span>Launch Arclivo Demo Academy</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href={`/book-demo?source=demo&module=${activeStop.id}`}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2746B9]"
                >
                  <span>Request Personalized Demo</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lazy Module Mount Rendering Only Active Selected Demonstration */}
      <div className="border-b border-[#DCDCD5]">
        <PlateSwitchPanel switchKey={selectedStop}>
          {selectedStop === "erp" && <SchoolErpCommandPage embedded />}
          {selectedStop === "attendance" && <AttendanceTimelinePage embedded />}
          {selectedStop === "finance" && <FinanceClarityPage embedded />}
          {selectedStop === "lms" && <LmsDigitalClassroomPage embedded />}
          {selectedStop === "website" && <WebsiteStudioPage embedded />}
          {selectedStop === "mobile" && <MobileAppsSuitePage embedded />}
          {selectedStop === "analytics" && <AnalyticsIntelligencePage embedded />}
        </PlateSwitchPanel>
      </div>
    </main>
  );
}
