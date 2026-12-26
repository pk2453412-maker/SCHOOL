"use client";
import { StartPanel } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@arclivo/ui";
import { PlateSwitchPanel } from "../motion/MarketingMotion";

import { SchoolErpCommandPage } from "../products/erp/SchoolErpCommandPage";
import { FinanceClarityPage } from "../products/finance/FinanceClarityPage";
import { LmsDigitalClassroomPage } from "../products/lms/LmsDigitalClassroomPage";
import { AttendanceTimelinePage } from "../products/attendance/AttendanceTimelinePage";
import { WebsiteStudioPage } from "../products/website-builder/WebsiteStudioPage";
import { MobileAppsSuitePage } from "../products/mobile-apps/MobileAppsSuitePage";
import { AnalyticsIntelligencePage } from "../products/analytics/AnalyticsIntelligencePage";

type DemoMode = "guided" | "product" | "role";
type DemoAreaId = "erp" | "attendance" | "finance" | "lms" | "website" | "mobile" | "analytics";

const bookingInterests: Partial<Record<DemoAreaId, string>> = {
  erp: "school-erp",
  website: "website-builder",
  mobile: "mobile-apps",
  analytics: "other",
};

const guidedStops: readonly {
  id: DemoAreaId;
  code: string;
  label: string;
  fullName: string;
  problem: string;
  workflow: string;
  disclosure: string;
}[] = [
  {
    id: "erp",
    code: "01",
    fullName: "School Administration & Admissions",
    label: "Admissions",
    problem: "How does an applicant join a class?",
    workflow: "Check an application, offer a place and carry the details into the class register.",
    disclosure: "Sample school",
  },
  {
    id: "attendance",
    code: "02",
    fullName: "Attendance Registers",
    label: "Attendance",
    problem: "Who was in class today?",
    workflow: "Review the register and see which students still need an attendance mark.",
    disclosure: "Sample school",
  },
  {
    id: "finance",
    code: "03",
    fullName: "Fees & Double-Entry Accounting",
    label: "Fees",
    problem: "Where did a payment go?",
    workflow: "Follow a fee from the amount due to a receipt and an entry in the accounts.",
    disclosure: "Sample school",
  },
  {
    id: "lms",
    code: "04",
    fullName: "Teacher & Learning Workspace",
    label: "Learning",
    problem: "What’s due this week?",
    workflow: "Open a lesson, check homework and review a student’s submission.",
    disclosure: "Sample school",
  },
  {
    id: "website",
    code: "05",
    fullName: "Website Builder",
    label: "Website",
    problem: "How do families see a new notice?",
    workflow: "Edit a draft page and follow it through approval and publication.",
    disclosure: "Sample school",
  },
  {
    id: "mobile",
    code: "06",
    fullName: "School-Branded Mobile Identity",
    label: "Mobile",
    problem: "What would parents see on their phone?",
    workflow: "Preview school branding for Android and the iPhone web app.",
    disclosure: "App preview",
  },
  {
    id: "analytics",
    code: "07",
    fullName: "Analytics & Institutional Reports",
    label: "Analytics",
    problem: "What needs attention this term?",
    workflow: "Read attendance and fee trends and explore the underlying figures.",
    disclosure: "Sample school",
  },
];

const demoRoles = [
  {
    role: "School Owner",
    stop: "erp" as DemoAreaId,
    summary: "Oversee branch compliance, billing boundaries, and approvals.",
  },
  {
    role: "Principal",
    stop: "analytics" as DemoAreaId,
    summary: "Monitor daily campus completion, examination locks, and draft websites.",
  },
  {
    role: "Administrator",
    stop: "attendance" as DemoAreaId,
    summary: "Coordinate admissions conversions, timetables, and daily registers.",
  },
  {
    role: "Teacher",
    stop: "lms" as DemoAreaId,
    summary: "Publish lessons, grade assignment rubrics, and mark period attendance.",
  },
  {
    role: "Parent",
    stop: "mobile" as DemoAreaId,
    summary: "Inspect verified child attendance, fee receipts, and circulars.",
  },
  {
    role: "Student",
    stop: "lms" as DemoAreaId,
    summary: "Follow active timetables, submit coursework, and sit timed quizzes.",
  },
] as const;

export function GuidedProductDemoPage() {
  const [mode, setMode] = useState<DemoMode>("guided");
  const [selectedStop, setSelectedStop] = useState<DemoAreaId>("erp");
  const [selectedRole, setSelectedRole] = useState<string>("Principal");

  const activeStop = guidedStops.find((s) => s.id === selectedStop) ?? guidedStops[0]!;

  return (
    <main id="main-content" className={s.page}>
      <StartPanel
        dark
        en={[
          "Interactive demo",
          "A school day,",
          "step by step.",
          "Explore admissions, attendance and fees with fictional datasets. Choose a guided tour, a product or a school role.",
        ]}
        hi={[
          "डेमो",
          "स्कूल का एक दिन,",
          "क़दम दर क़दम।",
          "काल्पनिक डेटा के साथ प्रवेश, हाज़िरी और फ़ीस के काम करके देखें। उत्पाद या भूमिका के अनुसार शुरुआत करें।",
        ]}
      >
        <Link href="/demo/school" className="marketing-action" data-variant="gold">
          Try the demo school <ArrowRight size={17} aria-hidden />
        </Link>
      </StartPanel>
      <section className={s.demo}>
        <div className="marketing-container">
          {" "}
          <div
            className="inline-flex rounded-[3px] border border-[#161B22] bg-[#F5F3EE] p-1"
            role="tablist"
            aria-label="Demo exploration mode"
          >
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
                onClick={() => {
                  setMode(m.id);
                  if (m.id === "role")
                    setSelectedStop(demoRoles.find((r) => r.role === selectedRole)!.stop);
                }}
                className={cn(
                  "cursor-pointer rounded-[2px] px-3.5 py-2 text-xs font-semibold transition-colors",
                  mode === m.id ? "bg-[#161B22] text-white" : "text-[#161B22]",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>{" "}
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
                      "cursor-pointer rounded-[3px] border p-3 text-left text-xs transition-colors",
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
                    aria-label={mode === "guided" ? stop.code + " " + stop.fullName : stop.fullName}
                    type="button"
                    role="tab"
                    aria-selected={selectedStop === stop.id}
                    onClick={() => setSelectedStop(stop.id)}
                    className={cn(
                      "cursor-pointer rounded-[3px] border px-3.5 py-2 text-xs font-semibold transition-colors",
                      selectedStop === stop.id
                        ? "border-[#161B22] bg-[#161B22] text-white"
                        : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                    )}
                  >
                    {mode === "guided" && (
                      <span className="mr-1.5 font-mono opacity-75">{stop.code}</span>
                    )}
                    {stop.label}
                  </button>
                ))}
              </div>
            )}

            {/* Context Explanation Strip */}
            <div className={s.demoTask}>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#3156D8] uppercase">
                    {mode === "guided" ? "Step " + activeStop.code + " of 07 · " : ""}
                    {activeStop.disclosure}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#161B22]">{activeStop.problem}</p>
                <p className="text-xs text-[#565D69]">{activeStop.workflow}</p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/demo/school"
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#161B22] transition-colors hover:bg-[#161B22] hover:text-white"
                >
                  <span>Try a role</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href={`/book-demo?source=demo&module=${activeStop.id}&interest=${bookingInterests[activeStop.id] ?? activeStop.id}`}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2746B9]"
                >
                  <span>Book a guided demo</span>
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
