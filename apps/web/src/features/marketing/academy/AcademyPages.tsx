"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import { editorialPhotos } from "@/features/marketing/content/editorial-photos";
import { useMarketingLocale } from "@/features/marketing/localization";
import { EditorialImage } from "@/features/marketing/shared/EditorialImage";
import { ReaderHeader, Contents, PageTurns } from "../reading/Reader";
import { StartPanel } from "../public-pages/Editorial";
import s from "../reading/reading.module.css";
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
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string") : [];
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
    <main className={s.page + " " + s.lessons} id="main-content">
      <StartPanel
        dark
        en={[
          "Arclivo Academy",
          "Learn one task",
          "at a time.",
          "Choose your role and follow a written lesson at your own pace. Your progress stays in this browser.",
        ]}
        hi={[
          "आर्कलिवो अकादमी",
          "एक बार में",
          "एक काम सीखें।",
          "अपनी भूमिका चुनें और लिखित पाठ पढ़ें। आपकी प्रगति इस ब्राउज़र में रहती है।",
        ]}
      >
        <div className={s.progress}>
          <strong>{ACADEMY_TUTORIALS.length} lessons</strong>
          <p>
            {publishedVideosCount
              ? publishedVideosCount + " videos available"
              : "Follow each step in the guide, then try it in the demo."}
          </p>{" "}
          {completedSlugs.length > 0 ? (
            <button
              type="button"
              onClick={resetProgress}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#081B38]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset Progress ({completedSlugs.length}/{ACADEMY_TUTORIALS.length})
            </button>
          ) : null}
        </div>
      </StartPanel>
      <section className="marketing-container">
        {" "}
        <div
          className="mt-8 flex flex-wrap gap-2"
          role="group"
          aria-label="Filter Academy by role path"
        >
          <button
            type="button"
            aria-pressed={selectedRole === "all"}
            onClick={() => setSelectedRole("all")}
            className={cn(
              "cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold",
              selectedRole === "all"
                ? "border-[#081B38] bg-[#081B38] text-white"
                : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38]",
            )}
          >
            All {ACADEMY_TUTORIALS.length} Tutorials
          </button>
          {ACADEMY_ROLE_PATHS.map((rp) => (
            <button
              key={rp.id}
              type="button"
              aria-pressed={selectedRole === rp.id}
              onClick={() => setSelectedRole(rp.id)}
              className={cn(
                "cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold",
                selectedRole === rp.id
                  ? "border-[#1746D1] bg-[#1746D1] text-white"
                  : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#1746D1]",
              )}
            >
              {pick(rp.title)} ({rp.tutorialSlugs.length})
            </button>
          ))}
        </div>
      </section>{" "}
      {/* Curriculum Editorial Index */}
      <section className="marketing-container space-y-10 py-10 lg:py-14">
        {/* Featured Opening Lesson Showcase */}
        <article className="grid overflow-hidden rounded-2xl border border-[#081B38] bg-[#FFFFFF] lg:grid-cols-12">
          <div className="relative bg-[#081B38] lg:col-span-6">
            <EditorialImage
              photo={editorialPhotos[filteredLessons[0]?.thumbnailKey ?? "connected-school-campus"]}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="aspect-[16/10] h-full w-full"
            />
          </div>
          <div className="flex flex-col justify-between space-y-5 p-6 sm:p-8 lg:col-span-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#1746D1]">
                  FEATURED LESSON {filteredLessons[0]?.lessonNumber}
                </span>
                <span className="rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]">
                  {filteredLessons[0]?.hasPublishedVideoFile
                    ? "Video Ready"
                    : "Script & Guide Ready"}
                </span>
              </div>
              <h2 className="marketing-h3 text-[#081B38]">{pick(filteredLessons[0]!.title)}</h2>
              <p className="text-sm leading-relaxed text-[#475467]">
                {pick(filteredLessons[0]!.summary)}
              </p>
            </div>
            <Link
              href={`/academy/${filteredLessons[0]!.slug}`}
              className="inline-flex h-10 w-fit items-center gap-2 rounded-xl bg-[#081B38] px-5 text-xs font-semibold text-white hover:bg-[#1746D1]"
            >
              <span>Start lesson</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Clean Hairline Tutorial Rows */}
        <div className="divide-y divide-[#E4E7EC] rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF]">
          {filteredLessons.map((lesson) => {
            const studied = completedSlugs.includes(lesson.slug);
            return (
              <div
                key={lesson.slug}
                className="grid gap-4 p-5 sm:p-6 md:grid-cols-12 md:items-center"
              >
                <div className="flex items-center gap-2.5 md:col-span-2">
                  <span className="font-mono text-sm font-bold text-[#1746D1]">
                    {lesson.lessonNumber}
                  </span>
                  <span className="rounded-[2px] border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10px] text-[#475467]">
                    {lesson.category}
                  </span>
                </div>

                <div className="space-y-1 md:col-span-7">
                  <Link
                    href={`/academy/${lesson.slug}`}
                    className="marketing-font-display text-base font-semibold text-[#081B38] hover:text-[#1746D1]"
                  >
                    {pick(lesson.title)}
                  </Link>
                  <p className="text-xs text-[#475467]">{pick(lesson.summary)}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs md:col-span-3 md:justify-end">
                  {studied ? (
                    <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F3B24]">
                      <CheckCircle2 className="size-3" /> Studied
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-[#475467]">
                      {lesson.hasPublishedVideoFile ? "Video" : "Written guide"}
                    </span>
                  )}
                  <Link
                    href={`/academy/${lesson.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#1746D1] hover:underline"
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

  const hasVideo = lesson.hasPublishedVideoFile && !!lesson.videoFileName;
  const lessonLink = (item: AcademyTutorialEntry | null) =>
    item ? { title: pick(item.title), slug: item.slug } : null;
  return (
    <main id="main-content" className={s.page}>
      <ReaderHeader
        home={["Academy", "/academy"]}
        title={pick(lesson.title)}
        intro={pick(lesson.summary)}
        photo={editorialPhotos[lesson.thumbnailKey]}
      >
        <p className={s.meta}>
          Lesson {lesson.lessonNumber} · {lesson.category}
          <i />
          {hasVideo ? "Video" : "Written guide"}
        </p>
        <button type="button" onClick={toggleStudied} className={s.textLink} aria-pressed={studied}>
          <CheckCircle2 size={16} aria-hidden />
          {studied ? "Completed" : "Mark as complete"}
        </button>
      </ReaderHeader>
      <div className={"marketing-container " + s.reader}>
        <aside>
          <Contents
            sections={[
              { id: "learn", heading: "What you’ll learn" },
              { id: "practice", heading: "Step by step" },
              { id: "notes", heading: "Lesson notes" },
            ]}
          />
          <nav className={s.related} aria-label="Practice and reference">
            <p>Explore this topic</p>
            <Link href={lesson.relatedModuleHref}>
              Try the demo <ArrowRight size={16} aria-hidden />
            </Link>
            <Link href={lesson.relatedDocsHref}>
              Read the documentation <ArrowRight size={16} aria-hidden />
            </Link>
          </nav>
        </aside>
        <article className={s.prose}>
          {hasVideo && (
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
          )}
          <section id="learn">
            <h2>What you’ll learn</h2>
            <ul>
              {lesson.learningObjectives.map((obj, i) => (
                <li key={i}>{obj}</li>
              ))}
            </ul>
          </section>
          <section id="practice">
            <h2>Step by step</h2>
            <ol>
              {lesson.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>
          <section id="notes">
            <h2>Lesson notes</h2>
            <p>
              {hasVideo
                ? "Read along with the lesson."
                : "The written guide is available now. The video has yet to be recorded."}
            </p>
            <details className={s.policies}>
              <summary>Transcript and recording notes</summary>
              <h3 className="mt-5 mb-3 font-semibold">Narration Transcript Draft</h3>
              <p>{lesson.transcriptDraft}</p>
              <h3 className="mt-5 mb-3 font-semibold">Recording Shot Sequence Plan</h3>
              <ol>
                {lesson.shotList.map((shot) => (
                  <li key={shot.sequence}>
                    <strong>{shot.screenAction}</strong> <code>{shot.routeTarget}</code>
                    <br />
                    {shot.narrationCue}
                  </li>
                ))}
              </ol>
            </details>
          </section>
          <PageTurns base="/academy/" previous={lessonLink(previous)} next={lessonLink(next)} />
        </article>
      </div>
    </main>
  );
}
