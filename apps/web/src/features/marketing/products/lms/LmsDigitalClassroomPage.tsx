"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { BookOpen, CheckCircle2, FileText, UserCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { ShowcasePreviewFrame } from "../../shared/ShowcasePreviewFrame";

import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";

interface LearningStep {
  step: string;
  title: string;
  teacherAction: string;
  studentAction: string;
  teacherScreen: { badge: string; heading: string; lines: readonly string[] };
  studentScreen: { badge: string; heading: string; lines: readonly string[] };
}

const learningJourneySteps: readonly LearningStep[] = [
  {
    step: "01",
    title: "Lesson Published",
    teacherAction:
      "Structures curriculum chapters inside Grade 9 Biology and attaches PDF lab guides.",
    studentAction: "Receives organized chapter sequence inside the assigned classroom workspace.",
    teacherScreen: {
      badge: "Teacher Authoring",
      heading: "Unit 04: Cellular Respiration · Status Published",
      lines: [
        "Lesson blocks sanitized server-side prior to release",
        "Private VPS note PDF uploaded with MIME validation",
        "Visibility limited strictly to assigned Grade 9 cohorts",
      ],
    },
    studentScreen: {
      badge: "Student Classroom",
      heading: "Unit 04 unlocked by Instructor",
      lines: [
        "Chapter overview + downloadable PDF study guide",
        "Completion tracked separately from casual file opens",
        "Reading progress visible inside student syllabus tracker",
      ],
    },
  },
  {
    step: "02",
    title: "Materials Opened",
    teacherAction:
      "Reviews aggregate syllabus completion across sections without intrusive pupil scoring.",
    studentAction:
      "Reads curated study notes and completes embedded practice comprehension checks.",
    teacherScreen: {
      badge: "Syllabus Coverage",
      heading: "Grade 9 Section A & B Progression",
      lines: [
        "Draft unpublished modules remain hidden from student feeds",
        "Private video/PDF streaming requires valid enrollment auth",
      ],
    },
    studentScreen: {
      badge: "Course Materials",
      heading: "Lab Handout & Recorded Walkthrough",
      lines: [
        "Authenticated streaming URL restricted to tenant session",
        "Bookmark & explicit Mark Complete progression action",
      ],
    },
  },
  {
    step: "03",
    title: "Assignment Submitted",
    teacherAction:
      "Sets authoritative server due date, grace window, and multi-criterion rubric weightage.",
    studentAction:
      "Submits typed answers, camera photographs, or PDF worksheets with revision safety.",
    teacherScreen: {
      badge: "Deadline Governance",
      heading: "Worksheet #07 · Closing Friday 05:00 PM",
      lines: [
        "Submissions recorded idempotently with timestamp proof",
        "Resubmissions keep prior SubmissionRevision snapshots",
      ],
    },
    studentScreen: {
      badge: "Assignment Upload",
      heading: "Upload Confirmation · Revision #01 Saved",
      lines: [
        "Upload confirmed only upon backend persistence receipt",
        "Draft preserved until student triggers formal submission",
      ],
    },
  },
  {
    step: "04",
    title: "Rubric Evaluation",
    teacherAction:
      "Grades criteria accurately in integer hundredths arithmetic and leaves written guidance.",
    studentAction: "Waits while teacher moderates feedback before scores release.",
    teacherScreen: {
      badge: "Rubric Queue",
      heading: "Pending Reviews · Grade 9-A",
      lines: [
        "Criterion sums validated against subject maximums",
        "Blocked automatically if linked exam marks are already locked",
      ],
    },
    studentScreen: {
      badge: "Status: Under Review",
      heading: "Submitted On Time · Awaiting Teacher Release",
      lines: [
        "Draft evaluation marks never leak prematurely",
        "Correct quiz keys stay hidden until release conditions clear",
      ],
    },
  },
  {
    step: "05",
    title: "Feedback Released",
    teacherAction: "Publishes remarks so student and guardian can inspect improvement steps.",
    studentAction:
      "Reads written remarks and approved quiz explanations safely on desktop or mobile.",
    teacherScreen: {
      badge: "Feedback Published",
      heading: "Cohort Comments & Mastery Notes Recorded",
      lines: [
        "Moderated classroom discussion logs preserve clean history",
        "Synced when assessment bridge is unlocked",
      ],
    },
    studentScreen: {
      badge: "Verified Feedback",
      heading: "Strong method steps — review Step 3 diagram",
      lines: [
        "Approved score and explanation visible",
        "Verified guardian sees read-only progress inside Parent Portal",
      ],
    },
  },
];

export function LmsDigitalClassroomPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const [stepIdx, setStepIdx] = useState(0);
  const [perspective, setPerspective] = useState<"Teacher" | "Student">("Teacher");

  const entry = getProductEntry("lms");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeStep = learningJourneySteps[stepIdx] ?? learningJourneySteps[0]!;
  const screenView =
    perspective === "Teacher" ? activeStep.teacherScreen : activeStep.studentScreen;

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className={s.page}>
      {!embedded && <PageCover page="lms" />}
      <div id={embedded ? undefined : "explore"} className={s.experience} data-page="lms">
        {/* Interactive 5-Step Teacher/Student Learning Journey */}
        <section id="homework" className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-10 py-18 lg:py-24">
            <EditorialReveal className="flex flex-col gap-6 border-b border-[#E4E7EC] pb-8 md:flex-row md:items-end md:justify-between">
              <div className="space-y-2">
                <span className={s.eyebrow}>Five-Step Learning Sequence</span>
                <h2 className={s.title}>An assignment, from both sides.</h2>
              </div>

              {/* Perspective Toggle */}
              <div
                className="inline-flex w-fit rounded-lg border border-[#081B38] bg-[#F8FAFC] p-1"
                role="group"
                aria-label="Switch perspective between Teacher and Student"
              >
                {(["Teacher", "Student"] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={perspective === role}
                    onClick={() => setPerspective(role)}
                    className={cn(
                      "cursor-pointer rounded-[2px] px-4 py-2 text-xs font-semibold transition-colors",
                      perspective === role
                        ? "bg-[#15803D] text-white"
                        : "text-[#081B38] hover:bg-[#FFFFFF]",
                    )}
                  >
                    {role} Experience
                  </button>
                ))}
              </div>
            </EditorialReveal>

            {/* 5 Step Timeline */}
            <div
              role="tablist"
              aria-label="Classroom learning progression"
              className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
            >
              {learningJourneySteps.map((st, idx) => (
                <button
                  key={st.step}
                  type="button"
                  role="tab"
                  aria-selected={idx === stepIdx}
                  onClick={() => setStepIdx(idx)}
                  className={cn(
                    "flex cursor-pointer flex-col items-start rounded-lg border p-4 text-left transition-colors",
                    idx === stepIdx
                      ? "border-[#081B38] bg-[#081B38] text-white shadow-xs"
                      : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#15803D]",
                  )}
                >
                  <span
                    className={cn(
                      "font-mono text-[11px] font-semibold",
                      idx === stepIdx ? "text-[#BCE6CB]" : "text-[#15803D]",
                    )}
                  >
                    STEP {st.step}
                  </span>
                  <span className="marketing-font-display mt-1 text-sm font-semibold">
                    {st.title}
                  </span>
                </button>
              ))}
            </div>

            <ShowcasePreviewFrame
              routeTag={`/portal/${perspective.toLowerCase()}/lms`}
              title={`${perspective} View · Step ${activeStep.step}: ${activeStep.title}`}
              accentHex="#15803D"
            >
              <PlateSwitchPanel switchKey={`${perspective}-${activeStep.step}`}>
                <div className="grid gap-6 p-6 lg:grid-cols-12 lg:p-8">
                  <div className="space-y-3 lg:col-span-5">
                    <span className="inline-flex items-center gap-2 rounded-[2px] bg-[#BCE6CB] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0F3B24]">
                      {perspective === "Teacher" ? (
                        <UserCheck className="size-3.5" aria-hidden="true" />
                      ) : (
                        <BookOpen className="size-3.5" aria-hidden="true" />
                      )}
                      <span>{screenView.badge}</span>
                    </span>
                    <h3 className="marketing-h3 text-[#081B38]">{screenView.heading}</h3>
                    <p className="text-sm leading-relaxed text-[#475467]">
                      {perspective === "Teacher"
                        ? activeStep.teacherAction
                        : activeStep.studentAction}
                    </p>
                  </div>

                  <div className="space-y-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-5 lg:col-span-7">
                    <p className="font-mono text-[10px] font-semibold text-[#475467] uppercase">
                      System Guarantees in This Stage
                    </p>
                    <ul className="space-y-2.5">
                      {screenView.lines.map((line) => (
                        <li key={line} className="flex items-start gap-2.5 text-sm text-[#081B38]">
                          <CheckCircle2
                            className="mt-0.5 size-4 shrink-0 text-[#15803D]"
                            aria-hidden="true"
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </PlateSwitchPanel>
            </ShowcasePreviewFrame>

            <div className="flex items-start gap-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-5 text-xs leading-relaxed text-[#475467]">
              <FileText className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden="true" />
              <span>
                Notice on Scope Accuracy: Digital lessons deliver private study files, structured
                notes, and asynchronous assessments; Arclivo does not claim native real-time video
                conferencing bridges or unverified AI tutors.
              </span>
            </div>
          </div>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="lms" primaryHref={entry.ctaHref} />
    </PageLandmark>
  );
}
