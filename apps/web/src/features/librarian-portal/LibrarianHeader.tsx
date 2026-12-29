"use client";

import { DeskSearch } from "./views/LibrarianDashboardView";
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

  const desk = currentPath === "/portal/library";
  const pageTitle = t(/^\/portal\/library\/(issue|catalog|members|copies)(\/|$)/.test(currentPath) ? "Library Desk" : resolveLibrarianPageTitle(currentPath));
  const contextLine = [branchName ?? schoolName, sessionName].filter(Boolean).join(" · ");

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      // A full reload discards the previous user's in-memory portal cache.
      window.location.replace("/login");
    }
  };

  return (
    <header className="border-border bg-card/95 sticky top-0 z-30 flex h-[var(--library-header-height)] shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur sm:px-5">
      {desk && (
        <div className="hidden w-full max-w-sm lg:block">
          <DeskSearch />
        </div>
      )}
      <div
        className={
          desk
            ? "flex min-w-0 items-center gap-2.5 lg:ml-auto"
            : "flex min-w-0 items-center gap-2.5"
        }
      >
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open library navigation menu"
          className="border-border bg-background text-foreground hover:bg-muted focus-visible:ring-ring inline-flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:ring-2 focus-visible:outline-none lg:hidden"
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <p
            className={
              desk
                ? "desk-brand truncate lg:hidden"
                : "text-foreground truncate text-sm leading-tight font-semibold sm:text-[15px]"
            }
          >
            {pageTitle}
          </p>
          <p
            className={
              desk
                ? "text-muted-foreground truncate text-xs"
                : "text-muted-foreground hidden truncate text-[11px] leading-tight sm:block"
            }
          >
            {contextLine}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {!desk && (
          <Link
            href="/portal/library/catalog"
            aria-label={t("Search Catalog")}
            className="border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground hidden min-h-9 items-center gap-2 rounded-md border px-3 text-xs transition-colors md:inline-flex"
          >
            <Search className="size-3.5" aria-hidden="true" />
            <span>{t("Search Catalog")}</span>
          </Link>
        )}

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
              className="border-border bg-background hover:bg-muted focus-visible:ring-ring flex min-h-9 items-center gap-2 rounded-md border px-1.5 py-1 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none sm:pr-2.5"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--accent-foreground)]">
                {userInitials}
              </span>
              <span className="text-foreground hidden max-w-28 truncate text-xs font-medium md:block">
                {userFullName}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="library-theme w-64 p-1.5">
            <div className="border-border border-b px-2.5 pt-1.5 pb-2.5">
              <p className="text-foreground truncate text-sm font-semibold">{userFullName}</p>
              <p className="text-muted-foreground truncate text-xs">{t("Library Desk")}</p>
              {userEmail ? (
                <p className="text-muted-foreground truncate pt-0.5 text-[11px]">{userEmail}</p>
              ) : null}
            </div>

            <nav aria-label="Librarian account menu" className="my-1 space-y-0.5">
              <Link
                href="/portal/employee"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
              >
                <Briefcase className="text-primary size-3.5" aria-hidden="true" />
                {t("Employee Self-Service")}
              </Link>
              <Link
                href="/portal/account/profile"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
              >
                <UserCircle2 className="text-muted-foreground size-3.5" aria-hidden="true" />
                {t("My Profile")}
              </Link>
              <Link
                href="/portal/account/preferences/notifications"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
              >
                <Settings className="text-muted-foreground size-3.5" aria-hidden="true" />
                {t("Settings")}
              </Link>
              <Link
                href="/portal/account/security"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
              >
                <ShieldCheck className="text-muted-foreground size-3.5" aria-hidden="true" />
                {t("Account Security")}
              </Link>
              <button
                type="button"
                onClick={() => setLanguage(language === "hi" ? "en" : "hi")}
                className="text-foreground hover:bg-muted flex min-h-9 w-full items-center justify-between rounded-md px-2.5 text-xs font-medium"
              >
                <span className="flex items-center gap-2.5">
                  <Languages className="text-muted-foreground size-3.5" aria-hidden="true" />
                  {t("Language")}
                </span>
                <span className="text-muted-foreground text-[11px]">
                  {language === "hi" ? "हिंदी" : "English"}
                </span>
              </button>
            </nav>

            <div className="border-border border-t pt-1">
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
