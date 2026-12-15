"use client";

import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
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
  { time: "07:45 AM", label: "Morning Session", note: "Institutional campus calendar confirms regular instructional day (non-holiday)." },
  { time: "08:15 AM", label: "Classroom Attendance", note: "Class teachers submit homeroom registers inside their active assigned sections." },
  { time: "09:00 AM", label: "Staff Attendance", note: "Approved employee leaves automatically alert academic coordinators for cover planning." },
  { time: "10:30 AM", label: "Attendance Corrections", note: "Late updates preserve timestamped audit trails without wiping original marks." },
  { time: "02:30 PM", label: "Daily Summaries", note: "Unmarked registers remain flagged for follow-up rather than distorting absence rates." },
  { time: "04:00 PM", label: "Parent Information", note: "Verified guardians inspect clear day-by-day calendars inside their family portal." },
] as const;

export function AttendanceTimelinePage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const HeroHeading = embedded ? "h2" : "h1";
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
    <PageLandmark id={embedded ? undefined : "main-content"} className="min-h-screen bg-[#F5F3EE]">
      {/* TIMELINE-DRIVEN HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-20">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Manage", href: "/product" },
              { label: "Attendance & Leave" },
            ]}
          />

          <EditorialReveal className="max-w-4xl space-y-5 mb-12">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#C2410C] uppercase">
                Every School Day, Accounted For
              </span>
              <AvailabilityPill status={entry.availability} />
            </div>

            <HeroHeading className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
              Know how your school day{" "}
              <span className="marketing-serif-emphasis text-[#C2410C]">
                is unfolding.
              </span>
            </HeroHeading>

            <p className="max-w-2xl marketing-lead">
              Daily registers connect students, teachers, coordinators, and parents cleanly while maintaining an essential academic invariant: unmarked registers are never falsified as confirmed absences.
            </p>
          </EditorialReveal>

          {/* 6-Stage Horizontal Timeline */}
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
                      "flex flex-col items-start rounded-[3px] border p-4 text-left transition-colors cursor-pointer",
                      selected
                        ? "border-[#C2410C] bg-[#C2410C] text-white shadow-xs"
                        : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#C2410C]",
                    )}
                  >
                    <span className={cn("font-mono text-[10px]", selected ? "text-[#FFEDD5]" : "text-[#C2410C]")}>
                      {item.time}
                    </span>
                    <span className="mt-1 marketing-font-display text-sm font-semibold">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Balanced Timeline Stage Plate + Classroom Photograph */}
            <div className={cn("grid gap-6", !embedded && "lg:grid-cols-12 lg:items-center")}>
              <div className={cn("rounded-[4px] border border-[#161B22] bg-[#F5F3EE] p-6 sm:p-8 shadow-2xs", !embedded ? "lg:col-span-6" : "col-span-full")}>
                <PlateSwitchPanel switchKey={stage.label} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
                    <span className="font-mono text-xs font-semibold text-[#C2410C]">
                      {stage.time} · {stage.label}
                    </span>
                    <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10px] text-[#565D69]">
                      Fictional Timeline Story
                    </span>
                  </div>
                  <p className="marketing-font-display text-xl font-semibold text-[#161B22]">
                    {stage.note}
                  </p>
                  <p className="text-xs leading-relaxed text-[#565D69]">
                    Timestamped submission windows distinguish homeroom confirmation from unsubmitted sections, protecting institutional accuracy for teachers and families alike.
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
      </section>

      {/* Interactive Fictional Homeroom Register Sandbox */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="font-mono text-xs font-semibold text-[#C2410C] uppercase">
                Interactive Register State Integrity
              </span>
              <h2 className="marketing-h3 text-[#161B22]">
                Test explicit register transitions across sample records.
              </h2>
            </div>

            <button
              type="button"
              onClick={resetRoster}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset Sample Roster</span>
            </button>
          </div>

          {/* Live Summary Counts Strip */}
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
            {(
              [
                { key: "PRESENT", label: "Present", tone: "bg-[#BCE6CB]/55 border-[#15803D] text-[#0F3B24]" },
                { key: "ABSENT", label: "Confirmed Absent", tone: "bg-[#FEE2E2] border-[#B91C1C] text-[#7F1D1D]" },
                { key: "LATE", label: "Late Arrival", tone: "bg-[#FFEDD5] border-[#C2410C] text-[#7C2D12]" },
                { key: "EXCUSED", label: "Excused / Leave", tone: "bg-[#E8EEFF] border-[#3156D8] text-[#1E3A8A]" },
                { key: "UNMARKED", label: "Unmarked (Not Absent)", tone: "bg-[#FFFFFF] border-[#161B22] text-[#161B22]" },
              ] as const
            ).map((tile) => (
              <div key={tile.key} className={`rounded-[3px] border p-4 ${tile.tone}`}>
                <p className="font-mono text-[10px] uppercase">{tile.label}</p>
                <p className="mt-1 marketing-font-display text-2xl font-bold tabular-nums">
                  {counts[tile.key]}
                </p>
              </div>
            ))}
          </div>

          {/* Interactive Student Rows */}
          <div className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#FFFFFF] divide-y divide-[#DCDCD5] shadow-2xs">
            {initialRoster.map((student) => {
              const current = statuses[student.id] ?? "UNMARKED";
              return (
                <div
                  key={student.id}
                  className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-[#565D69]">{student.roll}</span>
                    <span className="text-sm font-semibold text-[#161B22]">{student.name}</span>
                  </div>

                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={`Attendance status for ${student.name}`}
                  >
                    {(["PRESENT", "ABSENT", "LATE", "EXCUSED", "UNMARKED"] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={current === opt}
                        onClick={() => setStatuses((prev) => ({ ...prev, [student.id]: opt }))}
                        className={cn(
                          "rounded-[2px] border px-2.5 py-1.5 font-mono text-[11px] font-medium cursor-pointer transition-colors",
                          current === opt
                            ? "border-[#161B22] bg-[#161B22] text-white"
                            : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#C2410C]",
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#565D69]">
            Notice: Registers accept authorized teacher updates and correction logs cleanly inside the web ERP and school portal without claiming facial recognition, biometric hardware, or continuous child GPS tracking.
          </p>
        </EditorialReveal>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Attendance Operations"
        title="Keep daily classroom attendance clear for teachers and guardians."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
        accentHex="#C2410C"
      />
    </PageLandmark>
  );
}
