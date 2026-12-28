"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ChartNoAxesColumn, ChevronRight, GraduationCap, Grid2X2, LayoutDashboard,
  SquareCheckBig, Users,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@arclivo/ui";
import { resolveDefaultPresetKey } from "@/features/dashboard-widgets/dashboard-presets";
import type { ClientSchoolWorkspaceData } from "@/features/workspace/workspace-types";
import styles from "./principal-website.module.css";

const wide = "(min-width: 1024px)";
const installed = "(display-mode: standalone), (display-mode: window-controls-overlay)";

function readLayout() {
  const isWide = window.matchMedia?.(wide).matches;
  const standalone = window.matchMedia?.(installed).matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  if (standalone) return isWide ? "desktop" : "compact";
  return isWide && window.matchMedia?.("(display-mode: browser)").matches ? "desktop" : "standard";
}

function subscribe(onChange: () => void) {
  const media = [wide, installed, "(display-mode: browser)"].map((query) => window.matchMedia?.(query));
  media.forEach((item) => item?.addEventListener("change", onChange));
  return () => media.forEach((item) => item?.removeEventListener("change", onChange));
}

export function usePrincipalWebsite(workspace: ClientSchoolWorkspaceData) {
  const layout = useSyncExternalStore(subscribe, readLayout, () => "standard");
  return { layout, isPrincipal: resolveDefaultPresetKey(workspace.context.roleKeys) === "PRINCIPAL" };
}

interface Overview {
  attendanceSummary: {
    studentAttendance: {
      presentCount: number;
      absentCount: number;
      percentage: { percentage?: number; markedDays?: number; unmarkedDays: number };
    };
  } | null;
  pendingApprovalsCount: number;
  absentTeachersCount: number;
  uncoveredSlotsCount: number;
  scheduledClassesToday: number;
  pendingLessonPlansCount: number;
}

interface PrincipalView {
  compact: boolean;
  routes: Set<string>;
  openMenu: () => void;
  overview?: Overview;
  collection?: number;
  loading: boolean;
}

const PrincipalContext = createContext<PrincipalView | null>(null);
export const usePrincipalView = () => useContext(PrincipalContext);

async function readSummary<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("Summary unavailable");
  return (await response.json()).data as T;
}

export function PrincipalWebsite({
  workspace, currentPath, openMenu, demoMode, enabled, compact, children,
}: {
  workspace: ClientSchoolWorkspaceData;
  currentPath: string;
  openMenu: () => void;
  demoMode: boolean;
  enabled: boolean;
  compact: boolean;
  children: ReactNode;
}) {
  const { context } = workspace;
  const routes = new Set(workspace.navigationSections.flatMap((section) =>
    section.items.filter((item) => item.accessible).map((item) => item.href)));
  const isDashboard = ["/portal", "/portal/", "/portal/dashboard"].includes(currentPath);
  const live = enabled && isDashboard && !demoMode && !workspace.isHistoricalSessionViewing &&
    context.schoolStatus !== "SUSPENDED" && routes.has("/portal/dashboard");
  const scope = [context.schoolId, context.membershipId, context.branchId, context.academicSessionId,
    context.policyVersion, context.authorizedBranchIds, context.permissions, context.enabledFeatures];
  const summary = useQuery({
    queryKey: ["school-dashboard", "principal-overview", ...scope],
    queryFn: ({ signal }) => readSummary<Overview>("/api/v1/mobile/dashboards/principal", signal),
    enabled: live, retry: false, staleTime: 60_000,
  });
  const finance = useQuery({
    queryKey: ["school-dashboard", "principal-collection", ...scope],
    queryFn: ({ signal }) => readSummary<{ collectionPercentage: number }>("/api/v1/school/finance/dashboard", signal),
    enabled: live && routes.has("/portal/finance"), retry: false, staleTime: 60_000,
  });
  return (
    <PrincipalContext.Provider value={enabled ? {
      compact, routes, openMenu, overview: live ? summary.data : undefined,
      collection: live && routes.has("/portal/finance") ? finance.data?.collectionPercentage : undefined,
      loading: live && summary.isLoading,
    } : null}>
      {children}
    </PrincipalContext.Provider>
  );
}

const decisionLinks = [
  ["/portal/leave", "Leave applications"],
  ["/portal/attendance/corrections", "Attendance corrections"],
  ["/portal/admissions", "Admissions"],
  ["/portal/website/cms", "Website content"],
  ["/portal/website/versions", "Website publication"],
  ["/portal/automation/approvals", "Automation approvals"],
] as const;

export function ApprovalMenu({ children, className }: { children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const view = usePrincipalView();
  const links = decisionLinks.filter(([href]) => view?.routes.has(href));
  if (!links.length) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={className}>{children}</button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={10}
        className={`${styles.panel} ${view?.compact ? styles.approvalList : "w-64 p-1.5"}`}
      >
        {links.map(([href, label]) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 rounded-md p-2 text-sm hover:bg-muted">
            {label}<ChevronRight size={15} aria-hidden />
          </Link>
        ))}
      </PopoverContent>
    </Popover>
  );
}

export function PrincipalNavigation({ path }: { path: string }) {
  const view = usePrincipalView();
  if (!view) return null;
  const { routes, overview, openMenu, compact } = view;
  const links = [
    ["/portal/dashboard", compact ? "Home" : "Dashboard", LayoutDashboard],
    ["/portal/students", "Students", Users],
    ["/portal/academics", "Academics", GraduationCap],
    ["/portal/reports", "Reports", ChartNoAxesColumn],
  ] as const;
  const current = path === "/portal" || path === "/portal/" ? "/portal/dashboard" : path;
  const matches = (href: string) => current === href || current.startsWith(href + "/");
  const inApprovals = decisionLinks.some(([href]) => matches(href));
  const inMore = !inApprovals && !links.some(([href]) =>
    routes.has(href) && matches(href) && (!compact || href !== "/portal/academics"));
  const tab = ([href, label, Icon]: typeof links[number]) => routes.has(href) && (
    <Link key={href} href={href} aria-current={matches(href) ? "page" : undefined}>
      <Icon size={18} aria-hidden />{label}
    </Link>
  );
  return (
    <nav className={compact ? styles.dock : styles.tabs} aria-label="Principal navigation">
      {links.slice(0, compact ? 2 : 3).map(tab)}
      <ApprovalMenu className={inApprovals ? styles.current : undefined}>
        <SquareCheckBig size={18} aria-hidden />Approvals
        {!compact && overview && overview.pendingApprovalsCount > 0 && <span>{overview.pendingApprovalsCount}</span>}
      </ApprovalMenu>
      {tab(links[3])}
      <button type="button" className={inMore ? styles.current : undefined} onClick={openMenu} aria-haspopup="dialog"><Grid2X2 size={18} aria-hidden />More</button>
    </nav>
  );
}
