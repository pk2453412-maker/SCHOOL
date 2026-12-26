"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

type AttendanceState = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" | "UNMARKED";

interface FictionalStudentRow {
  id: string;
  roll: string;
  name: string;
  defaultStatus: AttendanceState;
}

const initialRoster: readonly FictionalStudentRow[] = [
  { id: "s1", roll: "01", name: "Aarav Verma (Sample)", defaultStatus: "PRESENT" },
  { id: "s2", roll: "02", name: "Diya Nair (Sample)", defaultStatus: "PRESENT" },
  { id: "s3", roll: "03", name: "Kabir Singh (Sample)", defaultStatus: "ABSENT" },
  { id: "s4", roll: "04", name: "Meera Joshi (Sample)", defaultStatus: "LATE" },
  { id: "s5", roll: "05", name: "Rohan Das (Sample)", defaultStatus: "EXCUSED" },
  { id: "s6", roll: "06", name: "Tara Mehta (Sample)", defaultStatus: "UNMARKED" },
];

const timelineStages = [
  {
    time: "07:45 AM",
    label: "Morning Session",
    note: "Institutional campus calendar confirms regular instructional day (non-holiday).",
  },
  {
    time: "08:15 AM",
    label: "Classroom Attendance",
    note: "Class teachers submit homeroom registers inside their active assigned sections.",
  },
  {
    time: "09:00 AM",
    label: "Staff Attendance",
    note: "Approved employee leaves automatically alert academic coordinators for cover planning.",
  },
  {
    time: "10:30 AM",
    label: "Attendance Corrections",
    note: "Late updates preserve timestamped audit trails without wiping original marks.",
  },
  {
    time: "02:30 PM",
    label: "Daily Summaries",
    note: "Unmarked registers remain flagged for follow-up rather than distorting absence rates.",
  },
  {
    time: "04:00 PM",
    label: "Parent Information",
    note: "Verified guardians inspect clear day-by-day calendars inside their family portal.",
  },
] as const;

export function AttendanceTimelinePage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const [statuses, setStatuses] = useState<Record<string, AttendanceState>>(() =>
    Object.fromEntries(initialRoster.map((row) => [row.id, row.defaultStatus])),
  );
  const [activeStageIdx, setActiveStageIdx] = useState(1);

  const entry = getProductEntry("attendance");
  const related = getRelatedProductEntries(entry.relatedIds);
  const stage = timelineStages[activeStageIdx] ?? timelineStages[0]!;

  const counts = useMemo(() => {
    const summary = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0, UNMARKED: 0 };
    for (const student of initialRoster) {
      const state = statuses[student.id] ?? "UNMARKED";
      summary[state] += 1;
    }
    return summary;
  }, [statuses]);

  function resetRoster() {
    setStatuses(Object.fromEntries(initialRoster.map((row) => [row.id, row.defaultStatus])));
  }

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className={s.page}>
      {!embedded && <PageCover page="attendance" />}
      <div id={embedded ? undefined : "explore"} className={s.experience} data-page="attendance">
        <section className={s.demo}>
          <div className="marketing-container">
            <div className={s.intro}>
              <p className={s.eyebrow}>A day in class</p>
              <h2 className={s.title}>From roll call to the daily summary.</h2>
              <p>Select a time in the school day to see how a class register changes.</p>
            </div>
            <div className={s.previewFrame} data-dark={false}>
              <div className="space-y-6">
                <div
                  role="tablist"
                  aria-label="Daily attendance timeline stages"
                  className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6"
                >
                  {timelineStages.map((item, idx) => {
                    const selected = idx === activeStageIdx;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveStageIdx(idx)}
                        className={cn(
                          "flex cursor-pointer flex-col items-start rounded-lg border p-4 text-left transition-colors",
                          selected
                            ? "border-[#C2410C] bg-[#C2410C] text-white shadow-xs"
                            : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#C2410C]",
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono text-[10px]",
                            selected ? "text-[#FFEDD5]" : "text-[#C2410C]",
                          )}
                        >
                          {item.time}
                        </span>
                        <span className="marketing-font-display mt-1 text-sm font-semibold">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Balanced Timeline Stage Plate + Classroom Photograph */}
                <div className={cn("grid gap-6", !embedded && "lg:grid-cols-12 lg:items-center")}>
                  <div
                    className={cn(
                      "rounded-2xl border border-[#081B38] bg-[#F8FAFC] p-6 shadow-2xs sm:p-8",
                      !embedded ? "lg:col-span-6" : "col-span-full",
                    )}
                  >
                    <PlateSwitchPanel switchKey={stage.label} className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
                        <span className="font-mono text-xs font-semibold text-[#C2410C]">
                          {stage.time} · {stage.label}
                        </span>
                        <span className="rounded-[2px] border border-[#E4E7EC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] text-[#475467]">
                          Fictional Timeline Story
                        </span>
                      </div>
                      <p className="marketing-font-display text-xl font-semibold text-[#081B38]">
                        {stage.note}
                      </p>
                      <p className="text-xs leading-relaxed text-[#475467]">
                        Timestamped submission windows distinguish homeroom confirmation from
                        unsubmitted sections, protecting institutional accuracy for teachers and
                        families alike.
                      </p>
                    </PlateSwitchPanel>
                  </div>

                  {!embedded && (
                    <div className="lg:col-span-6">
                      <EditorialImage
                        photo={editorialPhotos["teacher-classroom-attendance"]}
                        sizes={editorialImageSizes.half}
                        className="aspect-[16/10] w-full"
                        imageClassName="object-[center_38%]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Fictional Homeroom Register Sandbox */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <EditorialReveal className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <span className="font-mono text-xs font-semibold text-[#C2410C] uppercase">
                  Interactive Register State Integrity
                </span>
                <h2 className="marketing-h3 text-[#081B38]">Try marking the class register.</h2>
              </div>

              <button
                type="button"
                onClick={resetRoster}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#081B38] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#081B38] transition-colors hover:bg-[#081B38] hover:text-white"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Reset Sample Roster</span>
              </button>
            </div>

            {/* Live Summary Counts Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(
                [
                  {
                    key: "PRESENT",
                    label: "Present",
                    tone: "bg-[#BCE6CB]/55 border-[#15803D] text-[#0F3B24]",
                  },
                  {
                    key: "ABSENT",
                    label: "Confirmed Absent",
                    tone: "bg-[#FEE2E2] border-[#B91C1C] text-[#7F1D1D]",
                  },
                  {
                    key: "LATE",
                    label: "Late Arrival",
                    tone: "bg-[#FFEDD5] border-[#C2410C] text-[#7C2D12]",
                  },
                  {
                    key: "EXCUSED",
                    label: "Excused / Leave",
                    tone: "bg-[#EFF5FF] border-[#1746D1] text-[#1E3A8A]",
                  },
                  {
                    key: "UNMARKED",
                    label: "Unmarked (Not Absent)",
                    tone: "bg-[#FFFFFF] border-[#081B38] text-[#081B38]",
                  },
                ] as const
              ).map((tile) => (
                <div key={tile.key} className={`rounded-lg border p-4 ${tile.tone}`}>
                  <p className="font-mono text-[10px] uppercase">{tile.label}</p>
                  <p className="marketing-font-display mt-1 text-2xl font-bold tabular-nums">
                    {counts[tile.key]}
                  </p>
                </div>
              ))}
            </div>

            {/* Interactive Student Rows */}
            <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#081B38] bg-[#FFFFFF] shadow-2xs">
              {initialRoster.map((student) => {
                const current = statuses[student.id] ?? "UNMARKED";
                return (
                  <div
                    key={student.id}
                    className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-[#475467]">{student.roll}</span>
                      <span className="text-sm font-semibold text-[#081B38]">{student.name}</span>
                    </div>

                    <div
                      className="flex flex-wrap gap-1.5"
                      role="group"
                      aria-label={`Attendance status for ${student.name}`}
                    >
                      {(["PRESENT", "ABSENT", "LATE", "EXCUSED", "UNMARKED"] as const).map(
                        (opt) => (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={current === opt}
                            onClick={() => setStatuses((prev) => ({ ...prev, [student.id]: opt }))}
                            className={cn(
                              "cursor-pointer rounded-[2px] border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors",
                              current === opt
                                ? "border-[#081B38] bg-[#081B38] text-white"
                                : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#C2410C]",
                            )}
                          >
                            {opt}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-[#475467]">
              Notice: Registers accept authorized teacher updates and correction logs inside the web
              ERP and school portal without claiming facial recognition, biometric hardware, or
              continuous child GPS tracking.
            </p>
          </EditorialReveal>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="attendance" primaryHref={entry.ctaHref} />
    </PageLandmark>
  );
}
