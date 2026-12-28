"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Building2,
  GraduationCap,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import { Badge, Popover, PopoverContent, PopoverTrigger, ThemeToggle } from "@arclivo/ui";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function AccountMenu({
  user,
  roleLabel,
  schoolName,
  branchLabel,
  multipleWorkspaces,
  showRole = false,
  popoverClassName,
  onLogout,
}: {
  user: ClientSchoolWorkspaceData["user"];
  roleLabel: string;
  schoolName: string;
  branchLabel: string;
  multipleWorkspaces: boolean;
  showRole?: boolean;
  popoverClassName?: string;
  onLogout?: () => void;
}) {
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    if (onLogout) {
      onLogout();
      return;
    }
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Open account menu"
          aria-expanded={open}
          className="border-border bg-background hover:bg-muted focus-visible:ring-primary flex items-center gap-2 rounded-md border px-2 py-1 text-left transition focus-visible:ring-2 focus-visible:outline-none"
        >
          <span className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold">
            {user.initials}
          </span>
          <span className="hidden min-w-0 sm:block">
            <span className="text-foreground block max-w-28 truncate text-xs font-medium">
              {user.fullName}
            </span>
            {showRole && <small className="block max-w-28 truncate text-xs">{roleLabel}</small>}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={popoverClassName ? 10 : undefined}
        className={`w-72 p-2 ${popoverClassName ?? ""}`}
      >
        <div className="border-border border-b px-2 pt-1 pb-2.5">
          <p className="text-foreground truncate text-sm font-semibold">{user.fullName}</p>
          <p className="text-muted-foreground truncate text-xs">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge variant="secondary" className="text-[10px]">
              {roleLabel}
            </Badge>
            {user.twoFactorVerified && (
              <Badge variant="outline" className="text-[10px]">
                2FA verified
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-2 flex items-center gap-1.5 truncate text-[11px]">
            <Building2 aria-hidden="true" className="size-3 shrink-0" />
            <span>
              {schoolName} · {branchLabel}
            </span>
          </p>
        </div>

        <nav aria-label="Account links" className="my-1.5 space-y-0.5 text-xs">
          <Link
            href="/portal/self-service"
            onClick={() => setOpen(false)}
            className="text-foreground hover:bg-muted flex items-center gap-2 rounded-md px-2 py-1.5"
          >
            <GraduationCap aria-hidden="true" className="text-muted-foreground size-3.5" />
            Student, parent & staff workspaces
          </Link>
          <Link
            href="/portal/account/preferences"
            onClick={() => setOpen(false)}
            className="text-foreground hover:bg-muted flex items-center gap-2 rounded-md px-2 py-1.5"
          >
            <UserCog aria-hidden="true" className="text-muted-foreground size-3.5" />
            Account & workspace preferences
          </Link>
          <Link
            href="/portal/account/security"
            onClick={() => setOpen(false)}
            className="text-foreground hover:bg-muted flex items-center gap-2 rounded-md px-2 py-1.5"
          >
            <ShieldCheck aria-hidden="true" className="text-muted-foreground size-3.5" />
            Security & active sessions
          </Link>
          <Link
            href="/portal/account/preferences/notifications"
            onClick={() => setOpen(false)}
            className="text-foreground hover:bg-muted flex items-center gap-2 rounded-md px-2 py-1.5"
          >
            <Bell aria-hidden="true" className="text-muted-foreground size-3.5" />
            Notification preferences
          </Link>
          {multipleWorkspaces && (
            <Link
              href="/portal/setup"
              onClick={() => setOpen(false)}
              className="text-foreground hover:bg-muted flex items-center gap-2 rounded-md px-2 py-1.5"
            >
              <KeyRound aria-hidden="true" className="text-muted-foreground size-3.5" />
              Workspace switcher & setup
            </Link>
          )}
        </nav>

        <div className="border-border flex items-center justify-between border-t px-2 pt-2">
          <span className="text-muted-foreground text-xs">Theme</span>
          <ThemeToggle />
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="text-destructive hover:bg-destructive/10 mt-2 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium transition"
        >
          <LogOut aria-hidden="true" className="size-3.5" />
          Sign out
        </button>
      </PopoverContent>
    </Popover>
  );
}
