"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { BookOpen, FileUp, MessageSquareText } from "lucide-react";
import { cn } from "@arclivo/ui";
import { editorialPhotos } from "../../content/editorial-photos";
import { PlateSwitchPanel } from "../../motion/MarketingMotion";

import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

type PerspectiveId = "teacher" | "student" | "parent";

const perspectiveFlows: Record<
  PerspectiveId,
  {
    label: string;
    role: string;
    headline: string;
    summary: string;
    photoKey: keyof typeof editorialPhotos;
    steps: readonly { label: string; detail: string; badge: string }[];
  }
> = {
  teacher: {
    label: "Teacher Publishes",
    role: "Subject Teacher",
    headline: "Attach lesson notes, set due dates, and review submissions.",
    summary:
      "Teachers assign homework straight to their mapped class sections alongside reference PDFs and structured grading rubrics.",
    photoKey: "connected-classroom",
    steps: [
      {
        label: "Unit 04 · Cell Biology Worksheet",
        detail: "Assigned to Grade IX-B · PDF reference attached",
        badge: "Published",
      },
      {
        label: "Rubric Criteria Attached",
        detail: "Diagram accuracy, labeling, and explanation clarity",
        badge: "Rubric Ready",
      },
      {
        label: "Submission Review Queue",
        detail: "29 / 34 submitted; feedback remarks saved per revision",
        badge: "Grading",
      },
    ],
  },
  student: {
    label: "Student Submits",
    role: "Enrolled Student",
    headline: "Upload worksheets or typed answers without losing earlier attempts.",
    summary:
      "Students track upcoming deadlines per subject, view teacher reference guides, and upload revised submissions while preserving previous files.",
    photoKey: "student-evening-study",
    steps: [
      {
        label: "Due Tomorrow · 05:00 PM",
        detail: "Cell Biology Worksheet visible under Science classroom",
        badge: "Active Task",
      },
      {
        label: "Revision #01 Saved",
        detail: "Uploaded worksheet image via student web or mobile view",
        badge: "Submitted",
      },
      {
        label: "Teacher Feedback View",
        detail: "Reviewed with annotated comment once graded",
        badge: "Reviewed",
      },
    ],
  },
  parent: {
    label: "Parent Follows Along",
    role: "Verified Guardian",
    headline: "See upcoming homework deadlines without searching message groups.",
    summary:
      "Parents monitor assigned coursework, due dates, and submission status for each verified child.",
    photoKey: "parent-school-connection",
    steps: [
      {
        label: "Aarav Sharma · Grade IX-B",
        detail: "1 pending Mathematics sheet · Science submitted",
        badge: "Parent View",
      },
      {
        label: "Clear Deadline Reminder",
        detail: "Official due dates synced directly from classroom",
        badge: "On Schedule",
      },
      {
        label: "No Student Impersonation",
        detail: "Parents inspect progress while students submit own work",
        badge: "Safeguarded",
      },
    ],
  },
};

const faqs = [
  {
    question: "What file formats can teachers and students attach?",
    answer:
      "Teachers can share lesson PDFs, study sheets, and classroom resources in private storage, while students submit worksheet photos, PDFs, or structured text answers depending on the assignment.",
  },
  {
    question: "Are previous homework uploads overwritten when a student resubmits?",
    answer:
      "No. Arclivo preserves submission revisions so teachers can compare updated work against earlier attempts.",
  },
  {
    question: "How does Homework connect with Arclivo LMS?",
    answer:
      "Homework and assignments run inside Arclivo's Learning Management classrooms alongside structured chapter units, reading materials, and server-timed online quizzes.",
  },
] as const;

export function HomeworkAssignmentsPage() {
  const [perspective, setPerspective] = useState<PerspectiveId>("teacher");
  const active = perspectiveFlows[perspective];

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="homework" demo="/book-demo?interest=lms" />
      <div id="explore" className={s.experience} data-page="homework">
        {/* THREE-PERSPECTIVE STORYTELLING SECTION */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Classwork</span>
                <h2 className={s.title}>Follow a piece of homework.</h2>
              </div>

              <div
                role="tablist"
                aria-label="Homework workflow role perspective"
                className="flex flex-wrap gap-2"
              >
                {(["teacher", "student", "parent"] as const).map((id) => {
                  const selected = id === perspective;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setPerspective(id)}
                      className={cn(
                        "cursor-pointer rounded-[8px] border px-4 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-[#1746D1] bg-[#1746D1] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                      )}
                    >
                      {perspectiveFlows[id].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:p-10">
              <PlateSwitchPanel
                switchKey={perspective}
                className="grid gap-8 lg:grid-cols-12 lg:items-center"
              >
                <div className="space-y-5 lg:col-span-6">
                  <span className="inline-block rounded-[4px] bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#1746D1]">
                    {active.role} Perspective
                  </span>
                  <h3 className="marketing-h3 text-[#081B38]">{active.headline}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{active.summary}</p>

                  <ul className="space-y-3 pt-2">
                    {active.steps.map((step) => (
                      <li
                        key={step.label}
                        className="flex items-center justify-between gap-4 rounded-[8px] border border-[#E4E7EC] bg-[#FFFFFF] p-4 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#081B38]">{step.label}</p>
                          <p className="mt-0.5 text-[#475467]">{step.detail}</p>
                        </div>
                        <span className="shrink-0 rounded-[4px] bg-[#EFF5FF] px-2.5 py-1 font-semibold text-[#1746D1]">
                          {step.badge}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-6">
                  <EditorialImage
                    photo={editorialPhotos[active.photoKey]}
                    sizes={editorialImageSizes.half}
                    className="aspect-[16/10]"
                    transition
                  />
                </div>
              </PlateSwitchPanel>
            </div>
          </div>
        </section>

        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: BookOpen,
                  title: "Organized Study Materials",
                  detail: "Keep chapter PDFs and class notes grouped by subject and unit.",
                },
                {
                  icon: FileUp,
                  title: "Revision-Safe Uploads",
                  detail:
                    "Preserve earlier upload versions whenever students submit improved homework.",
                },
                {
                  icon: MessageSquareText,
                  title: "Constructive Teacher Feedback",
                  detail:
                    "Grade with clear rubric criteria and leave written notes per student submission.",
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
          prevLink={{ label: "Timetable Management", href: "/products/timetable" }}
          nextLink={{ label: "Examinations & Report Cards", href: "/products/examinations" }}
          items={[
            {
              category: "Product",
              title: "Learning Management (LMS)",
              summary:
                "Explore lesson units, server-timed quizzes, and moderated classroom discussions.",
              href: "/products/lms",
            },
            {
              category: "Solution",
              title: "For Teachers",
              summary: "Start the day with your timetable, mark attendance, and share assignments.",
              href: "/solutions/teachers",
            },
            {
              category: "Solution",
              title: "For Parents",
              summary: "Review your child's homework due dates and school updates calmly at home.",
              href: "/solutions/parents",
            },
          ]}
        />
      </div>
      <PageClose
        page="homework"
        primaryHref="/book-demo?interest=lms"
        secondaryHref="/products/lms"
        secondaryLabel="Digital classroom"
      />
    </main>
  );
}
