"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, BookOpen, CalendarDays, CheckCircle2, NotebookPen } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

type TeacherTabId = "register" | "timetable" | "homework" | "marks";

const teacherTabs: readonly {
  id: TeacherTabId;
  label: string;
  heading: string;
  subtitle: string;
  rows: readonly { col1: string; col2: string; col3: string }[];
  linkHref: string;
  linkLabel: string;
}[] = [
  {
    id: "register",
    label: "Class Attendance",
    heading: "Class VII-A · Morning register",
    subtitle: "See who arrived, who is on leave and which names still need checking.",
    rows: [
      { col1: "Roll 01 · Aarav Deshmukh", col2: "Homeroom VII-A", col3: "Present" },
      { col1: "Roll 02 · Ananya Nair", col2: "Homeroom VII-A", col3: "Present" },
      { col1: "Roll 03 · Kabir Sengupta", col2: "Parent Leave Note", col3: "Excused" },
      { col1: "Roll 04 · Meera Iyer", col2: "Homeroom VII-A", col3: "Late Arrival" },
    ],
    linkHref: "/products/attendance",
    linkLabel: "Explore Attendance Module",
  },
  {
    id: "timetable",
    label: "Today’s Timetable",
    heading: "Thursday Teaching Schedule · Mrs. Kavita Rao (Sample)",
    subtitle:
      "Assigned subject periods and approved substitution covers in one chronological list.",
    rows: [
      { col1: "Period 1 (08:30–09:15)", col2: "Mathematics · Class VII-A", col3: "Room 204" },
      { col1: "Period 3 (10:15–11:00)", col2: "Mathematics · Class VIII-B", col3: "Room 301" },
      { col1: "Period 5 (12:15–01:00)", col2: "Proxy Cover · Class VI-C", col3: "Assigned Cover" },
      { col1: "Period 6 (01:00–01:45)", col2: "Prep / Exercise Review", col3: "Staff Room" },
    ],
    linkHref: "/products/timetable",
    linkLabel: "Explore Timetable Module",
  },
  {
    id: "homework",
    label: "Homework & Resources",
    heading: "Published Subject Tasks & Submissions (Sample)",
    subtitle:
      "Share worksheet attachments once and review student submissions without messy chats.",
    rows: [
      {
        col1: "Linear Equations Worksheet #4",
        col2: "Class VII-A Mathematics",
        col3: "28 / 32 Submitted",
      },
      {
        col1: "Geometry Proof Practice Sheet",
        col2: "Class VIII-B Mathematics",
        col3: "Due Tomorrow",
      },
      {
        col1: "Chapter 5 Formula Reference PDF",
        col2: "Class VII-A Study Resource",
        col3: "Published",
      },
    ],
    linkHref: "/products/homework",
    linkLabel: "Explore Homework & Assignments",
  },
  {
    id: "marks",
    label: "Unit Marks Entry",
    heading: "Periodic Test I Marks Sheet (Sample)",
    subtitle: "Subject teachers enter marks for their assigned sections prior to moderator lock.",
    rows: [
      { col1: "Aarav Deshmukh", col2: "Mathematics · Max 40", col3: "37 / 40" },
      { col1: "Ananya Nair", col2: "Mathematics · Max 40", col3: "39 / 40" },
      { col1: "Rohan Verma", col2: "Medical Leave Approved", col3: "Absent (Not 0)" },
    ],
    linkHref: "/products/examinations",
    linkLabel: "Explore Examinations Module",
  },
];

export function TeachersSolutionPage() {
  const [activeTab, setActiveTab] = useState<TeacherTabId>("register");
  const current = teacherTabs.find((t) => t.id === activeTab) ?? teacherTabs[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="Teachers" />
      <div id="explore" className={s.experience} data-page="Teachers">
        {/* Interactive Teacher Morning Desk */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Teacher workspace</span>
                <h2 className={s.title}>A day in the classroom.</h2>
              </div>
            </div>

            <div
              className="flex flex-wrap gap-2 border-b border-[#E4E7EC] pb-4"
              role="tablist"
              aria-label="Teacher daily workflows"
            >
              {teacherTabs.map((tab) => {
                const selected = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors",
                      selected
                        ? "border-[#081B38] bg-[#081B38] text-white"
                        : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467] hover:border-[#1746D1] hover:text-[#081B38]",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <PlateSwitchPanel switchKey={current.id}>
              <div className="space-y-6 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#081B38]">{current.heading}</h3>
                    <p className="mt-1 text-sm text-[#475467]">{current.subtitle}</p>
                  </div>
                  <Link
                    href={current.linkHref}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1746D1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1238A8]"
                  >
                    <span>{current.linkLabel}</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-xl border border-[#E4E7EC] bg-[#FFFFFF]">
                  {current.rows.map((row) => (
                    <div
                      key={row.col1}
                      className="grid gap-2 px-5 py-3.5 text-sm sm:grid-cols-12 sm:items-center"
                    >
                      <span className="font-semibold text-[#081B38] sm:col-span-5">{row.col1}</span>
                      <span className="text-[#475467] sm:col-span-4">{row.col2}</span>
                      <span className="font-mono text-xs font-semibold text-[#1746D1] sm:col-span-3 sm:text-right">
                        {row.col3}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </section>

        {/* Four Teacher Pillar Highlights */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container grid gap-6 py-16 md:grid-cols-2 lg:grid-cols-4 lg:py-20">
            {[
              {
                icon: CheckCircle2,
                title: "No Cluttered Fees Screens",
                body: "Faculty workspaces focus strictly on teaching cohorts, timetable, homework, and marks—without noisy admin clutter.",
              },
              {
                icon: CalendarDays,
                title: "Leave & Proxy Visibility",
                body: "Apply for casual or medical leave directly inside staff self-service and check approved cover periods clearly.",
              },
              {
                icon: NotebookPen,
                title: "Structured Homework Review",
                body: "Track who submitted assignments on time, add concise teacher feedback notes, and return drafts.",
              },
              {
                icon: BookOpen,
                title: "Organized Study Materials",
                body: "Share PDF worksheets, lab instructions, and chapter notes securely with only your enrolled class sections.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#1746D1]">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#081B38]">{card.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{card.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <ProductFaqSection
          heading="Questions teachers ask about Arclivo"
          items={[
            {
              question: "Do teachers need to use personal WhatsApp groups for sharing homework?",
              answer:
                "No. Teachers upload homework and study worksheets straight into the class section workspace so students and parents see clear due dates inside the school portal or mobile web app.",
            },
            {
              question:
                "Can subject teachers see another department's salary slips or school fee accounts?",
              answer:
                "No. Portal permissions separate classroom teaching records strictly from fee collection desks and peer faculty salaries.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Connected Experiences"
          heading="See how classrooms connect with families and students"
          items={[
            {
              category: "Families",
              title: "For Parents",
              summary: "How parents check daily homework, notices, and attendance.",
              href: "/solutions/parents",
            },
            {
              category: "Learners",
              title: "For Students",
              summary: "Clean student timetable, study files, and examination schedules.",
              href: "/solutions/students",
            },
            {
              category: "Academic Tool",
              title: "Digital Classroom (LMS)",
              summary: "Organize syllabus modules, assignments, and timed quizzes.",
              href: "/products/lms",
            },
          ]}
        />
      </div>
      <PageClose
        page="Teachers"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/products/homework"
        secondaryLabel="Homework"
      />
    </main>
  );
}
