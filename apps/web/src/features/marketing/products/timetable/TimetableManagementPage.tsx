"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { CalendarDays, RefreshCw, ShieldAlert } from "lucide-react";
import { cn } from "@arclivo/ui";

import { AcademicCalendarIllustration } from "../../illustrations/AcademicCalendarIllustration";
import { PlateSwitchPanel } from "../../motion/MarketingMotion";

import { DesktopBrowserMockup } from "../../shared/DeviceMockupFrame";

type TimetableViewMode = "class" | "teacher" | "substitute";
type ClassCohortKey = "Grade VII-A" | "Grade VIII-A" | "Grade IX-B";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;
type WeekdayKey = (typeof days)[number];

const classCohorts: Record<
  ClassCohortKey,
  readonly { period: string; Mon: string; Tue: string; Wed: string; Thu: string; Fri: string }[]
> = {
  "Grade VII-A": [
    {
      period: "P1 · 08:15",
      Mon: "Science (M. Nair · Room 104)",
      Tue: "Mathematics (R. Iyer · Room 104)",
      Wed: "English (S. Kapoor · Room 104)",
      Thu: "Social Studies (A. Roy · Room 104)",
      Fri: "Mathematics (R. Iyer · Room 104)",
    },
    {
      period: "P2 · 09:00",
      Mon: "English (S. Kapoor · Room 104)",
      Tue: "Hindi (P. Joshi · Room 104)",
      Wed: "Mathematics (R. Iyer · Room 104)",
      Thu: "Computer Lab (V. Rao · Lab B)",
      Fri: "Science (M. Nair · Room 104)",
    },
    {
      period: "P3 · 09:45",
      Mon: "Mathematics (R. Iyer · Room 104)",
      Tue: "Social Studies (A. Roy · Room 104)",
      Wed: "Science Lab (M. Nair · Lab A)",
      Thu: "English (S. Kapoor · Room 104)",
      Fri: "Library Hour (Shelf Wing)",
    },
    {
      period: "P4 · 10:45",
      Mon: "Hindi (P. Joshi · Room 104)",
      Tue: "Library Hour (Shelf Wing)",
      Wed: "Social Studies (A. Roy · Room 104)",
      Thu: "Mathematics (R. Iyer · Room 104)",
      Fri: "Physical Education (Ground)",
    },
  ],
  "Grade VIII-A": [
    {
      period: "P1 · 08:15",
      Mon: "Mathematics (R. Iyer · Room 204)",
      Tue: "English (S. Kapoor · Room 204)",
      Wed: "Mathematics (R. Iyer · Room 204)",
      Thu: "Science (M. Nair · Room 204)",
      Fri: "Mathematics (R. Iyer · Room 204)",
    },
    {
      period: "P2 · 09:00",
      Mon: "Science (M. Nair · Room 204)",
      Tue: "Mathematics (R. Iyer · Room 204)",
      Wed: "Hindi (P. Joshi · Room 204)",
      Thu: "Social Studies (A. Roy · Room 204)",
      Fri: "Science (M. Nair · Room 204)",
    },
    {
      period: "P3 · 09:45",
      Mon: "English (S. Kapoor · Room 204)",
      Tue: "Science Lab (M. Nair · Lab A)",
      Wed: "Computer Lab (V. Rao · Lab B)",
      Thu: "Mathematics (R. Iyer · Room 204)",
      Fri: "English (S. Kapoor · Room 204)",
    },
    {
      period: "P4 · 10:45",
      Mon: "Social Studies (A. Roy · Room 204)",
      Tue: "Hindi (P. Joshi · Room 204)",
      Wed: "Science (M. Nair · Room 204)",
      Thu: "English (S. Kapoor · Room 204)",
      Fri: "Library / Activity",
    },
  ],
  "Grade IX-B": [
    {
      period: "P1 · 08:15",
      Mon: "Physics Lab (M. Nair · Lab A)",
      Tue: "English Literature (S. Kapoor · Room 302)",
      Wed: "Hindi (P. Joshi · Room 302)",
      Thu: "Mathematics (R. Iyer · Room 302)",
      Fri: "Chemistry Lab (R. Menon · Lab B)",
    },
    {
      period: "P2 · 09:00",
      Mon: "Mathematics (R. Iyer · Room 302)",
      Tue: "Chemistry (R. Menon · Room 302)",
      Wed: "Social Science (A. Roy · Room 302)",
      Thu: "English Literature (S. Kapoor · Room 302)",
      Fri: "Mathematics (R. Iyer · Room 302)",
    },
    {
      period: "P3 · 09:45",
      Mon: "Social Science (A. Roy · Room 302)",
      Tue: "Mathematics (R. Iyer · Room 302)",
      Wed: "Computer Applications (V. Rao · Lab B)",
      Thu: "Physics (M. Nair · Room 302)",
      Fri: "Social Science (A. Roy · Room 302)",
    },
    {
      period: "P4 · 10:45",
      Mon: "English Literature (S. Kapoor · Room 302)",
      Tue: "Sports Period (Campus Ground)",
      Wed: "Mathematics (R. Iyer · Room 302)",
      Thu: "Hindi (P. Joshi · Room 302)",
      Fri: "Free Study / Library",
    },
  ],
};

const teacherScheduleRows = [
  {
    period: "P1 · 08:15",
    Mon: "Grade VIII-A · Maths",
    Tue: "Free Period",
    Wed: "Grade VIII-A · Maths",
    Thu: "Grade IX-B · Maths",
    Fri: "Grade VIII-A · Maths",
  },
  {
    period: "P2 · 09:00",
    Mon: "Grade IX-B · Maths",
    Tue: "Grade VIII-A · Maths",
    Wed: "Grade VII-A · Maths",
    Thu: "Free Period",
    Fri: "Grade IX-B · Maths",
  },
  {
    period: "P3 · 09:45",
    Mon: "Free Period",
    Tue: "Grade X-A · Maths",
    Wed: "Department Prep",
    Thu: "Grade VIII-A · Maths",
    Fri: "Grade VII-A · Maths",
  },
  {
    period: "P4 · 10:45",
    Mon: "Grade VII-A · Maths",
    Tue: "Grade X-A · Maths",
    Wed: "Free Period",
    Thu: "Grade X-A · Maths",
    Fri: "Grade IX-B · Maths",
  },
] as const;

const faqs = [
  {
    question: "Does Arclivo catch double-booked teachers or classrooms?",
    answer:
      "Yes. Timetable validation checks instructor assignments and room allocations so the same teacher or lab is never scheduled into two overlapping classes.",
  },
  {
    question: "How does teacher substitution work when staff apply for leave?",
    answer:
      "Approved employee leave alerts academic coordinators, who can review teachers with free slots during that period and assign substitute coverage.",
  },
  {
    question: "Can students and parents see the weekly timetable?",
    answer:
      "Yes. Published class timetables appear automatically inside the Student and Parent workspaces as well as mobile companion previews.",
  },
] as const;

export function TimetableManagementPage() {
  const [viewMode, setViewMode] = useState<TimetableViewMode>("class");
  const [selectedClass, setSelectedClass] = useState<ClassCohortKey>("Grade VIII-A");
  const [selectedDay, setSelectedDay] = useState<WeekdayKey>("Mon");
  const activeRows = viewMode === "class" ? classCohorts[selectedClass] : teacherScheduleRows;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="timetable" demo="/book-demo?interest=lms" />
      <div id="explore" className={s.experience} data-page="timetable">
        {/* INTERACTIVE WEEKLY TIMETABLE PREVIEW */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Interactive Weekly Preview</span>
                <h2 className={s.title}>Try a change to the timetable.</h2>
              </div>
              <div
                role="tablist"
                aria-label="Timetable preview perspective"
                className="flex flex-wrap gap-2"
              >
                {(
                  [
                    { id: "class", label: "Class View · Grade VIII-A" },
                    { id: "teacher", label: "Teacher View · Mr. R. Iyer" },
                    { id: "substitute", label: "Substitution Cover" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === mode.id}
                    onClick={() => setViewMode(mode.id)}
                    className={cn(
                      "cursor-pointer rounded-[8px] border px-4 py-2 text-xs font-semibold transition-colors",
                      viewMode === mode.id
                        ? "border-[#1746D1] bg-[#1746D1] text-white"
                        : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 sm:p-7">
              {viewMode !== "substitute" && (
                <div className="flex flex-col gap-3 border-b border-[#E4E7EC] pb-4 sm:flex-row sm:items-center sm:justify-between">
                  {viewMode === "class" ? (
                    <div
                      className="flex flex-wrap items-center gap-2"
                      role="group"
                      aria-label="Select class section"
                    >
                      <span className="text-xs font-semibold text-[#475467]">Class:</span>
                      {(Object.keys(classCohorts) as ClassCohortKey[]).map((cls) => (
                        <button
                          key={cls}
                          type="button"
                          aria-pressed={selectedClass === cls}
                          onClick={() => setSelectedClass(cls)}
                          className={cn(
                            "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                            selectedClass === cls
                              ? "border-[#081B38] bg-[#081B38] text-white"
                              : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#1746D1]",
                          )}
                        >
                          {cls}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-[#081B38]">
                      Showing faculty workload · Mr. R. Iyer (Mathematics)
                    </span>
                  )}

                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Select day of week"
                  >
                    <span className="mr-1 text-xs font-semibold text-[#475467]">Day:</span>
                    {days.map((d) => (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={selectedDay === d}
                        onClick={() => setSelectedDay(d)}
                        className={cn(
                          "cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                          selectedDay === d
                            ? "border-[#1746D1] bg-[#1746D1] text-white"
                            : "border-[#E4E7EC] bg-[#FFFFFF] text-[#475467] hover:border-[#1746D1] hover:text-[#081B38]",
                        )}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <PlateSwitchPanel switchKey={`${viewMode}-${selectedClass}-${selectedDay}`}>
                {viewMode === "substitute" ? (
                  <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                    <div className="space-y-4 lg:col-span-6">
                      <span className="inline-block rounded-md bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#78350F]">
                        Approved Leave Sync · Period 02 Substitution
                      </span>
                      <h3 className="marketing-h3 text-[#081B38]">
                        Fill faculty leave gaps from verified free slots.
                      </h3>
                      <p className="text-sm leading-relaxed text-[#475467]">
                        When Mrs. M. Nair has approved morning leave, coordinators view only
                        available faculty who are free during Period 02 and not booked elsewhere.
                      </p>
                    </div>
                    <div className="space-y-3 lg:col-span-6">
                      <div className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-4">
                        <p className="text-xs font-bold text-[#081B38]">
                          Impacted Slot: Grade VIII-A · Science (09:00 AM)
                        </p>
                        <p className="text-xs text-[#475467]">
                          Regular Instructor: Mrs. M. Nair (Approved Medical Leave)
                        </p>
                      </div>
                      <div className="space-y-2 rounded-xl border border-[#1746D1] bg-[#EFF5FF] p-4">
                        <p className="text-xs font-bold text-[#1746D1]">
                          Assigned Substitute: Mr. V. Rao (Free in P2 · Zero Conflict)
                        </p>
                        <p className="text-xs text-[#081B38]">
                          Updated on daily substitution roster and substitute teacher’s schedule.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <DesktopBrowserMockup
                    routeTag={`/portal/timetable/${viewMode === "class" ? selectedClass.toLowerCase().replace(" ", "-") : "mr-r-iyer"}`}
                    workspaceTitle={`${viewMode === "class" ? selectedClass : "Teacher Load"} · ${selectedDay} Highlighted`}
                    badgeLabel="Sample Weekly Schedule"
                  >
                    {/* Clean touch-first Daily Card Grid on Mobile (< md) */}
                    <div className="divide-y divide-[#E4E7EC] p-4 md:hidden">
                      {activeRows.map((row) => (
                        <div
                          key={row.period}
                          className="flex items-start justify-between gap-3 py-3 text-xs"
                        >
                          <span className="shrink-0 font-mono font-bold text-[#1746D1]">
                            {row.period}
                          </span>
                          <span className="text-right font-semibold text-[#081B38]">
                            {row[selectedDay]}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Full 5-Day Matrix Grid on Desktop (>= md) */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E4E7EC] bg-[#081B38] text-white">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Period</th>
                            {days.map((d) => (
                              <th
                                key={d}
                                className={cn(
                                  "px-4 py-3 font-semibold",
                                  selectedDay === d && "bg-[#1746D1]",
                                )}
                              >
                                {d}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E7EC]">
                          {activeRows.map((row) => (
                            <tr key={row.period}>
                              <td className="px-4 py-3.5 font-mono font-semibold text-[#1746D1]">
                                {row.period}
                              </td>
                              {days.map((d) => {
                                const val = row[d];
                                const isFree =
                                  val === "Free Period" || val.startsWith("Free Study");
                                const isDaySelected = selectedDay === d;
                                return (
                                  <td
                                    key={d}
                                    className={cn(
                                      "px-4 py-3.5",
                                      isDaySelected && "bg-[#EFF5FF]/45",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "inline-block rounded-md px-2.5 py-1 text-xs font-medium",
                                        isFree
                                          ? "bg-[#EFF5FF] text-[#1746D1]"
                                          : isDaySelected
                                            ? "border border-[#1746D1]/30 bg-[#FFFFFF] font-semibold text-[#081B38]"
                                            : "bg-[#F8FAFC] text-[#101828]",
                                      )}
                                    >
                                      {val}
                                    </span>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </DesktopBrowserMockup>
                )}
              </PlateSwitchPanel>

              <AcademicCalendarIllustration />
            </div>
          </div>
        </section>

        {/* CONNECTED FEATURES */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: ShieldAlert,
                  title: "Automatic Clash Checks",
                  detail:
                    "Detects teacher double-booking or room overlaps before a timetable version is published.",
                },
                {
                  icon: CalendarDays,
                  title: "Subject & Workload Balance",
                  detail:
                    "Review period distribution per teacher across sections before finalizing term schedules.",
                },
                {
                  icon: RefreshCw,
                  title: "HR Leave Synchronization",
                  detail:
                    "Approved leave entries flow straight into daily coordinator substitution queues.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="space-y-3 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                  >
                    <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="marketing-font-display text-base font-bold text-[#081B38]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475467]">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "Attendance Management", href: "/products/attendance" }}
          nextLink={{ label: "Homework & Assignments", href: "/products/homework" }}
          items={[
            {
              category: "Product",
              title: "Attendance Management",
              summary:
                "Link scheduled periods directly to homeroom and subject attendance registers.",
              href: "/products/attendance",
            },
            {
              category: "Product",
              title: "HR & Payroll",
              summary:
                "Connect approved faculty leave applications straight into daily cover planning.",
              href: "/products/hr-payroll",
            },
            {
              category: "Solution",
              title: "For Principals",
              summary: "Review teacher loads, cover plans, and daily academic operations calmly.",
              href: "/solutions/principals",
            },
          ]}
        />
      </div>
      <PageClose
        page="timetable"
        primaryHref="/book-demo?interest=lms"
        secondaryHref="/demo/school"
        secondaryLabel="Try the demo school"
      />
    </main>
  );
}
