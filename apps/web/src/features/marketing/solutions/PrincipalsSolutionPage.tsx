"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  MessageSquare,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

const principalDayMoments = [
  {
    id: "08-30",
    time: "08:30 AM",
    title: "Morning Roll Exceptions",
    headline: "See which homeroom registers remain unmarked after assembly.",
    detail:
      "Rather than calling floor coordinators across blocks, the principal's morning overview highlights sections still awaiting confirmation alongside approved staff leave requests.",
    checklist: [
      "Identify unmarked registers separately from confirmed student absences",
      "Confirm three teachers on approved leave need morning period cover",
    ],
    moduleLabel: "Attendance Management",
    moduleHref: "/products/attendance",
  },
  {
    id: "10-15",
    time: "10:15 AM",
    title: "Timetable Substitutions",
    headline: "Assign clash-free proxy teachers before second period begins.",
    detail:
      "View free periods by subject qualification so Middle and Senior classes continue smoothly without idle classrooms or double-booked faculty.",
    checklist: [
      "Match substitute subject teacher using clash-checked grid availability",
      "Record substitution entries directly against the daily schedule",
    ],
    moduleLabel: "Timetable Management",
    moduleHref: "/products/timetable",
  },
  {
    id: "12-30",
    time: "12:30 PM",
    title: "Admissions & Family Meetings",
    headline: "Review verified student histories before parents arrive.",
    detail:
      "Pull up holistic attendance summaries, homework completion trends, and application review dossiers in seconds before scheduled parent consultations.",
    checklist: [
      "Inspect student progress trajectories without digging through paper files",
      "Review new enquiry interview remarks logged by the admission team",
    ],
    moduleLabel: "Student Management",
    moduleHref: "/products/student-management",
  },
  {
    id: "14-30",
    time: "02:30 PM",
    title: "Examination Moderation",
    headline: "Verify term marks completion before unlocking family results.",
    detail:
      "Track which departments have completed marks entry and lock approved marksheets prior to publishing formatted report cards.",
    checklist: [
      "Verify missing assessments stay distinct from zero scores",
      "Grant final principal sign-off prior to result release",
    ],
    moduleLabel: "Examinations & Report Cards",
    moduleHref: "/products/examinations",
  },
  {
    id: "16-15",
    time: "04:15 PM",
    title: "Circular & PTM Notices",
    headline: "Approve school announcements and website updates before dismissal.",
    detail:
      "Review parent circulars drafted by coordinators and publish approved public news straight to school notices and portal dashboards.",
    checklist: [
      "Approve grade-specific PTM notices inside built-in communication tools",
      "Confirm school website announcement edits from pending review queue",
    ],
    moduleLabel: "School Communication",
    moduleHref: "/products/communication",
  },
] as const;

export function PrincipalsSolutionPage() {
  const [momentIdx, setMomentIdx] = useState(0);
  const current = principalDayMoments[momentIdx] ?? principalDayMoments[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="Principals" />
      <div id="explore" className={s.experience} data-page="Principals">
        {/* Narrative Interactive Timeline: A Principal's Working Day */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="max-w-2xl space-y-2">
              <span className={s.eyebrow}>Sample schedule</span>
              <h2 className={s.title}>On the principal’s desk today.</h2>
            </div>

            <div
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
              role="tablist"
              aria-label="Principal daily milestones"
            >
              {principalDayMoments.map((item, idx) => {
                const selected = idx === momentIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setMomentIdx(idx)}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl border p-4 text-left transition-all",
                      selected
                        ? "border-[#081B38] bg-[#081B38] text-white shadow-sm"
                        : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#1746D1]",
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-xs font-semibold",
                        selected ? "text-[#B6C5DC]" : "text-[#1746D1]",
                      )}
                    >
                      {item.time}
                    </span>
                    <span className="mt-1 text-sm font-bold">{item.title}</span>
                  </button>
                );
              })}
            </div>

            <PlateSwitchPanel switchKey={current.id}>
              <div className="grid gap-8 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:grid-cols-12 lg:p-8">
                <div className="space-y-4 lg:col-span-7">
                  <span className="font-mono text-xs font-semibold text-[#1746D1]">
                    {current.time} · {current.title.toUpperCase()}
                  </span>
                  <h3 className="text-2xl font-bold text-[#081B38]">{current.headline}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{current.detail}</p>
                  <Link
                    href={current.moduleHref}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1746D1] hover:underline"
                  >
                    <span>Inspect {current.moduleLabel}</span>
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="space-y-3 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-5 lg:col-span-5">
                  <p className="text-xs font-semibold tracking-wider text-[#475467] uppercase">
                    Supported Workflow Check
                  </p>
                  <ul className="space-y-3">
                    {current.checklist.map((line) => (
                      <li key={line} className="flex items-start gap-2.5 text-sm text-[#101828]">
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-[#1746D1]"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </section>

        {/* Core Principal Focus Blocks */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container grid gap-6 py-16 md:grid-cols-2 lg:grid-cols-4 lg:py-20">
            {[
              {
                icon: CalendarClock,
                title: "Daily Timetable Cover",
                body: "Pair approved faculty leave records directly with clash-free period substitutions.",
              },
              {
                icon: ClipboardList,
                title: "Attendance Precision",
                body: "Track student & teacher regularity with clear distinction between unmarked and absent lists.",
              },
              {
                icon: GraduationCap,
                title: "Exam Moderation",
                body: "Require coordinator and principal sign-off before formatted report cards reach parent logins.",
              },
              {
                icon: MessageSquare,
                title: "Approved Circulars",
                body: "Publish official notices without informal WhatsApp screenshot misunderstandings.",
              },
            ].map((block) => {
              const Icon = block.icon;
              return (
                <div
                  key={block.title}
                  className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#1746D1]">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#081B38]">{block.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{block.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <ProductFaqSection
          heading="Principal & Vice Principal FAQ"
          items={[
            {
              question:
                "Can Vice Principals handle wing substitutions while the Principal oversees exams?",
              answer:
                "Yes. Role permissions allow schools to assign academic coordinators, vice principals, and examination heads to their own wing or assessment stage.",
            },
            {
              question: "Does marking attendance block academic progress reporting?",
              answer:
                "Attendance percentage summaries flow into report card templates while missing assessments remain visibly noted as absent rather than zeroes.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Connected Solutions"
          heading="Explore related school team workflows"
          items={[
            {
              category: "Management",
              title: "For School Owners",
              summary: "Financial oversight, campus reporting, and institutional governance.",
              href: "/solutions/school-owners",
            },
            {
              category: "Classroom",
              title: "For Teachers",
              summary: "Registers, timetables, homework tasks, and subject marks entry.",
              href: "/solutions/teachers",
            },
            {
              category: "Office",
              title: "For Administrators",
              summary: "Admissions, student records, certificates, and parent requests.",
              href: "/solutions/administrators",
            },
          ]}
        />
      </div>
      <PageClose
        page="Principals"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/products/examinations"
        secondaryLabel="Examinations"
      />
    </main>
  );
}
