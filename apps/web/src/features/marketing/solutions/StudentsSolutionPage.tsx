"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import { useState } from "react";
import { Calendar, FileCheck2, FolderDown, GraduationCap } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

type StudentViewId = "timetable" | "homework" | "exams";

const studentPlannerTabs: readonly {
  id: StudentViewId;
  label: string;
  heading: string;
  entries: readonly { primary: string; secondary: string; badge: string }[];
}[] = [
  {
    id: "timetable",
    label: "Class Timetable",
    heading: "Friday Class IX-B Periods (Sample)",
    entries: [
      {
        primary: "08:30 AM · Physics",
        secondary: "Mr. Arvind Nair · Physics Lab 2",
        badge: "Period 1",
      },
      {
        primary: "09:20 AM · English Literature",
        secondary: "Mrs. Shalini Bose · Room 304",
        badge: "Period 2",
      },
      {
        primary: "10:30 AM · Mathematics",
        secondary: "Mr. Rajesh Kulkarni · Room 304",
        badge: "Period 3",
      },
      {
        primary: "12:00 PM · Computer Applications",
        secondary: "Computer Wing B · Practical",
        badge: "Period 5",
      },
    ],
  },
  {
    id: "homework",
    label: "Homework & Study Files",
    heading: "Assigned Coursework & Class Notes (Sample)",
    entries: [
      {
        primary: "Motion Equations Numerals Set #3",
        secondary: "Physics · Submit worksheet upload",
        badge: "Due Friday",
      },
      {
        primary: "Coordinate Geometry Formula Handbook PDF",
        secondary: "Mathematics · Teacher reference file",
        badge: "Resource",
      },
      {
        primary: "History Source Essay Draft",
        secondary: "Social Science · Revision 1 feedback open",
        badge: "Reviewed",
      },
    ],
  },
  {
    id: "exams",
    label: "Exam Schedule & Results",
    heading: "Half-Yearly Assessment Dates & Marks (Sample)",
    entries: [
      {
        primary: "Mathematics Paper · 14 Sept",
        secondary: "09:00 AM – 12:00 PM · Hall A",
        badge: "Scheduled",
      },
      {
        primary: "Science Theory · 17 Sept",
        secondary: "09:00 AM – 12:00 PM · Hall A",
        badge: "Scheduled",
      },
      {
        primary: "Periodic Assessment I Progress Sheet",
        secondary: "Individual report card · No peer rank",
        badge: "Published",
      },
    ],
  },
];

export function StudentsSolutionPage() {
  const [selectedTab, setSelectedTab] = useState<StudentViewId>("timetable");
  const current = studentPlannerTabs.find((t) => t.id === selectedTab) ?? studentPlannerTabs[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="Students" />
      <div id="explore" className={s.experience} data-page="Students">
        {/* Interactive Student Planner Workspace */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container grid gap-10 py-16 lg:grid-cols-12 lg:items-start lg:py-22">
            <div className="space-y-4 lg:col-span-4">
              <span className={s.eyebrow}>Study planner</span>
              <h2 className={s.title}>A look at the week ahead.</h2>
              <p className="text-sm leading-relaxed text-[#475467]">
                Minor accounts stay safeguarded inside school-managed rosters with direct access
                only to enrolled sections, teachers, and study materials.
              </p>

              <div
                className="flex flex-col gap-2 pt-2"
                role="tablist"
                aria-label="Student planner views"
              >
                {studentPlannerTabs.map((tab) => {
                  const active = tab.id === selectedTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedTab(tab.id)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors",
                        active
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#1746D1]",
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8 lg:col-span-8">
              <PlateSwitchPanel switchKey={current.id} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-4">
                  <h3 className="text-xl font-bold text-[#081B38]">{current.heading}</h3>
                  <span className="rounded-md bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#1746D1]">
                    Read &amp; Submit Only
                  </span>
                </div>

                <div className="space-y-3">
                  {current.entries.map((entry) => (
                    <div
                      key={entry.primary}
                      className="flex flex-col gap-2 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#081B38]">{entry.primary}</p>
                        <p className="mt-0.5 text-xs text-[#475467]">{entry.secondary}</p>
                      </div>
                      <span className="w-fit rounded-full bg-[#EFF5FF] px-3 py-1 font-mono text-xs font-semibold text-[#1746D1]">
                        {entry.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </PlateSwitchPanel>
            </div>
          </div>
        </section>

        {/* Four Core Student Needs */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container grid gap-6 py-16 sm:grid-cols-2 lg:grid-cols-4 lg:py-20">
            {[
              {
                icon: Calendar,
                title: "Daily Timetable",
                body: "Know tomorrow's lab periods and book requirements ahead of packing your school bag.",
              },
              {
                icon: FolderDown,
                title: "Downloadable Resources",
                body: "Access chapter summaries, diagrams, and reference handouts organized neatly by subject.",
              },
              {
                icon: FileCheck2,
                title: "Assignment Submissions",
                body: "Upload homework revisions before server due times and read teacher comments.",
              },
              {
                icon: GraduationCap,
                title: "Individual Progress",
                body: "Inspect unit grades and term transcripts thoughtfully without toxic public class rankings.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#1746D1]">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#081B38]">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{item.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <ProductFaqSection
          heading="Questions students and teachers ask"
          items={[
            {
              question:
                "Can students browse fee balances or private admission details inside Student Portal?",
              answer:
                "No. Student views display timetable, attendance summary, homework, learning materials, notices, library borrowed books, and released exam results—while fee accounts stay with verified parents and office staff.",
            },
            {
              question: "What happens if a timed online quiz page is refreshed accidentally?",
              answer:
                "Quiz timers remain authoritative on the server so refreshing never resets time illegally, and saved draft answers remain preserved.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Learning & Family"
          heading="Connected modules built for coursework and library study"
          items={[
            {
              category: "Library",
              title: "Library Management",
              summary: "Check borrowed books, renewal due dates, and catalogue availability.",
              href: "/products/library",
            },
            {
              category: "Examinations",
              title: "Examinations & Report Cards",
              summary: "Organized exam datesheets and clear term result formatting.",
              href: "/products/examinations",
            },
            {
              category: "Parents",
              title: "For Parents",
              summary: "How guardians stay aligned on homework deadlines and attendance.",
              href: "/solutions/parents",
            },
          ]}
        />
      </div>
      <PageClose
        page="Students"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/products/lms"
        secondaryLabel="Digital classroom"
      />
    </main>
  );
}
