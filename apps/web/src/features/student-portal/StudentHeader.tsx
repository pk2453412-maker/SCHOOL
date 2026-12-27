"use client";

import { useState } from "react";
import Link from "next/link";
import { HelpCircle, Languages, LogOut, Menu, Search, Settings, UserCircle2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger, ThemeToggle } from "@arclivo/ui";
import { NotificationCenter } from "@/features/notifications/NotificationCenter";
import { resolveStudentPageTitle, type StudentShellContext } from "./student-portal-config";
import { useStudentT } from "./StudentPrimitives";

export function StudentHeader({
  schoolName,
  schoolLogoUrl,
  userEmail,
  userFullName,
  userInitials,
  studentContext,
  currentPath,
  unreadNotificationCount,
  onOpenMobileMenu,
  onOpenSearch,
}: {
  schoolName: string;
  schoolLogoUrl: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  studentContext: StudentShellContext | null;
  currentPath: string;
  unreadNotificationCount: number;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
}) {
  const { t, language, setLanguage } = useStudentT();
  const [profileOpen, setProfileOpen] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const overview = currentPath === "/portal/student";
  const pageTitle = t(overview ? "Student Portal" : resolveStudentPageTitle(currentPath));
  const displayName = studentContext?.studentName ?? userFullName;
  const classLabel = studentContext?.className
    ? `${studentContext.className}${studentContext.sectionName ? ` ${studentContext.sectionName}` : ""}`
    : null;
  const sessionLabel = studentContext?.academicSessionName ?? null;
  const contextLine = [classLabel, sessionLabel].filter(Boolean).join(" · ");

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  };

  return (
    <header className="border-border bg-card/95 sticky top-0 z-30 flex h-[var(--student-header-height)] shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="border-border bg-background text-foreground hover:bg-muted focus-visible:ring-ring inline-flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:ring-2 focus-visible:outline-none lg:hidden"
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>

        {schoolLogoUrl && schoolLogoUrl !== failedLogo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={schoolLogoUrl}
            alt=""
            onError={() => setFailedLogo(schoolLogoUrl)}
            className="size-9 shrink-0 object-contain lg:hidden"
          />
        )}
        <span className="line-clamp-2 text-sm leading-tight font-bold lg:hidden">{schoolName}</span>
        <div className="hidden min-w-0 lg:block">
          <p className="text-foreground truncate text-lg leading-tight font-bold">{pageTitle}</p>
          {!overview && contextLine ? (
            <p className="text-muted-foreground hidden truncate text-[11px] leading-tight sm:block">
              {contextLine}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label={t("Search portal...")}
          className="border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex h-9 items-center gap-2 rounded-md border px-2.5 text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none sm:min-w-44 sm:justify-between md:min-w-52"
        >
          <span className="inline-flex items-center gap-1.5">
            <Search className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t("Search portal...")}</span>
          </span>
          <kbd className="border-border bg-muted text-muted-foreground hidden rounded border px-1 py-0.5 text-[10px] font-medium md:inline">
            Ctrl K
          </kbd>
        </button>

        <div className="hidden sm:block">
          <ThemeToggle />
        </div>

        <NotificationCenter
          initialUnreadCount={unreadNotificationCount}
          inboxHref="/portal/account/notifications"
          preferencesHref="/portal/account/preferences/notifications"
        />

        <Popover open={profileOpen} onOpenChange={setProfileOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Open student profile menu"
              aria-expanded={profileOpen}
              className="border-border bg-background hover:bg-muted focus-visible:ring-ring flex min-h-9 items-center gap-2 rounded-md border px-1.5 py-1 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none sm:pr-2.5"
            >
              <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--accent-foreground)]">
                {studentContext?.photoUrl && !photoError ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={studentContext.photoUrl}
                    alt=""
                    className="size-full object-cover"
                    onError={() => setPhotoError(true)}
                  />
                ) : (
                  userInitials
                )}
              </span>
              <span className="text-foreground hidden max-w-28 truncate text-xs font-medium md:block">
                {displayName}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="student-theme w-64 p-1.5">
            <div className="border-border border-b px-2.5 pt-1.5 pb-2.5">
              <p className="text-foreground truncate text-sm font-semibold">{displayName}</p>
              <p className="text-muted-foreground truncate text-xs">{classLabel ?? schoolName}</p>
              {userEmail ? (
                <p className="text-muted-foreground truncate pt-0.5 text-[11px]">{userEmail}</p>
              ) : null}
            </div>

            <nav aria-label="Student account menu" className="my-1 space-y-0.5">
              <Link
                href="/portal/student/profile"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted focus-visible:ring-ring flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
              >
                <UserCircle2 className="text-muted-foreground size-4" aria-hidden="true" />
                {t("My Profile")}
              </Link>
              <Link
                href="/portal/student/settings"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted focus-visible:ring-ring flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
              >
                <Settings className="text-muted-foreground size-4" aria-hidden="true" />
                {t("Settings")}
              </Link>
              <Link
                href="/portal/student/help"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted focus-visible:ring-ring flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
              >
                <HelpCircle className="text-muted-foreground size-4" aria-hidden="true" />
                {t("Help & Support")}
              </Link>
            </nav>

            <div className="border-border space-y-1.5 border-t px-2.5 py-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground inline-flex items-center gap-1.5">
                  <Languages className="size-3.5" aria-hidden="true" />
                  {t("Language")}
                </span>
                <button
                  type="button"
                  onClick={() => setLanguage(language === "en" ? "hi" : "en")}
                  className="border-border bg-background text-foreground hover:bg-muted rounded border px-2 py-0.5 text-[11px] font-medium"
                >
                  {language === "en" ? "हिंदी" : "English"}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">{t("Appearance")}</span>
                <ThemeToggle />
              </div>
            </div>

            <div className="border-border border-t pt-1">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="focus-visible:ring-ring flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-xs font-medium text-[var(--destructive)] transition-colors hover:bg-[var(--destructive)]/10 focus-visible:ring-2 focus-visible:outline-none"
              >
                <LogOut className="size-4" aria-hidden="true" />
                {t("Sign out")}
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
