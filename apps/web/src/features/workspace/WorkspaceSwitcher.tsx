"use client";

import { useState } from "react";
import { Building2, Check, ChevronsUpDown } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Popover, PopoverContent, PopoverTrigger } from "@arclivo/ui";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function WorkspaceSwitcher({
  currentSchoolName,
  currentSchoolCode,
  availableWorkspaces,
  onSelectSchool,
  demoMode = false,
  popoverClassName,
}: {
  currentSchoolName: string;
  currentSchoolCode: string;
  availableWorkspaces: ClientSchoolWorkspaceData["availableWorkspaces"];
  onSelectSchool?: (schoolId: string) => void | Promise<void>;
  demoMode?: boolean;
  popoverClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const handleSwitch = async (schoolId: string) => {
    const target = availableWorkspaces.find((w) => w.schoolId === schoolId);
    if (!target || target.isCurrent) {
      setOpen(false);
      return;
    }
    if (onSelectSchool) {
      setSwitchingId(schoolId);
      setErrorMsg(null);
      try {
        // Clear previous tenant caches immediately before switching workspaces
        queryClient.clear();
        await onSelectSchool(schoolId);
        setOpen(false);
      } catch {
        setErrorMsg("Unable to switch workspace.");
      } finally {
        setSwitchingId(null);
      }
      return;
    }

    if (demoMode) {
      setOpen(false);
      return;
    }

    setSwitchingId(schoolId);
    setErrorMsg(null);
    try {
      const response = await fetch("/api/v1/school/workspace/switch-school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolId }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(json?.error?.message ?? "Could not switch school workspace.");
        return;
      }
      // Clear tenant-specific client cache before navigating cleanly to reloaded dashboard
      queryClient.clear();
      setOpen(false);
      window.location.assign("/portal");
    } catch {
      setErrorMsg("Network error switching workspace.");
    } finally {
      setSwitchingId(null);
    }
  };

  if (availableWorkspaces.length <= 1) {
    return (
      <div className="hidden items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground sm:flex">
        <Building2 aria-hidden="true" className="size-3.5 text-muted-foreground" />
        <span className="max-w-36 truncate" title={currentSchoolName}>
          {currentSchoolCode}
        </span>
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Switch school workspace"
          aria-expanded={open}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Building2 aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
          <span className="max-w-32 truncate sm:max-w-44">{currentSchoolName}</span>
          <ChevronsUpDown aria-hidden="true" className="size-3 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className={`w-72 p-1.5 ${popoverClassName ?? ""}`}>
        <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
          Authorized school workspaces
        </p>
        {errorMsg && (
          <p className="mx-2 mb-1 rounded bg-destructive/10 px-2 py-1 text-xs text-destructive" role="alert">
            {errorMsg}
          </p>
        )}
        <div className="space-y-1">
          {availableWorkspaces.map((ws) => (
            <button
              key={ws.schoolId}
              type="button"
              disabled={switchingId === ws.schoolId}
              onClick={() => handleSwitch(ws.schoolId)}
              className={`flex w-full items-start gap-2.5 rounded-md px-2 py-2 text-left text-xs transition hover:bg-muted ${
                ws.isCurrent ? "bg-muted/70 font-medium" : ""
              }`}
            >
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded border border-border bg-card text-[10px] font-semibold text-primary">
                {ws.schoolName.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-foreground">{ws.schoolName}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {ws.schoolCode} · {ws.roleNames[0] ?? ws.membershipType}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {ws.schoolStatus !== "ACTIVE" && (
                  <Badge variant={ws.schoolStatus === "SUSPENDED" ? "destructive" : "secondary"} className="px-1 py-0 text-[10px]">
                    {ws.schoolStatus}
                  </Badge>
                )}
                {ws.isCurrent && <Check aria-hidden="true" className="size-3.5 text-primary" />}
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
