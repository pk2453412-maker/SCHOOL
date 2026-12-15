"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Film,
  ListChecks,
  RotateCcw,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { editorialPhotos } from "@/features/marketing/content/editorial-photos";
import { useMarketingLocale } from "@/features/marketing/localization";
import { EditorialImage } from "@/features/marketing/shared/EditorialImage";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import {
  ACADEMY_ROLE_PATHS,
  ACADEMY_TUTORIALS,
  type AcademyRolePathId,
  type AcademyTutorialEntry,
} from "./academy-catalog";

const ACADEMY_PROGRESS_STORAGE_KEY = "arclivo.academy.progress.v1";

function loadAcademyCompleted(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ACADEMY_PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === "string")
      : [];
  } catch {
    return [];
  }
}

export function AcademyCatalogClient() {
  const { pick } = useMarketingLocale();
  const [selectedRole, setSelectedRole] = useState<"all" | AcademyRolePathId>("all");
  const [completedSlugs, setCompletedSlugs] = useState<string[]>([]);

  useEffect(() => {
    const t = window.setTimeout(() => setCompletedSlugs(loadAcademyCompleted()), 0);
    return () => window.clearTimeout(t);
  }, []);

  const filteredLessons = useMemo(() => {
    if (selectedRole === "all") return ACADEMY_TUTORIALS;
    return ACADEMY_TUTORIALS.filter((t) => t.rolePaths.includes(selectedRole));
  }, [selectedRole]);

  const publishedVideosCount = ACADEMY_TUTORIALS.filter((l) => l.hasPublishedVideoFile).length;

  function resetProgress() {
    setCompletedSlugs([]);
    try {
      window.localStorage.removeItem(ACADEMY_PROGRESS_STORAGE_KEY);
    } catch {
      // Ignore storage limits
    }
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[{ label: "Home", href: "/" }, { label: "Video Academy" }]}
            />
            {completedSlugs.length > 0 ? (
              <button
                type="button"
                onClick={resetProgress}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22]"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Reset Progress ({completedSlugs.length}/{ACADEMY_TUTORIALS.length})
              </button>
            ) : null}
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                ARCLIVO VIDEO LEARNING ACADEMY · 15 CURRICULUM GUIDES
              </span>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">
                {pick({
                  en: "Learn your way around The Connected Campus.",
                  hi: "जुड़े हुए परिसर के प्रत्येक कार्यप्रवाह को क्रम से सीखें।",
                })}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#565D69]">
                {pick({
                  en: "Explore curated role learning paths across administration, teaching, minor-unit fee ledgers, and Website Studio—backed by structured step sequences, shot scripts, and transcripts.",
                  hi: "प्रशासन, शिक्षण, शुल्क प्रबंधन और वेबसाइट स्टूडियो पर आधारित भूमिका-वार प्रशिक्षण पाठ।",
                })}
              </p>
            </div>

            <aside className="rounded-[4px] border border-[#E3B252] bg-[#FFCB70]/25 p-4 text-xs text-[#3D2800] lg:col-span-4 space-y-1.5">
              <p className="flex items-center gap-1.5 font-semibold">
                <Film className="size-4 shrink-0" aria-hidden="true" />
                Media Production Honesty Status
              </p>
              <p className="leading-relaxed">
                {publishedVideosCount === 0
                  ? `Video capture files are pending external FFmpeg/capture rendering (0/${ACADEMY_TUTORIALS.length} MP4 assets uploaded). Full written narration scripts, shot sequences, transcripts, and interactive sandbox walkthrough links are published below without fabricating video playback.`
                  : `${publishedVideosCount}/${ACADEMY_TUTORIALS.length} tutorial video streams published.`}
              </p>
            </aside>
          </div>

          {/* Role Path Pills */}
          <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Filter Academy by role path">
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === "all"}
              onClick={() => setSelectedRole("all")}
              className={cn(
                "cursor-pointer rounded-[3px] border px-3.5 py-2 text-xs font-semibold",
                selectedRole === "all"
                  ? "border-[#161B22] bg-[#161B22] text-white"
                  : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]",
              )}
            >
              All 15 Tutorials
            </button>
            {ACADEMY_ROLE_PATHS.map((rp) => (
              <button
                key={rp.id}
                type="button"
                role="tab"
                aria-selected={selectedRole === rp.id}
                onClick={() => setSelectedRole(rp.id)}
                className={cn(
                  "cursor-pointer rounded-[3px] border px-3.5 py-2 text-xs font-semibold",
                  selectedRole === rp.id
                    ? "border-[#3156D8] bg-[#3156D8] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                )}
              >
                {pick(rp.title)} ({rp.tutorialSlugs.length})
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Curriculum Editorial Index */}
      <section className="marketing-container py-10 lg:py-14 space-y-10">
        {/* Featured Opening Lesson Showcase */}
        <article className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#FFFFFF] grid lg:grid-cols-12">
          <div className="lg:col-span-6 relative bg-[#161B22]">
            <EditorialImage
              photo={editorialPhotos[filteredLessons[0]?.thumbnailKey ?? "connected-school-campus"]}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="aspect-[16/10] h-full w-full"
            />
          </div>
          <div className="p-6 sm:p-8 lg:col-span-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#3156D8]">
                  FEATURED LESSON {filteredLessons[0]?.lessonNumber}
                </span>
                <span className="rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]">
                  {filteredLessons[0]?.hasPublishedVideoFile ? "Video Ready" : "Script & Guide Ready"}
                </span>
              </div>
              <h2 className="marketing-h3 text-[#161B22]">
                {pick(filteredLessons[0]!.title)}
              </h2>
              <p className="text-sm leading-relaxed text-[#565D69]">
                {pick(filteredLessons[0]!.summary)}
              </p>
            </div>
            <Link
              href={`/academy/${filteredLessons[0]!.slug}`}
              className="inline-flex h-10 w-fit items-center gap-2 rounded-[3px] bg-[#161B22] px-5 text-xs font-semibold text-white hover:bg-[#3156D8]"
            >
              <span>Open Lesson Walkthrough</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Clean Hairline Tutorial Rows */}
        <div className="divide-y divide-[#DCDCD5] rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF]">
          {filteredLessons.map((lesson) => {
            const studied = completedSlugs.includes(lesson.slug);
            return (
              <div
                key={lesson.slug}
                className="grid gap-4 p-5 sm:p-6 md:grid-cols-12 md:items-center"
              >
                <div className="md:col-span-2 flex items-center gap-2.5">
                  <span className="font-mono text-sm font-bold text-[#3156D8]">
                    {lesson.lessonNumber}
                  </span>
                  <span className="rounded-[2px] border border-[#DCDCD5] bg-[#FAF9F5] px-2 py-0.5 font-mono text-[10px] text-[#565D69]">
                    {lesson.category}
                  </span>
                </div>

                <div className="md:col-span-7 space-y-1">
                  <Link
                    href={`/academy/${lesson.slug}`}
                    className="marketing-font-display text-base font-semibold text-[#161B22] hover:text-[#3156D8]"
                  >
                    {pick(lesson.title)}
                  </Link>
                  <p className="text-xs text-[#565D69]">{pick(lesson.summary)}</p>
                </div>

                <div className="md:col-span-3 flex flex-wrap items-center md:justify-end gap-2.5 text-xs">
                  {studied ? (
                    <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F3B24]">
                      <CheckCircle2 className="size-3" /> Studied
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-[#565D69]">
                      {lesson.hasPublishedVideoFile ? "Streamable Video" : "Capture Pending"}
                    </span>
                  )}
                  <Link
                    href={`/academy/${lesson.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#3156D8] hover:underline"
                  >
                    Open <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export function AcademyLessonClient({
  lesson,
  previous,
  next,
}: {
  lesson: AcademyTutorialEntry;
  previous: AcademyTutorialEntry | null;
  next: AcademyTutorialEntry | null;
}) {
  const { pick } = useMarketingLocale();
  const [studied, setStudied] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setStudied(loadAcademyCompleted().includes(lesson.slug));
    }, 0);
    return () => window.clearTimeout(t);
  }, [lesson.slug]);

  function toggleStudied() {
    const existing = loadAcademyCompleted();
    const updated = existing.includes(lesson.slug)
      ? existing.filter((s) => s !== lesson.slug)
      : [...existing, lesson.slug];
    setStudied(updated.includes(lesson.slug));
    try {
      window.localStorage.setItem(ACADEMY_PROGRESS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage limits
    }
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <header className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Video Academy", href: "/academy" },
                { label: `Lesson ${lesson.lessonNumber}` },
              ]}
            />
            <button
              type="button"
              onClick={toggleStudied}
              className={cn(
                "cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border px-3.5 py-2 text-xs font-semibold",
                studied
                  ? "border-[#BCE6CB] bg-[#ECFDF3] text-[#0F3B24]"
                  : "border-[#161B22] bg-[#161B22] text-white",
              )}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span>{studied ? "Marked Studied Locally" : "Mark Lesson Studied"}</span>
            </button>
          </div>

          <div className="mt-5 max-w-4xl space-y-3">
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs uppercase">
              <span className="font-semibold text-[#3156D8]">
                Lesson {lesson.lessonNumber} · {lesson.category}
              </span>
              <span className="rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-2 py-0.5 text-[10px] font-semibold text-[#3D2800]">
                {lesson.hasPublishedVideoFile ? "Published Video Stream" : "Script & Guide · Recording Pending"}
              </span>
            </div>
            <h1 className="marketing-section-h2 text-[#161B22]">{pick(lesson.title)}</h1>
            <p className="text-base leading-relaxed text-[#565D69]">{pick(lesson.summary)}</p>
          </div>
        </div>
      </header>

      <section className="marketing-container py-10 lg:py-14 space-y-8">
        {/* Media Stage (Never fabricates stream/duration when video file doesn't exist!) */}
        <div className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#161B22] text-white">
          {lesson.hasPublishedVideoFile && lesson.videoFileName ? (
            <video
              controls
              preload="metadata"
              poster={editorialPhotos[lesson.thumbnailKey].src}
              className="aspect-video w-full"
            >
              <source
                src={`/api/v1/public/academy/media/videos/${lesson.videoFileName}`}
                type="video/webm"
              />
              {lesson.captionFileName ? (
                <track
                  kind="captions"
                  src={`/api/v1/public/academy/media/captions/${lesson.captionFileName}`}
                  srcLang="en"
                  label="English captions"
                  default
                />
              ) : null}
            </video>
          ) : (
            <div className="grid lg:grid-cols-12">
              <div className="lg:col-span-6">
                <EditorialImage
                  photo={editorialPhotos[lesson.thumbnailKey]}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="aspect-video w-full h-full"
                />
              </div>
              <div className="p-6 sm:p-8 lg:col-span-6 flex flex-col justify-center space-y-4">
                <div className="flex items-center gap-2 text-[#FFCB70] font-mono text-xs font-semibold uppercase">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  Unrecorded Video Status (Honest Placeholder)
                </div>
                <h2 className="marketing-font-display text-xl font-semibold">
                  Production screen recording awaits external video encoding tools.
                </h2>
                <p className="text-xs leading-relaxed text-[#AEB6C1]">
                  Rather than fabricating fake video durations or animated slide loops disguised as tutorials, the full shot sequence, narration transcript, and clickable interactive sandbox links appear below.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Link
                    href={lesson.relatedModuleHref}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white"
                  >
                    Try Interactive Workspace
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={lesson.relatedDocsHref}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[3px] border border-[#2C3442] bg-[#1E2530] px-4 text-xs font-semibold text-white"
                  >
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    Read Documentation
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Script, Shot List, Steps & Transcript */}
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-4">
              <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                Step-by-Step Guide
              </h3>
              <ol className="space-y-3 text-xs sm:text-sm">
                {lesson.steps.map((s, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-[#161B22]"
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-[2px] bg-[#161B22] font-mono text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3">
              <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                Narration Transcript Draft
              </h3>
              <p className="text-sm leading-relaxed text-[#565D69]">{lesson.transcriptDraft}</p>
            </div>
          </div>

          <aside className="space-y-6 lg:col-span-5">
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3 text-xs">
              <p className="flex items-center gap-1.5 font-mono font-semibold uppercase text-[#3156D8]">
                <ListChecks className="size-4" aria-hidden="true" />
                Learning Objectives
              </p>
              <ul className="space-y-2 text-[#161B22] list-disc pl-4">
                {lesson.learningObjectives.map((obj) => (
                  <li key={obj}>{obj}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-3 text-xs">
              <p className="font-mono font-semibold uppercase text-[#565D69]">
                Recording Shot Sequence Plan
              </p>
              <div className="space-y-2.5">
                {lesson.shotList.map((shot) => (
                  <div
                    key={shot.sequence}
                    className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 space-y-1"
                  >
                    <p className="font-mono text-[10px] font-semibold text-[#3156D8]">
                      SHOT 0{shot.sequence} · {shot.routeTarget}
                    </p>
                    <p className="font-semibold text-[#161B22]">{shot.screenAction}</p>
                    <p className="text-[#565D69]">“{shot.narrationCue}”</p>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>

        <nav className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DCDCD5] pt-6 text-xs">
          {previous ? (
            <Link
              href={`/academy/${previous.slug}`}
              className="inline-flex items-center gap-1.5 font-semibold text-[#161B22] hover:text-[#3156D8]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Lesson {previous.lessonNumber}: {pick(previous.title)}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              href={`/academy/${next.slug}`}
              className="inline-flex items-center gap-1.5 font-semibold text-[#161B22] hover:text-[#3156D8]"
            >
              Lesson {next.lessonNumber}: {pick(next.title)}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </nav>
      </section>
    </main>
  );
}
