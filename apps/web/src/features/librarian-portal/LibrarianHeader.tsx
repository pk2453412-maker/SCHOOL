"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Languages,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger, ThemeToggle } from "@arclivo/ui";
import { NotificationCenter } from "@/features/notifications/NotificationCenter";
import { resolveLibrarianPageTitle } from "./librarian-portal-config";
import { useLibraryT } from "./LibrarianPrimitives";

export function LibrarianHeader({
  schoolName,
  branchName,
  sessionName,
  userEmail,
  userFullName,
  userInitials,
  currentPath,
  unreadNotificationCount,
  onOpenMobileMenu,
}: {
  schoolName: string;
  branchName: string | null;
  sessionName: string | null;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  currentPath: string;
  unreadNotificationCount: number;
  onOpenMobileMenu: () => void;
}) {
  const { t, language, setLanguage } = useLibraryT();
  const [profileOpen, setProfileOpen] = useState(false);

  const pageTitle = t(resolveLibrarianPageTitle(currentPath));
  const contextLine = [branchName ?? schoolName, sessionName].filter(Boolean).join(" · ");

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-[var(--library-header-height)] shrink-0 items-center justify-between gap-2 border-b border-border bg-card/95 px-3 backdrop-blur sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open library navigation menu"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <p className="truncate text-sm leading-tight font-semibold text-foreground sm:text-[15px]">
            {pageTitle}
          </p>
          <p className="hidden truncate text-[11px] leading-tight text-muted-foreground sm:block">
            {contextLine}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Link
          href="/portal/library/catalog"
          aria-label={t("Search Catalog")}
          className="hidden min-h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:inline-flex"
        >
          <Search className="size-3.5" aria-hidden="true" />
          <span>{t("Search Catalog")}</span>
        </Link>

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
              aria-label="Open librarian profile menu"
              aria-expanded={profileOpen}
              className="flex min-h-9 items-center gap-2 rounded-md border border-border bg-background px-1.5 py-1 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:pr-2.5"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--accent-foreground)]">
                {userInitials}
              </span>
              <span className="hidden max-w-28 truncate text-xs font-medium text-foreground md:block">
                {userFullName}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="library-theme w-64 p-1.5">
            <div className="border-b border-border px-2.5 pt-1.5 pb-2.5">
              <p className="truncate text-sm font-semibold text-foreground">{userFullName}</p>
              <p className="truncate text-xs text-muted-foreground">{t("Library Desk")}</p>
              {userEmail ? (
                <p className="truncate pt-0.5 text-[11px] text-muted-foreground">{userEmail}</p>
              ) : null}
            </div>

            <nav aria-label="Librarian account menu" className="my-1 space-y-0.5">
              <Link
                href="/portal/employee"
                onClick={() => setProfileOpen(false)}
                className="flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <Briefcase className="size-3.5 text-primary" aria-hidden="true" />
                {t("Employee Self-Service")}
              </Link>
              <Link
                href="/portal/account/profile"
                onClick={() => setProfileOpen(false)}
                className="flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <UserCircle2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {t("My Profile")}
              </Link>
              <Link
                href="/portal/account/preferences/notifications"
                onClick={() => setProfileOpen(false)}
                className="flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <Settings className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {t("Settings")}
              </Link>
              <Link
                href="/portal/account/security"
                onClick={() => setProfileOpen(false)}
                className="flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <ShieldCheck className="size-3.5 text-muted-foreground" aria-hidden="true" />
                {t("Account Security")}
              </Link>
              <button
                type="button"
                onClick={() => setLanguage(language === "hi" ? "en" : "hi")}
                className="flex min-h-9 w-full items-center justify-between rounded-md px-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <span className="flex items-center gap-2.5">
                  <Languages className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  {t("Language")}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {language === "hi" ? "हिंदी" : "English"}
                </span>
              </button>
            </nav>

            <div className="border-t border-border pt-1">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-xs font-medium text-[var(--destructive)] hover:bg-[var(--destructive)]/10"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                {t("Sign out")}
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
