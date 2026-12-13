"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Home,
  FileText,
  MoreHorizontal,
  ReceiptText,
  UsersRound,
} from "lucide-react";
import { ThemeToggle } from "@arclivo/ui";
import { NotificationCenter } from "@/features/notifications/NotificationCenter";
import { AccountMenu } from "@/features/workspace/AccountMenu";
import { AcademicSessionSwitcher } from "@/features/workspace/AcademicSessionSwitcher";
import { BranchSwitcher } from "@/features/workspace/BranchSwitcher";
import type { ClientSchoolWorkspaceData } from "@/features/workspace/workspace-types";
import type { WorkspaceKind } from "@arclivo/portal-core";
import { usePortalLocale } from "./PortalLocaleProvider";

const navigation: Record<
  WorkspaceKind,
  Array<{ label: string; href: string; icon: typeof Home }>
> = {
  STUDENT: [
    { label: "Home", href: "/portal/student", icon: Home },
    { label: "My learning", href: "/portal/student/learning", icon: BookOpen },
    { label: "Homework", href: "/portal/student/homework", icon: ClipboardList },
    { label: "Attendance", href: "/portal/student/attendance", icon: CalendarDays },
  ],
  PARENT: [
    { label: "Home", href: "/portal/parent", icon: Home },
    { label: "Attendance", href: "/portal/parent/attendance", icon: CalendarDays },
    { label: "Academics", href: "/portal/parent/academics", icon: GraduationCap },
    { label: "Fees", href: "/portal/parent/fees", icon: ReceiptText },
    { label: "Leave", href: "/portal/parent/leave", icon: ClipboardList },
    { label: "Meetings", href: "/portal/parent/meetings", icon: CalendarDays },
  ],
  TEACHER: [
    { label: "Home", href: "/portal/teacher", icon: Home },
    { label: "Classes", href: "/portal/teacher/classes", icon: UsersRound },
    { label: "Lesson plans", href: "/portal/teacher/lesson-plans", icon: BookOpen },
    { label: "Homework", href: "/portal/teacher/homework", icon: ClipboardList },
    { label: "Marks", href: "/portal/teacher/marks", icon: GraduationCap },
    { label: "Meeting inbox", href: "/portal/teacher/meetings", icon: CalendarDays },
  ],
  EMPLOYEE: [
    { label: "Home", href: "/portal/employee", icon: Home },
    { label: "Attendance", href: "/portal/employee/attendance", icon: CalendarDays },
    { label: "Leave", href: "/portal/employee/leave", icon: BookOpen },
    { label: "Payslips", href: "/portal/employee/payslips", icon: ReceiptText },
  ],
};

const moreNavigation: Record<
  WorkspaceKind,
  Array<{ label: string; href: string; icon: typeof Home }>
> = {
  STUDENT: [
    { label: "Online quizzes", href: "/portal/student/quizzes", icon: ClipboardList },
    { label: "Timetable", href: "/portal/student/timetable", icon: BookOpen },
    { label: "Results", href: "/portal/student/results", icon: ReceiptText },
    { label: "My documents", href: "/portal/student/documents", icon: FileText },
    { label: "My profile", href: "/portal/student/profile", icon: FileText },
  ],
  PARENT: [
    { label: "Payments", href: "/portal/parent/payments", icon: ReceiptText },
    { label: "Documents", href: "/portal/parent/documents", icon: FileText },
  ],
  TEACHER: [],
  EMPLOYEE: [
    { label: "My profile", href: "/portal/employee/profile", icon: FileText },
    { label: "My tasks", href: "/portal/employee/tasks", icon: ClipboardList },
    { label: "My assets", href: "/portal/employee/assets", icon: FileText },
    { label: "My documents", href: "/portal/employee/documents", icon: FileText },
    { label: "Support requests", href: "/portal/staff/requests", icon: ClipboardList },
  ],
};

const workspaceLabels: Record<WorkspaceKind, string> = {
  STUDENT: "Student",
  PARENT: "Parent",
  TEACHER: "Teacher",
  EMPLOYEE: "Employee",
};

export type SelfServiceChromeWorkspace = {
  context: Pick<ClientSchoolWorkspaceData["context"], "schoolId">;
  user: ClientSchoolWorkspaceData["user"];
  branding: Pick<ClientSchoolWorkspaceData["branding"], "schoolName">;
  availableWorkspaces: Array<
    Pick<ClientSchoolWorkspaceData["availableWorkspaces"][number], "schoolId" | "schoolName">
  >;
  currentBranch: Pick<
    NonNullable<ClientSchoolWorkspaceData["currentBranch"]>,
    "id" | "name"
  > | null;
  authorizedBranches: Array<
    Pick<ClientSchoolWorkspaceData["authorizedBranches"][number], "id" | "name" | "isPrimary">
  >;
  canSwitchBranch: boolean;
  canViewAllBranches: boolean;
  currentSession: Pick<
    NonNullable<ClientSchoolWorkspaceData["currentSession"]>,
    "id" | "code" | "name" | "isCurrent" | "isLocked"
  > | null;
  availableSessions: Array<
    Pick<
      ClientSchoolWorkspaceData["availableSessions"][number],
      "id" | "code" | "isCurrent" | "isLocked"
    >
  >;
  unreadNotificationCount: number;
};

export function SelfServicePortalShell({
  workspace,
  kind,
  currentPath,
  children,
}: {
  workspace: SelfServiceChromeWorkspace;
  kind: WorkspaceKind | null;
  currentPath: string;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [switchingSchool, setSwitchingSchool] = useState(false);
  const { t, language, setLanguage } = usePortalLocale();

  async function switchSchool(schoolId: string) {
    if (schoolId === workspace.context.schoolId) return;
    setSwitchingSchool(true);
    try {
      const response = await fetch("/api/v1/school/workspace/switch-school", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ schoolId }),
      });
      if (!response.ok) return;
      queryClient.clear();
      window.location.assign("/portal/self-service");
    } finally {
      setSwitchingSchool(false);
    }
  }

  async function changeContext(endpoint: string, body: Record<string, string | null>) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      queryClient.clear();
      router.refresh();
    }
  }

  const links = kind ? navigation[kind] : [];
  const moreLinks = kind ? moreNavigation[kind] : [];
  const roleLabel = kind ? t(workspaceLabels[kind]) : t("Self service");
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <header className="border-border bg-card/95 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/portal/self-service"
              className="focus-visible:ring-ring min-w-0 rounded-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="block truncate text-sm font-semibold">
                {workspace.branding.schoolName}
              </span>
              <span className="text-muted-foreground block text-[11px]">
                {roleLabel}
                {kind ? " workspace" : ""}
              </span>
            </Link>
            {workspace.availableWorkspaces.length > 1 ? (
              <label className="text-muted-foreground hidden items-center gap-2 text-xs sm:flex">
                {t("School")}
                <select
                  aria-label="Switch school workspace"
                  disabled={switchingSchool}
                  value={workspace.context.schoolId}
                  onChange={(event) => void switchSchool(event.currentTarget.value)}
                  className="border-input bg-background text-foreground min-h-8 max-w-44 rounded-md border px-2"
                >
                  {workspace.availableWorkspaces.map((school) => (
                    <option key={school.schoolId} value={school.schoolId}>
                      {school.schoolName}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <div className="hidden items-center gap-2 md:flex">
              <BranchSwitcher
                currentBranch={
                  workspace.currentBranch
                    ? {
                        ...workspace.currentBranch,
                        code: "",
                        isPrimary: false,
                        city: null,
                        stateProvince: null,
                        countryCode: null,
                        timezone: null,
                      }
                    : null
                }
                authorizedBranches={workspace.authorizedBranches.map((branch) => ({
                  ...branch,
                  code: "",
                  city: null,
                  stateProvince: null,
                  countryCode: null,
                  timezone: null,
                }))}
                canSwitchBranch={workspace.canSwitchBranch}
                canViewAllBranches={workspace.canViewAllBranches}
              />
              <AcademicSessionSwitcher
                currentSession={
                  workspace.currentSession
                    ? {
                        ...workspace.currentSession,
                        startDate: "",
                        endDate: "",
                        status: "",
                        isArchived: false,
                      }
                    : null
                }
                availableSessions={workspace.availableSessions.map((session) => ({
                  ...session,
                  name: "",
                  startDate: "",
                  endDate: "",
                  status: "",
                  isArchived: false,
                }))}
              />
            </div>
          </div>

          <nav aria-label={`${roleLabel} ${t("workspace")}`} className="hidden items-center gap-1 lg:flex">
            {links.map((item) => {
              const Icon = item.icon;
              const active = currentPath === item.href || currentPath.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`focus-visible:ring-ring inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm focus-visible:ring-2 focus-visible:outline-none ${active ? "bg-muted text-foreground font-medium" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {t(item.label)}
                </Link>
              );
            })}
            {moreLinks.length ? (
              <details className="relative">
                <summary className="focus-visible:ring-ring text-muted-foreground hover:bg-muted hover:text-foreground inline-flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md px-3 text-sm focus-visible:ring-2 focus-visible:outline-none">
                  <MoreHorizontal aria-hidden="true" className="size-4" /> {t("More")}
                </summary>
                <ul className="border-border bg-card absolute top-full right-0 z-40 mt-1 min-w-48 rounded-md border p-1 shadow-lg">
                  {moreLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="focus-visible:ring-ring hover:bg-muted flex min-h-9 items-center gap-2 rounded-sm px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <Icon aria-hidden="true" className="size-4" /> {t(item.label)}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </details>
            ) : null}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={() => setLanguage(language === "en" ? "hi" : "en")} className="focus-visible:ring-ring min-h-9 rounded-md border px-2 text-xs focus-visible:ring-2 focus-visible:outline-none" aria-label={language === "en" ? t("Switch language to Hindi") : t("Switch language to English")}>
              {language === "en" ? "हिंदी" : "English"}
            </button>
            {kind ? (
              <Link
                href="/portal/self-service"
                className="text-muted-foreground hover:bg-muted hover:text-foreground hidden rounded-md px-2 py-1.5 text-xs sm:inline-flex"
              >
                {t("Switch role")}
              </Link>
            ) : null}
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <NotificationCenter
              initialUnreadCount={workspace.unreadNotificationCount}
              inboxHref="/portal/account/notifications"
              preferencesHref="/portal/account/preferences/notifications"
            />
            <AccountMenu
              user={workspace.user}
              roleLabel={roleLabel}
              schoolName={workspace.branding.schoolName}
            branchLabel={workspace.currentBranch?.name ?? t("Personal workspace")}
              multipleWorkspaces={workspace.availableWorkspaces.length > 1}
            />
          </div>
        </div>
        {workspace.availableWorkspaces.length > 1 ? (
          <label className="border-border text-muted-foreground flex items-center gap-2 border-t px-3 py-2 text-xs sm:hidden">
            {t("Switch school")}
            <select
              aria-label="Switch school workspace"
              disabled={switchingSchool}
              value={workspace.context.schoolId}
              onChange={(event) => void switchSchool(event.currentTarget.value)}
              className="border-input bg-background text-foreground min-h-8 flex-1 rounded-md border px-2"
            >
              {workspace.availableWorkspaces.map((school) => (
                <option key={school.schoolId} value={school.schoolId}>
                  {school.schoolName}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {workspace.availableSessions.length > 1 || workspace.canSwitchBranch ? (
          <div className="border-border flex gap-2 border-t px-3 py-2 sm:hidden">
            {workspace.availableSessions.length > 1 ? (
              <label className="text-muted-foreground grid min-w-0 flex-1 gap-1 text-[10px]">
                {t("Academic session")}
                <select
                  aria-label="Switch academic session"
                  value={workspace.currentSession?.id ?? ""}
                  onChange={(event) =>
                    void changeContext("/api/v1/school/workspace/switch-session", {
                      academicSessionId: event.currentTarget.value,
                    })
                  }
                  className="border-input bg-background text-foreground min-h-8 w-full rounded-md border px-2 text-xs"
                >
                  {workspace.availableSessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.code}
                      {session.isCurrent ? " · Current" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {workspace.canSwitchBranch && workspace.authorizedBranches.length > 1 ? (
              <label className="text-muted-foreground grid min-w-0 flex-1 gap-1 text-[10px]">
                {t("Branch")}
                <select
                  aria-label="Switch branch"
                  value={workspace.currentBranch?.id ?? "__ALL__"}
                  onChange={(event) =>
                    void changeContext("/api/v1/school/workspace/switch-branch", {
                      branchId:
                        event.currentTarget.value === "__ALL__" ? null : event.currentTarget.value,
                    })
                  }
                  className="border-input bg-background text-foreground min-h-8 w-full rounded-md border px-2 text-xs"
                >
                  {workspace.canViewAllBranches ? (
                    <option value="__ALL__">{t("All authorized branches")}</option>
                  ) : null}
                  {workspace.authorizedBranches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        ) : null}
      </header>

      <main className={`mx-auto w-full max-w-7xl flex-1 ${kind ? "pb-20 lg:pb-8" : ""}`}>
        {children}
      </main>

      {links.length ? (
        <nav
          aria-label={`${roleLabel} mobile navigation`}
          className="border-border bg-card/95 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          <ul
            className="mx-auto grid max-w-xl"
            style={{
              gridTemplateColumns: `repeat(${links.length + (moreLinks.length ? 1 : 0)}, minmax(0, 1fr))`,
            }}
          >
            {links.map((item) => {
              const Icon = item.icon;
              const active = currentPath === item.href || currentPath.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`focus-visible:ring-ring flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[10px] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset ${active ? "text-primary" : "text-muted-foreground"}`}
                  >
                    <Icon aria-hidden="true" className="size-5" />
                    <span className="truncate">{t(item.label)}</span>
                  </Link>
                </li>
              );
            })}
            {moreLinks.length ? (
              <li className="relative">
                <details>
                  <summary className="focus-visible:ring-ring text-muted-foreground flex min-h-14 cursor-pointer list-none flex-col items-center justify-center gap-1 px-1 text-[10px] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset">
                    <MoreHorizontal aria-hidden="true" className="size-5" />
                    <span>{t("More")}</span>
                  </summary>
                  <ul className="border-border bg-card absolute right-2 bottom-full z-40 mb-2 min-w-48 rounded-md border p-1 shadow-lg">
                    {moreLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            className="focus-visible:ring-ring hover:bg-muted flex min-h-10 items-center gap-2 rounded-sm px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                          >
                            <Icon aria-hidden="true" className="size-4" /> {t(item.label)}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </li>
            ) : null}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
