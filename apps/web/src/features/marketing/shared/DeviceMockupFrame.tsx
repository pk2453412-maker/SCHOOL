import type { ReactNode } from "react";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { cn } from "@arclivo/ui";

/**
 * Reusable Phase 3 marketing device frames strictly isolated from authenticated portal components.
 * Ensures crisp proportions, clean lighting contrast, and zero App Store / Play Store chrome.
 */
export function DesktopBrowserMockup({
  routeTag,
  workspaceTitle,
  badgeLabel = "Illustrative Preview · Fictional Data",
  children,
  className,
}: {
  routeTag: string;
  workspaceTitle?: string;
  badgeLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-[0_24px_56px_-24px_rgba(8,27,56,0.20),0_4px_14px_-4px_rgba(16,24,40,0.06)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="size-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="size-2.5 rounded-full bg-[#CBD5E1]" />
          </div>
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#1746D1]">
            <Monitor className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{routeTag}</span>
          </span>
          {workspaceTitle ? (
            <span className="hidden truncate text-xs font-medium text-[#475467] md:inline">
              {workspaceTitle}
            </span>
          ) : null}
        </div>
        <span className="shrink-0 rounded-md bg-[#EFF5FF] px-2.5 py-1 text-[11px] font-semibold text-[#1746D1]">
          {badgeLabel}
        </span>
      </div>
      <div>{children}</div>
    </div>
  );
}

export function TabletFrameMockup({
  title,
  badgeLabel = "Classroom Register Preview",
  children,
  className,
}: {
  title: string;
  badgeLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[24px] border-[6px] border-[#081B38] bg-[#FFFFFF] shadow-[0_24px_50px_-20px_rgba(8,27,56,0.28)] overflow-hidden",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#081B38] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <Tablet className="size-3.5 text-[#93C5FD] shrink-0" aria-hidden="true" />
          <span className="truncate text-xs font-semibold">{title}</span>
        </div>
        <span className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#B6C5DC]">
          {badgeLabel}
        </span>
      </div>
      <div>{children}</div>
    </div>
  );
}

export function MobileDeviceMockup({
  schoolName,
  subtitle,
  accentHex = "#1746D1",
  platformLabel = "School Mobile Access",
  children,
  className,
}: {
  schoolName: string;
  subtitle: string;
  accentHex?: string;
  platformLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[280px] rounded-[32px] border-[6px] border-[#081B38] bg-[#081B38] p-1 shadow-[0_24px_48px_-20px_rgba(8,27,56,0.3)]",
        className,
      )}
    >
      <div className="overflow-hidden rounded-[24px] bg-[#FFFFFF]">
        {/* Realistic Top Status Bar */}
        <div className="flex items-center justify-between bg-[#081B38] px-4 py-1.5 font-mono text-[10px] text-white/85">
          <span>08:30</span>
          <span className="h-1.5 w-8 rounded-full bg-white/25" aria-hidden="true" />
          <Smartphone className="size-3 opacity-85" aria-hidden="true" />
        </div>

        {/* Branded School Header */}
        <div className="px-4 py-4 text-white" style={{ backgroundColor: accentHex }}>
          <p className="font-mono text-[9px] uppercase tracking-wider opacity-85">
            {platformLabel}
          </p>
          <p className="mt-1 marketing-font-display text-base font-bold leading-snug">
            {schoolName}
          </p>
          <p className="mt-0.5 text-[11px] opacity-90">{subtitle}</p>
        </div>

        {/* Screen Content */}
        <div className="p-3.5">{children}</div>

        {/* Clean Gesture Home Indicator */}
        <div className="flex justify-center pb-2 pt-1" aria-hidden="true">
          <span className="h-1 w-20 rounded-full bg-[#CBD5E1]" />
        </div>
      </div>
    </div>
  );
}
