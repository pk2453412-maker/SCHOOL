"use client";

import { Bell, LogOut, Menu, Search, Settings, User } from "lucide-react";
import { useState } from "react";
import { ThemeToggle } from "../primitives/theme-toggle";
import { Badge } from "../primitives/badge";
import { Button, IconButton } from "../button";
import { Avatar, AvatarFallback } from "../primitives/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "../primitives/popover";
import { CommandPalette, type CommandPaletteItem } from "./command-palette";
import {
  AcademicSessionSwitcher,
  BranchSwitcher,
  WorkspaceSwitcher,
  type WorkspaceSwitcherProps,
} from "./workspace-switcher";
import type { BreadcrumbItem } from "./breadcrumbs";
import { Breadcrumbs } from "./breadcrumbs";

export interface DemoNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read?: boolean;
}

export function NotificationTrigger({ notifications = [] }: { notifications?: DemoNotification[] }) {
  const [items, setItems] = useState(notifications);
  const unreadCount = items.filter((item) => !item.read).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell aria-hidden="true" size={17} />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[0.625rem] leading-4 text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Notifications</h2>
          {unreadCount > 0 && (
            <Button
              variant="link"
              size="sm"
              onClick={() => setItems((current) => current.map((item) => ({ ...item, read: true })))}
            >
              Mark all read
            </Button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">You’re all caught up.</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className="border-b border-border last:border-0">
                <button
                  type="button"
                  className="flex w-full gap-3 px-4 py-3 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() =>
                    setItems((current) =>
                      current.map((notification) =>
                        notification.id === item.id ? { ...notification, read: true } : notification,
                      ),
                    )
                  }
                >
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-primary"}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{item.title}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{item.detail}</span>
                    <time className="mt-1 block text-[0.6875rem] text-muted-foreground">{item.time}</time>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-border px-4 py-2 text-[0.6875rem] text-muted-foreground">
          Demonstration notifications · delivery is not configured
        </p>
      </PopoverContent>
    </Popover>
  );
}

export function ProfileMenu({
  name = "Platform administrator",
  role = "Demo workspace",
  isDemoAccount = true,
  profileHref,
  settingsHref,
  onLogout,
}: {
  name?: string;
  role?: string;
  isDemoAccount?: boolean;
  profileHref?: string;
  settingsHref?: string;
  onLogout?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join("");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-2" aria-label={`Open profile menu for ${name}`}>
          <Avatar className="size-7">
            <AvatarFallback>{initials || "AC"}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-36 truncate text-sm font-medium md:inline">{name}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarFallback>{initials || "AC"}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{role}</p>
          </div>
        </div>
        {(profileHref || settingsHref || onLogout) && (
          <div className="mt-3 space-y-1 border-t border-border pt-2.5 text-sm">
            {profileHref && (
              <a
                href={profileHref}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-foreground hover:bg-muted"
              >
                <User aria-hidden="true" size={14} className="text-muted-foreground" />
                <span>My Profile</span>
              </a>
            )}
            {settingsHref && (
              <a
                href={settingsHref}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-foreground hover:bg-muted"
              >
                <Settings aria-hidden="true" size={14} className="text-muted-foreground" />
                <span>Settings</span>
              </a>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-destructive hover:bg-destructive/10"
              >
                <LogOut aria-hidden="true" size={14} />
                <span>Logout</span>
              </button>
            )}
          </div>
        )}
        {isDemoAccount && <div className="mt-3 border-t border-border pt-3">
          <Badge variant="outline">UI demonstration account</Badge>
        </div>}
      </PopoverContent>
    </Popover>
  );
}

export function GlobalSearch({ items }: { items: CommandPaletteItem[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-9 px-0 sm:w-52 sm:justify-between sm:px-3"
        aria-label="Search pages and actions"
        onClick={() => setOpen(true)}
      >
        <span className="inline-flex items-center gap-2">
          <Search aria-hidden="true" size={15} />
          <span className="hidden text-muted-foreground sm:inline">Search</span>
        </span>
        <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[0.625rem] text-muted-foreground sm:inline">
          Ctrl / Cmd K
        </kbd>
      </Button>
      <CommandPalette items={items} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function MobileNavigationButton({ onClick }: { onClick(): void }) {
  return <IconButton label="Open navigation" icon={<Menu aria-hidden="true" size={18} />} onClick={onClick} className="lg:hidden" />;
}

export function AppHeader({
  workspace,
  branch,
  academicSession,
  breadcrumbs,
  commandItems,
  notifications,
  profile,
  profileHref,
  settingsHref,
  onLogout,
  showNotifications = true,
  onOpenMobileNavigation,
}: {
  workspace?: WorkspaceSwitcherProps;
  branch?: WorkspaceSwitcherProps;
  academicSession?: WorkspaceSwitcherProps;
  breadcrumbs?: BreadcrumbItem[];
  commandItems: CommandPaletteItem[];
  notifications?: DemoNotification[];
  profile?: { name: string; role: string };
  profileHref?: string;
  settingsHref?: string;
  onLogout?: () => void;
  showNotifications?: boolean;
  onOpenMobileNavigation(): void;
}) {
  return (
    <header className="sticky top-0 z-[var(--z-sticky)] flex min-h-[var(--header-height)] items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:px-5">
      <MobileNavigationButton onClick={onOpenMobileNavigation} />
      {workspace && <WorkspaceSwitcher {...workspace} />}
      {branch && <div className="hidden xl:block"><BranchSwitcher {...branch} /></div>}
      {academicSession && <div className="hidden 2xl:block"><AcademicSessionSwitcher {...academicSession} /></div>}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className="hidden min-w-0 flex-1 md:block">
          <Breadcrumbs items={breadcrumbs} />
        </div>
      )}
      <div className="ml-auto flex items-center gap-1">
        <GlobalSearch items={commandItems} />
        {showNotifications && <NotificationTrigger notifications={notifications} />}
        <ThemeToggle />
        <ProfileMenu
          name={profile?.name}
          role={profile?.role}
          isDemoAccount={!profile}
          profileHref={profileHref}
          settingsHref={settingsHref}
          onLogout={onLogout}
        />
      </div>
    </header>
  );
}
