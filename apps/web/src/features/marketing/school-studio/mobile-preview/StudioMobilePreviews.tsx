"use client";

import { useMemo } from "react";
import {
  Bell,
  BookOpen,
  CalendarCheck,
  Home,
  Lock,
  PlusSquare,
  Share,
  Shield,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { buildApplicationPreviews } from "@arclivo/app-generator/services";
import { pickAccessibleForeground } from "@arclivo/website-builder";
import { STUDIO_CREST_PRESETS, type SchoolStudioConfig } from "../schemas/studio-config";

export const MOBILE_STUDIO_SCREENS = [
  { id: "splash", label: "Splash Screen" },
  { id: "login", label: "School Login" },
  { id: "student", label: "Student Dashboard" },
  { id: "parent", label: "Parent Dashboard" },
  { id: "teacher", label: "Teacher Workspace" },
  { id: "attendance", label: "Attendance" },
  { id: "homework", label: "Homework" },
  { id: "fees", label: "Fee Information" },
  { id: "announcements", label: "Announcements" },
  { id: "results", label: "Published Results" },
] as const;

export type MobileStudioScreenId = (typeof MOBILE_STUDIO_SCREENS)[number]["id"];

export function renderSchoolCrestIcon(
  config: SchoolStudioConfig,
  sizeClass = "size-8",
) {
  if (config.logoPreviewUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={config.logoPreviewUrl}
        alt={`${config.schoolName} emblem`}
        className={cn(sizeClass, "rounded-[4px] bg-white object-contain p-0.5 border border-[#DCDCD5]")}
      />
    );
  }

  const fg = pickAccessibleForeground(config.primaryColor);
  const symbol =
    STUDIO_CREST_PRESETS.find((item) => item.id === config.crestId)?.symbol ??
    config.shortName.slice(0, 1).toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={cn(
        sizeClass,
        "inline-flex shrink-0 items-center justify-center rounded-[4px] font-bold tracking-tight",
      )}
      style={{ backgroundColor: config.primaryColor, color: fg }}
    >
      {config.shortName.slice(0, 2).toUpperCase() || symbol}
    </span>
  );
}

function MobileScreenInterior({
  config,
  screenId,
  platform,
}: {
  config: SchoolStudioConfig;
  screenId: MobileStudioScreenId;
  platform: "ANDROID" | "IPHONE_PWA";
}) {
  const isDark = config.darkMobilePreview;
  const fgOnPrimary = pickAccessibleForeground(config.primaryColor);
  const slugCode = config.shortName.toLowerCase().replace(/[^a-z0-9]/g, "") || "sunrise";

  const cardClass = isDark
    ? "border-[#2C3442] bg-[#1E2530] text-white"
    : "border-[#DCDCD5] bg-white text-[#161B22]";
  const mutedText = isDark ? "text-[#AEB6C1]" : "text-[#565D69]";

  if (screenId === "splash") {
    return (
      <div
        className="flex h-full min-h-[340px] flex-col items-center justify-between p-6 text-center"
        style={{ backgroundColor: config.primaryColor, color: fgOnPrimary }}
      >
        <span className="rounded-full border border-current/30 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-widest">
          {platform === "ANDROID" ? "Android Package Concept" : "Safari Web App"}
        </span>
        <div className="space-y-3">
          <div className="mx-auto flex size-16 items-center justify-center rounded-[10px] bg-white shadow-sm">
            {renderSchoolCrestIcon(config, "size-12")}
          </div>
          <p className="marketing-font-display text-lg font-bold tracking-tight">{config.appName}</p>
          <p className="text-[11px] opacity-85">{config.schoolName}</p>
        </div>
        <div className="space-y-1 text-[10px] opacity-80">
          <p>{config.schoolType}</p>
          <p className="font-mono">Architecture Preview · Isolated Scope</p>
        </div>
      </div>
    );
  }

  if (screenId === "login") {
    return (
      <div className="space-y-3.5 p-4">
        <div className="flex items-center gap-2.5 border-b border-current/10 pb-3">
          {renderSchoolCrestIcon(config, "size-9")}
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{config.schoolName}</p>
            <p className={cn("truncate text-[10px]", mutedText)}>
              School-bound authentication · {slugCode.toUpperCase()}
            </p>
          </div>
        </div>
        <div className={cn("rounded-[4px] border p-3 space-y-2.5", cardClass)}>
          <p className="text-xs font-semibold">Sign in to {config.appName}</p>
          <div className="space-y-2 text-[11px]">
            <div className="rounded-[3px] border border-current/15 px-2.5 py-1.5 opacity-80">
              Admission No. / Email
            </div>
            <div className="rounded-[3px] border border-current/15 px-2.5 py-1.5 opacity-80">
              Passphrase · ••••••••
            </div>
            <div
              className="rounded-[3px] py-2 text-center text-[11px] font-semibold"
              style={{ backgroundColor: config.primaryColor, color: fgOnPrimary }}
            >
              Sign In to School Portal
            </div>
          </div>
        </div>
        <p className={cn("flex items-center gap-1.5 text-[10px]", mutedText)}>
          <Lock className="size-3 shrink-0" aria-hidden="true" />
          No public self-signup for minors; accounts are school-provisioned.
        </p>
      </div>
    );
  }

  const contentMap: Record<
    Exclude<MobileStudioScreenId, "splash" | "login">,
    {
      roleTag: string;
      heading: string;
      metrics: readonly { label: string; value: string }[];
      items: readonly { title: string; meta: string; status: string }[];
    }
  > = {
    student: {
      roleTag: "Student Seat · Grade 8-A",
      heading: `Good morning, Aarav (${config.shortName})`,
      metrics: [
        { label: "Periods Today", value: "6" },
        { label: "Tasks Due", value: "2" },
      ],
      items: [
        { title: "09:15 AM · Science — Acids & Bases", meta: "Room 204 · Ms. Iyer", status: "Next" },
        { title: "Homework: Geometry Ex. 6.2", meta: "Due Thu · Concept Demo", status: "Pending" },
        { title: "Unit Test Syllabus Updated", meta: "Academic Notice", status: "Read" },
      ],
    },
    parent: {
      roleTag: "Verified Guardian Scope",
      heading: "Linked Child Overview",
      metrics: [
        { label: "Active Child", value: "Grade 5-B" },
        { label: "Attendance", value: "96% Term" },
      ],
      items: [
        { title: "Morning Homeroom Attendance", meta: "08:05 AM Marked Present", status: "Present" },
        { title: "Term II Installment #REC-204", meta: "Illustrative Receipt Ready", status: "Paid" },
        { title: "PTM Schedule Circular", meta: "Saturday 10:00 AM Slot", status: "Circular" },
      ],
    },
    teacher: {
      roleTag: "Faculty Workspace · Assigned Sections",
      heading: "Today’s Teaching Queue",
      metrics: [
        { label: "Assigned Classes", value: "4" },
        { label: "Submissions", value: "18" },
      ],
      items: [
        { title: "Grade 9-A Period Attendance", meta: "32 marked · 2 unmarked", status: "Action" },
        { title: "Review Chemistry Lab Sheets", meta: "18 uploaded drafts", status: "Queue" },
        { title: "Substitution Alert: 11:45 AM", meta: "Confirmed via Leave Registry", status: "Active" },
      ],
    },
    attendance: {
      roleTag: "Presence Ledger",
      heading: "Attendance Status Breakdown",
      metrics: [
        { label: "Present Days", value: "142" },
        { label: "Unmarked", value: "0 (Explicit)" },
      ],
      items: [
        { title: "Today · Morning Homeroom", meta: "Marked 08:05 AM", status: "Present" },
        { title: "Tue · Period Register", meta: "Approved Medical Leave", status: "Leave" },
        { title: "Correction Log #18", meta: "Audited reason preserved", status: "Logged" },
      ],
    },
    homework: {
      roleTag: "Assignments & Rubrics",
      heading: "Active Coursework Tasks",
      metrics: [
        { label: "Submitted", value: "11" },
        { label: "Revisions", value: "1" },
      ],
      items: [
        { title: "History Essay · Draft #2", meta: "Teacher feedback attached", status: "Reviewed" },
        { title: "Physics Numericals Sheet #3", meta: "Max 20 Marks · PDF/Image", status: "Open" },
        { title: "Hindi Kavita Path", meta: "Graded Rubric Complete", status: "18/20" },
      ],
    },
    fees: {
      roleTag: "School Tuition Summary",
      heading: "Fee Statement (Illustrative)",
      metrics: [
        { label: "Paid Invoices", value: "Term I–II" },
        { label: "Next Installment", value: "Upcoming" },
      ],
      items: [
        { title: "Tuition Receipt #2026-109", meta: "Sample Paid Ledger Entry", status: "Receipt" },
        { title: "Annual Transport Option", meta: "Exact minor-unit tracking", status: "Active" },
        { title: "Sibling Policy Rule", meta: "Documented concession ledger", status: "Applied" },
      ],
    },
    announcements: {
      roleTag: "Consent-Guarded Notices",
      heading: `${config.shortName} Circulars`,
      metrics: [
        { label: "Unread", value: "2" },
        { label: "Channel", value: "In-App + Web" },
      ],
      items: [
        { title: "Annual Science Exhibition Guidelines", meta: "Published by Principal Office", status: "New" },
        { title: "Winter Uniform Transition Date", meta: "Circular #CIR-44", status: "Pinned" },
        { title: "Library Week Reading List", meta: "Grades 3–10", status: "Open" },
      ],
    },
    results: {
      roleTag: "Academic Assessment",
      heading: "Published Progress Report",
      metrics: [
        { label: "Published Term", value: "Mid-Term" },
        { label: "Status", value: "Approved" },
      ],
      items: [
        { title: "Mathematics — Concepts & Applied", meta: "Only published scores visible", status: "Published" },
        { title: "Science — Theory & Lab", meta: "Missing papers stay 'AB', not 0", status: "Published" },
        { title: "Official Progress Card PDF", meta: "Signed institutional format", status: "View" },
      ],
    },
  };

  const view = contentMap[screenId];

  return (
    <div className="space-y-3 p-4">
      <div
        className="rounded-[4px] p-3.5"
        style={{ backgroundColor: config.primaryColor, color: fgOnPrimary }}
      >
        <p className="font-mono text-[9px] uppercase tracking-wider opacity-85">{view.roleTag}</p>
        <p className="mt-1 text-sm font-semibold leading-snug">{view.heading}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {view.metrics.map((m) => (
          <div key={m.label} className={cn("rounded-[3px] border p-2.5", cardClass)}>
            <p className={cn("font-mono text-[9px] uppercase", mutedText)}>{m.label}</p>
            <p className="mt-0.5 text-sm font-semibold">{m.value}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        {view.items.map((row) => (
          <div
            key={row.title}
            className={cn("flex items-start justify-between gap-2 rounded-[3px] border p-2.5", cardClass)}
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold">{row.title}</p>
              <p className={cn("truncate text-[10px]", mutedText)}>{row.meta}</p>
            </div>
            <span
              className="shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] font-semibold"
              style={{ backgroundColor: config.accentColor, color: pickAccessibleForeground(config.accentColor) }}
            >
              {row.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StudioMobilePreviews({
  config,
  activeScreen,
  onSelectScreen,
}: {
  config: SchoolStudioConfig;
  activeScreen: MobileStudioScreenId;
  onSelectScreen: (id: MobileStudioScreenId) => void;
}) {
  const shortSlug = config.shortName.toLowerCase().replace(/[^a-z0-9]/g, "") || "sunrise";

  const generatedCards = useMemo(
    () =>
      buildApplicationPreviews({
        schoolName: config.schoolName,
        schoolCode: shortSlug.toUpperCase(),
        applicationName: config.appName,
        shortName: config.shortName,
        primaryColor: config.primaryColor,
        secondaryColor: config.secondaryColor,
        backgroundColor: "#F5F3EE",
        darkThemeEnabled: config.darkMobilePreview,
        androidPackage: `com.arclivolabs.school.${shortSlug}`,
        version: "2.0.0-preview",
        versionCode: 200,
        enabledFeatures: ["attendance", "homework", "fees", "results", "notices"],
      }),
    [config, shortSlug],
  );

  const androidMeta = generatedCards.find((c) => c.platform === "ANDROID");
  const isDark = config.darkMobilePreview;

  return (
    <div className="space-y-6">
      {/* Screen Switcher Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Mobile screen preview selector">
        {MOBILE_STUDIO_SCREENS.map((screen) => {
          const selected = screen.id === activeScreen;
          return (
            <button
              key={screen.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelectScreen(screen.id)}
              className={cn(
                "cursor-pointer rounded-[3px] border px-2.5 py-1.5 text-xs font-medium transition-colors",
                selected
                  ? "border-[#161B22] bg-[#161B22] text-white"
                  : "border-[#DCDCD5] bg-white text-[#161B22] hover:border-[#3156D8]",
              )}
            >
              {screen.label}
            </button>
          );
        })}
      </div>

      {/* Dual Device Stage */}
      <div className="grid grid-cols-1 gap-8 [overflow-wrap:anywhere] lg:grid-cols-2">
        {/* Android Signed APK Concept */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#3156D8]">
                Android Device Preview
              </span>
              <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                School-Specific Signed APK Concept
              </h3>
            </div>
            <span className="rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]">
              Architecture Preview
            </span>
          </div>

          {/* Phone Bezel */}
          <div
            className={cn(
              "mx-auto max-w-[310px] overflow-hidden rounded-[22px] border-[5px] border-[#161B22] shadow-md",
              isDark ? "bg-[#09090B] text-white" : "bg-[#FAF9F5] text-[#161B22]",
            )}
          >
            <div className="flex items-center justify-between border-b border-current/10 px-4 py-2 font-mono text-[10px] opacity-75">
              <span>9:41</span>
              <span>APK Concept · {config.shortName}</span>
            </div>

            <div className="min-h-[340px]">
              <MobileScreenInterior config={config} screenId={activeScreen} platform="ANDROID" />
            </div>

            {/* Bottom Tabs */}
            <div className="grid grid-cols-4 border-t border-current/10 py-2 text-center text-[9px] font-medium opacity-80">
              <span className="flex flex-col items-center gap-0.5"><Home className="size-3" />Home</span>
              <span className="flex flex-col items-center gap-0.5"><CalendarCheck className="size-3" />Attend</span>
              <span className="flex flex-col items-center gap-0.5"><BookOpen className="size-3" />Study</span>
              <span className="flex flex-col items-center gap-0.5"><Bell className="size-3" />Notices</span>
            </div>
          </div>

          <div className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-3 text-xs text-[#565D69] space-y-1">
            <p className="font-mono text-[11px] text-[#161B22]">
              Package: com.arclivolabs.school.{shortSlug}
            </p>
            <p>
              Distributed directly from the school’s approved domain when Android build signing is provisioned ({androidMeta?.highlights[2]?.value ?? "preview"}). Public visitors never trigger APK builds.
            </p>
          </div>
        </div>

        {/* iPhone Safari PWA Concept */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0F766E]">
                iPhone Safari PWA Preview
              </span>
              <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                Home-Screen Web App Install Experience
              </h3>
            </div>
            <span className="rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D2800]">
              Safari Add to Home Screen
            </span>
          </div>

          {/* iPhone Bezel */}
          <div
            className={cn(
              "mx-auto max-w-[310px] overflow-hidden rounded-[26px] border-[5px] border-[#161B22] shadow-md",
              isDark ? "bg-[#09090B] text-white" : "bg-[#FFFFFF] text-[#161B22]",
            )}
          >
            {/* Dynamic island + URL bar */}
            <div className="border-b border-current/10 px-4 pt-2 pb-2">
              <div className="mx-auto mb-1.5 h-3 w-16 rounded-full bg-[#161B22]" aria-hidden="true" />
              <div className="flex items-center justify-between rounded-[6px] bg-black/5 px-2.5 py-1 font-mono text-[10px] text-current/75">
                <span className="truncate">https://{shortSlug}.school-domain.example/app</span>
                <Share className="size-3 shrink-0" aria-hidden="true" />
              </div>
            </div>

            <div className="min-h-[340px]">
              <MobileScreenInterior config={config} screenId={activeScreen} platform="IPHONE_PWA" />
            </div>

            {/* Safari Add to Home Screen Guide Bar */}
            <div className="border-t border-current/10 bg-[#F5F3EE] px-3 py-2 text-[10px] text-[#161B22] flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <PlusSquare className="size-3.5 text-[#3156D8]" aria-hidden="true" />
                Safari → Share → Add to Home Screen
              </span>
              <span className="font-mono text-[9px] text-[#565D69]">PWA</span>
            </div>
          </div>

          <div className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-3 text-xs text-[#565D69] space-y-1">
            <p className="font-mono text-[11px] text-[#161B22]">
              Manifest short_name: {config.shortName} · Scope: /app/launch
            </p>
            <p>
              iPhone access installs cleanly via Safari Web App manifest without external store distribution or fabricated native IPA packages.
            </p>
          </div>
        </div>
      </div>

      {/* Truthful Accuracy Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] px-4 py-3 text-xs text-[#565D69]">
        <span className="inline-flex items-center gap-2 font-medium text-[#161B22]">
          <Shield className="size-4 text-[#3156D8]" aria-hidden="true" />
          Product Truthfulness Notice: Concept previews illustrate branded UI configuration only. No live APK/IPA packages or store badges exist.
        </span>
        <span className="font-mono text-[11px]">Fictional Data · Isolated Browser Session</span>
      </div>
    </div>
  );
}
