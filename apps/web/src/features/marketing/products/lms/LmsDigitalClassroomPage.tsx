"use client";

import { useState } from "react";
import { BookOpen, CheckCircle2, FileText, UserCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
import { ShowcasePreviewFrame } from "../../shared/ShowcasePreviewFrame";
import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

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
    teacherAction: "Structures curriculum chapters inside Grade 9 Biology and attaches PDF lab guides.",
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
    teacherAction: "Reviews aggregate syllabus completion across sections without intrusive pupil scoring.",
    studentAction: "Reads curated study notes and completes embedded practice comprehension checks.",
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
    teacherAction: "Sets authoritative server due date, grace window, and multi-criterion rubric weightage.",
    studentAction: "Submits typed answers, camera photographs, or PDF worksheets with revision safety.",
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
    teacherAction: "Grades criteria accurately in integer hundredths arithmetic and leaves written guidance.",
    studentAction: "Waits cleanly while teacher moderates feedback before scores release.",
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
    teacherAction: "Publishes remarks cleanly so student and guardian can inspect improvement steps.",
    studentAction: "Reads written remarks and approved quiz explanations safely on desktop or mobile.",
    teacherScreen: {
      badge: "Feedback Published",
      heading: "Cohort Comments & Mastery Notes Recorded",
      lines: [
        "Moderated classroom discussion logs preserve clean history",
        "Synced cleanly when assessment bridge is unlocked",
      ],
    },
    studentScreen: {
      badge: "Verified Feedback",
      heading: "Strong method steps — review Step 3 diagram",
      lines: [
        "Approved score and explanation visible cleanly",
        "Verified guardian sees read-only progress inside Parent Portal",
      ],
    },
  },
];

export function LmsDigitalClassroomPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const HeroHeading = embedded ? "h2" : "h1";
  const [stepIdx, setStepIdx] = useState(0);
  const [perspective, setPerspective] = useState<"Teacher" | "Student">("Teacher");

  const entry = getProductEntry("lms");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeStep = learningJourneySteps[stepIdx] ?? learningJourneySteps[0]!;
  const screenView =
    perspective === "Teacher" ? activeStep.teacherScreen : activeStep.studentScreen;

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className="min-h-screen bg-[#F5F3EE]">
      {/* THE DIGITAL CLASSROOM MAGAZINE HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Educate", href: "/product" },
              { label: "Learning Management" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <EditorialReveal className="space-y-6 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#15803D] uppercase">
                  The Digital Classroom
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>

              <HeroHeading className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Learning doesn&apos;t end{" "}
                <span className="marketing-serif-emphasis text-[#15803D]">
                  when the bell rings.
                </span>
              </HeroHeading>

              <p className="max-w-xl text-base leading-relaxed text-[#565D69] sm:text-lg">
                Connect classroom syllabi, private worksheets, revisioned homework, and server-timed online assessments in a calm digital notebook shared safely among teachers and learners.
              </p>

              <div className="grid gap-4 border-t border-[#DCDCD5] pt-6 text-xs sm:grid-cols-3">
                <div>
                  <span className="font-mono text-[#15803D] font-semibold">01 · PRIVATE</span>
                  <p className="mt-1 font-semibold text-[#161B22]">Authenticated Study Materials</p>
                </div>
                <div>
                  <span className="font-mono text-[#15803D] font-semibold">02 · REVISIONED</span>
                  <p className="mt-1 font-semibold text-[#161B22]">Assignment Submission Audit</p>
                </div>
                <div>
                  <span className="font-mono text-[#15803D] font-semibold">03 · TIMED</span>
                  <p className="mt-1 font-semibold text-[#161B22]">Server-Held Quiz Deadlines</p>
                </div>
              </div>
            </EditorialReveal>

            {/* Tactile Notebook Architecture Scene */}
            <EditorialReveal delay={0.08} className="lg:col-span-6">
              <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 sm:p-8 space-y-5 shadow-xs relative">
                <div className="border-b border-[#DCDCD5] pb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#565D69]">
                  <span>DIGITAL CLASSROOM NOTEBOOK · SAMPLE SHEET</span>
                  <span className="rounded-[2px] bg-[#BCE6CB] px-2 py-0.5 text-[#0F3B24] font-semibold">
                    Botanical Mint
                  </span>
                </div>
                <div className="border-l-2 border-[#15803D] pl-5 space-y-3 py-2">
                  <p className="font-mono text-xs text-[#15803D]">CLASSROOM · GRADE 9 SCIENCE</p>
                  <p className="marketing-editorial-quote text-2xl sm:text-3xl text-[#161B22]">
                    “Structured lessons stay clear long after the classroom bell.”
                  </p>
                  <p className="text-sm text-[#565D69]">
                    Materials, homework deadlines, rubric weights, and timed objective quizzes trace directly to active academic subject mappings.
                  </p>
                </div>
              </div>
              {!embedded && (
                <EditorialImage
                  photo={editorialPhotos["digital-learning-library"]}
                  sizes={editorialImageSizes.half}
                  className="mt-4 aspect-[3/2] sm:aspect-video"
                  imageClassName="object-[center_44%]"
                />
              )}
            </EditorialReveal>
          </div>
        </div>
      </section>

      {/* Interactive 5-Step Teacher/Student Learning Journey */}
      <section id="homework" className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container py-18 lg:py-24 space-y-10">
          <EditorialReveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between border-b border-[#DCDCD5] pb-8">
            <div className="space-y-2">
              <span className="font-mono text-xs font-semibold text-[#15803D] uppercase">
                Five-Step Learning Sequence
              </span>
              <h2 className="marketing-section-h2 text-[#161B22]">
                Step through both sides of a single assignment.
              </h2>
            </div>

            {/* Perspective Toggle */}
            <div
              className="inline-flex w-fit rounded-[3px] border border-[#161B22] bg-[#F5F3EE] p-1"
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
                    "rounded-[2px] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
                    perspective === role
                      ? "bg-[#15803D] text-white"
                      : "text-[#161B22] hover:bg-[#FFFFFF]",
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
                  "flex flex-col items-start rounded-[3px] border p-4 text-left transition-colors cursor-pointer",
                  idx === stepIdx
                    ? "border-[#161B22] bg-[#161B22] text-white shadow-xs"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#15803D]",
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
                <span className="mt-1 marketing-font-display text-sm font-semibold">{st.title}</span>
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
                  <h3 className="marketing-h3 text-[#161B22]">{screenView.heading}</h3>
                  <p className="text-sm leading-relaxed text-[#565D69]">
                    {perspective === "Teacher" ? activeStep.teacherAction : activeStep.studentAction}
                  </p>
                </div>

                <div className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-5 lg:col-span-7 space-y-3">
                  <p className="font-mono text-[10px] font-semibold text-[#565D69] uppercase">
                    System Guarantees in This Stage
                  </p>
                  <ul className="space-y-2.5">
                    {screenView.lines.map((line) => (
                      <li key={line} className="flex items-start gap-2.5 text-sm text-[#161B22]">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </PlateSwitchPanel>
          </ShowcasePreviewFrame>

          <div className="rounded-[3px] border border-[#DCDCD5] bg-[#F9F8F4] p-5 flex items-start gap-3 text-xs leading-relaxed text-[#565D69]">
            <FileText className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden="true" />
            <span>
              Notice on Scope Accuracy: Digital lessons deliver private study files, structured notes, and asynchronous assessments; Arclivo does not claim native real-time video conferencing bridges or unverified AI tutors.
            </span>
          </div>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Digital Classrooms"
        title="Organize structured lessons, homework, and quizzes in one workflow."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
        accentHex="#15803D"
      />
    </PageLandmark>
  );
}
