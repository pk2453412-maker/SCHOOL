"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { useMarketingLocale } from "@/features/marketing/localization";
import { AvailabilityPill } from "@/features/marketing/shared/AvailabilityPill";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import {
  evaluateErpSelectionGuide,
  type ErpSelectorProfile,
} from "./erp-selector-engine";

const INITIAL_PROFILE: ErpSelectorProfile = {
  schoolSize: "medium",
  branches: "single",
  currentProcess: "spreadsheets",
  attendanceNeed: "period_plus_leave",
  financeNeed: "full_ledger",
  academicsNeed: "exams_timetable",
  learningNeed: "homework_quizzes",
  websiteNeed: "new_website",
  mobileNeed: "explore_branded_app",
  communicationNeed: "notices",
  reportingNeed: "leadership_dashboards",
};

export function ErpSelectorClient() {
  const { pick } = useMarketingLocale();
  const [profile, setProfile] = useState<ErpSelectorProfile>(INITIAL_PROFILE);

  const report = useMemo(() => evaluateErpSelectionGuide(profile), [profile]);

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Free Tools", href: "/tools" },
                { label: "ERP Selection Guide" },
              ]}
            />
            <button
              type="button"
              onClick={() => setProfile(INITIAL_PROFILE)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset Selection
            </button>
          </div>

          <div className="mt-6 max-w-3xl space-y-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              Deterministic Recommendation Engine
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "School ERP Selection Guide",
                hi: "विद्यालय ईआरपी चयन मार्गदर्शक",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Answer eleven operational questions to separate what your campus needs on day one from optional extensions—with explicit availability status on every module.",
                hi: "ग्यारह प्रश्नों के माध्यम से समझें कि आपके विद्यालय के लिए प्रथम चरण में कौन से मॉड्यूल आवश्यक हैं और कौन से वैकल्पिक हैं।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Questions Form */}
          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-4 lg:col-span-5 text-xs">
            <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
              Institutional Requirements Profile
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block font-medium text-[#161B22]">
                School Size
                <select
                  value={profile.schoolSize}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      schoolSize: e.target.value as ErpSelectorProfile["schoolSize"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="small">Up to 300 learners</option>
                  <option value="medium">301 – 1,200 learners</option>
                  <option value="large">1,201+ learners</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                Branches
                <select
                  value={profile.branches}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      branches: e.target.value as ErpSelectorProfile["branches"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="single">Single Campus</option>
                  <option value="multi">Multi-Branch Group (2+)</option>
                </select>
              </label>
            </div>

            <label className="block font-medium text-[#161B22]">
              Current Administration Workflow
              <select
                value={profile.currentProcess}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    currentProcess: e.target.value as ErpSelectorProfile["currentProcess"],
                  }))
                }
                className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
              >
                <option value="paper">Paper Registers &amp; Receipt Books</option>
                <option value="spreadsheets">Separate Spreadsheets &amp; WhatsApp Groups</option>
                <option value="fragmented">Disconnected Legacy Software</option>
              </select>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block font-medium text-[#161B22]">
                Attendance Need
                <select
                  value={profile.attendanceNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      attendanceNeed: e.target.value as ErpSelectorProfile["attendanceNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="daily">Homeroom Daily Only</option>
                  <option value="period_plus_leave">Period Registers + Staff Leave</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                Financial Management
                <select
                  value={profile.financeNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      financeNeed: e.target.value as ErpSelectorProfile["financeNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="receipts_only">Fee Receipts Only</option>
                  <option value="full_ledger">Installments + Double-Entry Journals</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                Academic Scope
                <select
                  value={profile.academicsNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      academicsNeed: e.target.value as ErpSelectorProfile["academicsNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="basic">Class &amp; Subject Directory</option>
                  <option value="exams_timetable">Timetables + Exam Moderation</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                Learning Delivery (LMS)
                <select
                  value={profile.learningNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      learningNeed: e.target.value as ErpSelectorProfile["learningNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="none">Offline / Physical Classrooms Only</option>
                  <option value="homework_quizzes">Homework, Resources &amp; Quizzes</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                School Website Needs
                <select
                  value={profile.websiteNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      websiteNeed: e.target.value as ErpSelectorProfile["websiteNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="none">Keep Existing Site Separate</option>
                  <option value="new_website">Unified School Website Studio</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                Mobile Access Interest
                <select
                  value={profile.mobileNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      mobileNeed: e.target.value as ErpSelectorProfile["mobileNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="none">Web Browser Portals Only</option>
                  <option value="explore_branded_app">Branded Android APK / PWA Preview</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                Communication Approach
                <select
                  value={profile.communicationNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      communicationNeed: e.target.value as ErpSelectorProfile["communicationNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="notices">Direct In-App Notices</option>
                  <option value="automated_workflows">Rule-Triggered Reminder Flows</option>
                </select>
              </label>

              <label className="block font-medium text-[#161B22]">
                Reporting Expectations
                <select
                  value={profile.reportingNeed}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      reportingNeed: e.target.value as ErpSelectorProfile["reportingNeed"],
                    }))
                  }
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2"
                >
                  <option value="basic_lists">Basic Class &amp; Receipt Lists</option>
                  <option value="leadership_dashboards">Leadership Analytics Dashboards</option>
                </select>
              </label>
            </div>
          </div>

          {/* Right Deterministic Blueprint */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-[4px] border border-[#161B22] bg-[#161B22] p-5 text-white">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FFCB70]">
                Recommended Institutional Rollout Blueprint
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#E5E7EB]">
                {pick(report.architectureSummary)}
              </p>
            </div>

            {(
              [
                { title: "01 · Essential Foundation Modules", items: report.essential },
                { title: "02 · Recommended Capabilities", items: report.recommended },
                { title: "03 · Optional Extensions", items: report.optional },
              ] as const
            ).map((group) =>
              group.items.length > 0 ? (
                <div
                  key={group.title}
                  className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-3"
                >
                  <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#3156D8]">
                    {group.title}
                  </h3>
                  <div className="divide-y divide-[#DCDCD5]">
                    {group.items.map((item) => (
                      <div key={item.id} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-semibold text-sm text-[#161B22]">
                            <CheckCircle2 className="size-4 text-[#0F766E]" aria-hidden="true" />
                            {pick(item.name)}
                          </span>
                          <div className="flex items-center gap-2">
                            <AvailabilityPill status={item.status} />
                            <Link
                              href={item.route}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3156D8] hover:underline"
                            >
                              Inspect <ArrowRight className="size-3" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                        <p className="text-xs text-[#565D69] pl-6">{pick(item.reason)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null,
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
