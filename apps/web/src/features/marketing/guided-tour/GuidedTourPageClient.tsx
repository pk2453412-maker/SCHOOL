"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
} from "lucide-react";
import { Tabs, More, Photo } from "../homepage/HomeElements";
import { useModalFocus } from "../navigation/useModalFocus";
import s from "./tour.module.css";
import { marketingRoutes } from "@/features/marketing/config/marketing-config";
import { useMarketingLocale } from "@/features/marketing/localization";
import { PlateSwitchPanel } from "@/features/marketing/motion/MarketingMotion";
import { AvailabilityPill } from "@/features/marketing/shared/AvailabilityPill";
import {
  DesktopBrowserMockup,
  MobileDeviceMockup,
  TabletFrameMockup,
} from "@/features/marketing/shared/DeviceMockupFrame";

import { TOUR_AUDIENCE_ROLES, TOUR_CHAPTERS, type TourAudienceRoleId } from "./tour-data";

const chapterPhotos = {
  administration: "school-admissions-desk",
  academics: "principal-evening-review",
  teacher: "teacher-classroom-attendance",
  parent: "parent-school-connection",
  student: "student-evening-study",
  fees: "school-finance-office",
  library: "campus-library-collaboration",
  transport: "school-transport-pickup",
  website: "connected-school-campus",
  mobile: "school-mobile-experience",
} as const;
const shortNames = {
  administration: "Admissions",
  academics: "Academic management",
  teacher: "Teacher workspace",
  parent: "Family updates",
  student: "Student workspace",
  fees: "Fees and accounts",
  library: "School library",
  transport: "Bus routes",
  website: "School website",
  mobile: "Mobile app",
};
export function GuidedTourPageClient() {
  const { pick, t, locale } = useMarketingLocale();
  const [selectedAudience, setSelectedAudience] = useState<TourAudienceRoleId>("all");
  const [chapterIndex, setChapterIndex] = useState(0);
  const [activePinIdx, setActivePinIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeAudienceConfig =
    TOUR_AUDIENCE_ROLES.find((r) => r.id === selectedAudience) ?? TOUR_AUDIENCE_ROLES[0]!;

  const chapters = useMemo(
    () =>
      activeAudienceConfig.chapterIds
        .map((id) => TOUR_CHAPTERS.find((c) => c.id === id))
        .filter((item): item is (typeof TOUR_CHAPTERS)[number] => Boolean(item)),
    [activeAudienceConfig],
  );

  const safeIndex = Math.min(chapterIndex, Math.max(0, chapters.length - 1));
  const current = chapters[safeIndex] ?? TOUR_CHAPTERS[0]!;
  const currentStep = current.interactiveSteps[activePinIdx] ?? current.interactiveSteps[0]!;

  const selectChapter = useCallback((idx: number) => {
    setChapterIndex(idx);
    setActivePinIdx(0);
  }, []);

  const selectAudience = useCallback((audienceId: TourAudienceRoleId) => {
    setSelectedAudience(audienceId);
    setChapterIndex(0);
    setActivePinIdx(0);
  }, []);

  const progressPct = Math.round(((safeIndex + 1) / chapters.length) * 100);

  const renderInteractiveDevicePreview = () => {
    const screenBody = (
      <PlateSwitchPanel
        switchKey={`${current.id}-${activePinIdx}`}
        className="space-y-4 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
          <div>
            <p className="text-xs font-semibold text-[#244769] uppercase">
              {pick(currentStep.pinLabel)}
            </p>
            <h3 className="text-sm font-bold text-[#081B38] sm:text-base">
              {pick(currentStep.headline)}
            </h3>
          </div>
          <span className="rounded-md bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#244769]">
            Step {activePinIdx + 1} / {current.interactiveSteps.length}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[#475467]">{pick(currentStep.note)}</p>

        <div className="space-y-2">
          {currentStep.sampleRows.map((row) => (
            <div
              key={row.label}
              className="flex flex-col gap-1.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-[#081B38]">{row.label}</p>
                <p className="text-xs text-[#475467]">{row.meta}</p>
              </div>
              <span className="w-fit rounded-md border border-[#E4E7EC] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#244769]">
                {row.status}
              </span>
            </div>
          ))}
        </div>
      </PlateSwitchPanel>
    );

    if (current.deviceType === "mobile") {
      return (
        <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-5 sm:p-7">
          <div className="grid gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-5">
              <MobileDeviceMockup
                schoolName="Arclivo Model School"
                subtitle={pick(current.title)}
                platformLabel={
                  current.status === "PREVIEW"
                    ? "Android APK / Safari PWA Preview"
                    : "Verified Parent Access"
                }
              >
                <div className="space-y-2 text-xs">
                  <div className="rounded-lg bg-[#EFF5FF] p-3">
                    <p className="font-semibold text-[#244769]">{pick(currentStep.pinLabel)}</p>
                    <p className="mt-1 font-bold text-[#081B38]">{pick(currentStep.headline)}</p>
                  </div>
                  {currentStep.sampleRows.map((row) => (
                    <div key={row.label} className="rounded-lg border border-[#E4E7EC] p-2.5">
                      <p className="font-semibold text-[#081B38]">{row.label}</p>
                      <p className="text-xs text-[#475467]">{row.meta}</p>
                    </div>
                  ))}
                </div>
              </MobileDeviceMockup>
            </div>
            <div className="rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] md:col-span-7">
              {screenBody}
            </div>
          </div>
        </div>
      );
    }

    if (current.deviceType === "tablet") {
      return (
        <TabletFrameMockup
          title={`Arclivo Demo Academy · ${pick(current.title)}`}
          badgeLabel="Sample data"
        >
          {screenBody}
        </TabletFrameMockup>
      );
    }

    return (
      <DesktopBrowserMockup
        routeTag="Arclivo Demo School"
        workspaceTitle={pick(currentStep.pinLabel)}
        badgeLabel="Sample data"
      >
        {screenBody}
      </DesktopBrowserMockup>
    );
  };

  const root = useRef<HTMLElement>(null);
  const leaveFullscreen = useCallback(() => setIsFullscreen(false), []);
  useModalFocus(root, isFullscreen, leaveFullscreen);
  const hi = locale === "hi";
  const audience = TOUR_AUDIENCE_ROLES.findIndex((item) => item.id === selectedAudience);
  const picture = chapterPhotos[current.id];
  useEffect(() => {
    const selected = root.current?.querySelector<HTMLElement>('nav [aria-current="step"]');
    if (!selected) return;
    const nav = selected.parentElement;
    if (nav && nav.scrollWidth > nav.clientWidth)
      nav.scrollLeft = selected.offsetLeft - nav.offsetLeft;
  }, [safeIndex, selectedAudience]);
  const stepTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= chapters.length) return;
      selectChapter(index);
      const stage = root.current?.querySelector("article");
      if (stage && stage.getBoundingClientRect().top < 0)
        stage.scrollIntoView?.({ block: "start" });
    },
    [chapters.length, selectChapter],
  );
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('[aria-modal="true"]') ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[role=tablist],header"))
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        stepTo(safeIndex + (e.key === "ArrowRight" ? 1 : -1));
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [stepTo, safeIndex]);

  return (
    <main id="main-content" ref={root} className={s.tour} data-expanded={isFullscreen}>
      <section className={s.intro}>
        <div className={"marketing-container " + s.top}>
          <div className={s.tools}>
            <Link href="/product">
              <X size={16} aria-hidden />
              {t("tourExit")}
            </Link>
            <button type="button" onClick={() => selectChapter(0)}>
              <RotateCcw size={16} aria-hidden />
              {t("tourRestart")}
            </button>
            <button
              type="button"
              data-initial-focus
              aria-pressed={isFullscreen}
              onClick={() => setIsFullscreen(!isFullscreen)}
            >
              {isFullscreen ? (
                <Minimize2 size={16} aria-hidden />
              ) : (
                <Maximize2 size={16} aria-hidden />
              )}
              {isFullscreen
                ? hi
                  ? "सामान्य स्क्रीन"
                  : "Exit fullscreen"
                : hi
                  ? "पूरी स्क्रीन"
                  : "Fullscreen"}
            </button>
          </div>
          <div className={s.head}>
            <div>
              <h1 className="marketing-hero-h1-compact">{t("tourTitle")}</h1>
              <p>
                {hi
                  ? "अपनी भूमिका चुनें और हर अध्याय में दिए उदाहरण आज़माएँ।"
                  : "Choose your role, then try each step with sample school records."}
              </p>
            </div>
            <Link className="marketing-action" href={marketingRoutes.bookDemo}>
              {t("navBookDemo")}
              <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
          <Tabs
            title="Filter product tour by school role"
            items={TOUR_AUDIENCE_ROLES.map((role) =>
              role.id === "all" ? (hi ? "सभी अध्याय" : "All chapters") : pick(role.label),
            )}
            value={audience}
            change={(i) => selectAudience(TOUR_AUDIENCE_ROLES[i]!.id)}
          />
        </div>
      </section>
      <div className={"marketing-container " + s.layout}>
        <aside>
          <div className={s.counter}>
            <span>
              {hi ? "अध्याय" : "Chapters"} ({safeIndex + 1}/{chapters.length})
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className={s.progress}>
            <i style={{ width: progressPct + "%" }} />
          </div>
          <nav aria-label="Tour chapters list">
            {chapters.map((chapter, i) => (
              <button
                key={chapter.id}
                type="button"
                aria-current={safeIndex === i ? "step" : undefined}
                onClick={() => stepTo(i)}
              >
                <small>{String(i + 1).padStart(2, "0")}</small>
                {hi ? pick(chapter.title) : shortNames[chapter.id]}
              </button>
            ))}
          </nav>
        </aside>
        <article>
          <div className={s.banner}>
            <Photo name={picture} className={s.cover} />
            <div>
              <AvailabilityPill status={current.status} dark />
              <h2 aria-live="polite" className="marketing-section-h2">
                {pick(current.title)}
              </h2>
            </div>
          </div>
          <div className={s.controls}>
            <button type="button" disabled={safeIndex === 0} onClick={() => stepTo(safeIndex - 1)}>
              <ArrowLeft size={16} aria-hidden />
              {t("tourPrev")}
            </button>
            {safeIndex < chapters.length - 1 ? (
              <button type="button" onClick={() => stepTo(safeIndex + 1)}>
                {t("tourNext")}
                <ArrowRight size={16} aria-hidden />
              </button>
            ) : (
              <Link href={marketingRoutes.bookDemo}>
                {t("navBookDemo")}
                <ArrowRight size={16} aria-hidden />
              </Link>
            )}
          </div>
          <div className={s.body}>
            <Tabs
              title="Interactive tour walkthrough steps"
              items={current.interactiveSteps.map((step) => pick(step.pinLabel))}
              value={activePinIdx}
              change={setActivePinIdx}
            />
            <div role="tabpanel" aria-label={pick(currentStep.pinLabel)}>
              {renderInteractiveDevicePreview()}
            </div>
            <h3>{hi ? "यह कैसे काम करता है" : "How it works"}</h3>
            <p>{pick(current.workflow)}</p>
            <details>
              <summary>{hi ? "और जानकारी" : "See an example and key features"}</summary>
              <p>{pick(current.problem)}</p>
              <ul>
                {current.visualPoints.map((pt) => (
                  <li key={pt.en}>
                    <CheckCircle2 size={17} aria-hidden />
                    {pick(pt)}
                  </li>
                ))}
              </ul>
              <p>{pick(current.outcome)}</p>
            </details>
            <div className={s.links}>
              <More href={current.interactiveRoute}>{pick(current.interactiveLabel)}</More>
              {current.relatedHref !== current.interactiveRoute && (
                <More href={current.relatedHref}>{hi ? "और जानें" : "Product details"}</More>
              )}
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
