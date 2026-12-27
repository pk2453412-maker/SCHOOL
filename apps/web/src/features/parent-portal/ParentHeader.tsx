"use client";

import { useState } from "react";
import Link from "next/link";
import {
  HelpCircle,
  Languages,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ThemeToggle,
} from "@arclivo/ui";
import { NotificationCenter } from "@/features/notifications/NotificationCenter";
import { ChildSwitcher } from "./ChildSwitcher";
import { useParentContext } from "./ParentContextProvider";
import { resolveParentPageTitle } from "./parent-portal-config";
import { useParentT } from "./ParentPrimitives";
import type { ParentNavGroup } from "./parent-portal-config";

export function ParentHeader({
  schoolName,
  userEmail,
  userFullName,
  userInitials,
  currentPath,
  unreadNotificationCount,
  onOpenMobileMenu,
  groups,
  searchOpen,
  onSearchOpenChange,
}: {
  schoolName: string;
  userEmail: string;
  userFullName: string;
  userInitials: string;
  currentPath: string;
  unreadNotificationCount: number;
  onOpenMobileMenu: () => void;
  groups: ParentNavGroup[];
  searchOpen: boolean;
  onSearchOpenChange: (open: boolean) => void;
}) {
  const { t, language, setLanguage } = useParentT();
  const { parentContext, activeChild } = useParentContext();
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const overview = currentPath === "/portal/parent";
  const pageTitle = overview ? t("Parent Portal") : t(resolveParentPageTitle(currentPath));
  const matchingPages = groups
    .flatMap((group) => group.items.map((item) => ({ ...item, groupLabel: group.label })))
    .filter((item) =>
      [item.label, item.groupLabel, t(item.label), t(item.groupLabel)]
        .join(" ")
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase()),
    )
    .slice(0, 12);
  const displayName = parentContext?.guardianName ?? userFullName;
  const activeContextLine = activeChild
    ? [
        activeChild.name,
        activeChild.className
          ? `${activeChild.className}${activeChild.sectionName ? `-${activeChild.sectionName}` : ""}`
          : null,
        activeChild.academicSessionName,
      ]
        .filter(Boolean)
        .join(" · ")
    : schoolName;

  const [logoutState, setLogoutState] = useState<"idle" | "pending" | "failed">("idle");
  const handleLogout = async () => {
    if (logoutState === "pending") return;
    setLogoutState("pending");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok || (await response.json()).authenticated !== false) {
        setLogoutState("failed");
        return;
      }
      // Leave the authenticated document and its in-memory query cache behind.
      window.location.replace("/login");
    } catch {
      setLogoutState("failed");
    }
  };

  return (
    <header className="border-border bg-card/95 sticky top-0 z-30 flex h-[var(--parent-header-height)] shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label={t("Open navigation menu")}
          className="border-border bg-background text-foreground hover:bg-muted focus-visible:ring-ring inline-flex size-11 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:ring-2 focus-visible:outline-none lg:hidden"
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <p className="text-foreground truncate text-sm leading-tight font-semibold sm:text-[15px]">
            <span className="lg:hidden">{overview ? schoolName : pageTitle}</span>
            <span className="hidden text-lg font-bold lg:inline">{pageTitle}</span>
          </p>
          {!overview && (
            <p className="text-muted-foreground hidden truncate text-[11px] leading-tight sm:block">
              {activeContextLine}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => onSearchOpenChange(true)}
          aria-label={t("Search portal")}
          className="border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex h-11 items-center gap-2 rounded-md border px-2.5 text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none sm:min-w-40 sm:justify-between"
        >
          <span className="inline-flex items-center gap-1.5">
            <Search className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t("Search portal")}</span>
          </span>
          <kbd className="border-border hidden rounded border px-1 py-0.5 text-[10px] sm:inline">
            ⌘K
          </kbd>
        </button>
        {!overview && (
          <div className="hidden max-w-44 md:block lg:hidden">
            <ChildSwitcher compact />
          </div>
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
              aria-label={t("Open parent profile menu")}
              aria-expanded={profileOpen}
              className="border-border bg-background hover:bg-muted focus-visible:ring-ring flex min-h-11 items-center gap-2 rounded-md border px-1.5 py-1 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none sm:pr-2.5"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--accent-foreground)]">
                {userInitials}
              </span>
              <span className="text-foreground hidden max-w-28 truncate text-xs font-medium md:block">
                {displayName}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="parent-theme w-64 p-1.5">
            <div className="border-border border-b px-2.5 pt-1.5 pb-2.5">
              <p className="text-foreground truncate text-sm font-semibold">{displayName}</p>
              <p className="text-muted-foreground truncate text-xs">{t("Parent Portal")}</p>
              {userEmail ? (
                <p className="text-muted-foreground truncate pt-0.5 text-[11px]">{userEmail}</p>
              ) : null}
            </div>

            <nav aria-label={t("Parent account menu")} className="my-1 space-y-0.5">
              <Link
                href="/portal/parent/profile"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
              >
                <UserCircle2 className="text-muted-foreground size-4" aria-hidden="true" />
                {t("My Profile")}
              </Link>
              <Link
                href="/portal/parent/settings"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
              >
                <Settings className="text-muted-foreground size-4" aria-hidden="true" />
                {t("Settings")}
              </Link>
              <Link
                href="/portal/account/security"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
              >
                <ShieldCheck className="text-muted-foreground size-4" aria-hidden="true" />
                Account security
              </Link>
              <Link
                href="/portal/parent/help"
                onClick={() => setProfileOpen(false)}
                className="text-foreground hover:bg-muted flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-xs font-medium"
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
                disabled={logoutState === "pending"}
                onClick={() => void handleLogout()}
                className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-xs font-medium text-[var(--destructive)] transition-colors hover:bg-[var(--destructive)]/10"
              >
                <LogOut className="size-4" aria-hidden="true" />
                {t("Sign out")}
              </button>
              {logoutState === "failed" && (
                <p role="alert" className="p-2 text-sm text-destructive">
                  {t("Sign-out failed. Check your connection and try again.")}
                </p>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <Dialog
        open={searchOpen}
        onOpenChange={(open) => {
          onSearchOpenChange(open);
          if (!open) setSearchQuery("");
        }}
      >
        <DialogContent className="parent-theme max-w-lg gap-0 p-0">
          <DialogHeader className="border-border border-b px-4 py-3">
            <DialogTitle className="text-sm">{t("Search parent portal")}</DialogTitle>
          </DialogHeader>
          <div className="p-3">
            <Input
              autoFocus
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t("Search pages...")}
              aria-label={t("Search pages")}
            />
            <nav
              aria-label={t("Search results")}
              className="mt-2 max-h-[min(55vh,28rem)] overflow-y-auto"
            >
              {!matchingPages.length && (
                <p className="text-muted-foreground p-4 text-sm">{t("No matching pages")}</p>
              )}
              {matchingPages.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => onSearchOpenChange(false)}
                  className="hover:bg-muted focus-visible:ring-ring flex min-h-10 items-center justify-between rounded-md px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span>{t(item.label)}</span>
                  <span className="text-muted-foreground text-xs">{t(item.groupLabel)}</span>
                </Link>
              ))}
            </nav>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
