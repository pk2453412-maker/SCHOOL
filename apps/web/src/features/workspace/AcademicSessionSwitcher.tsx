"use client";

import { useState } from "react";
import { CalendarRange, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, NativeSelect } from "@arclivo/ui";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function AcademicSessionSwitcher({
  currentSession,
  availableSessions,
  onSelectSession,
  demoMode = false,
}: {
  currentSession: ClientSchoolWorkspaceData["currentSession"];
  availableSessions: ClientSchoolWorkspaceData["availableSessions"];
  onSelectSession?: (sessionId: string) => void | Promise<void>;
  demoMode?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  if (!currentSession && availableSessions.length === 0) {
    return (
      <Badge variant="outline" className="hidden text-[11px] text-muted-foreground sm:inline-flex">
        No session
      </Badge>
    );
  }

  const handleChange = async (sessionId: string) => {
    if (onSelectSession) {
      setBusy(true);
      try {
        queryClient.clear();
        await onSelectSession(sessionId);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (demoMode) return;

    setBusy(true);
    try {
      const response = await fetch("/api/v1/school/workspace/switch-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ academicSessionId: sessionId }),
      });
      if (response.ok) {
        queryClient.clear();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <div className="relative flex items-center">
        <CalendarRange aria-hidden="true" className="pointer-events-none absolute left-2 size-3.5 text-muted-foreground" />
        <NativeSelect
          aria-label="Select academic session viewing context"
          disabled={busy || availableSessions.length <= 1}
          value={currentSession?.id ?? ""}
          onChange={(e) => handleChange(e.currentTarget.value)}
          className="h-8 max-w-40 border-border bg-background pl-7 pr-6 text-xs font-medium"
        >
          {availableSessions.map((session) => (
            <option key={session.id} value={session.id}>
              {session.code}
              {session.isCurrent ? " (Current)" : session.isLocked ? " (Locked)" : ""}
            </option>
          ))}
        </NativeSelect>
      </div>
      {currentSession && !currentSession.isCurrent && (
        <Badge variant="secondary" className="hidden gap-1 text-[10px] xl:inline-flex">
          {currentSession.isLocked && <Lock aria-hidden="true" className="size-2.5" />}
          Historical view
        </Badge>
      )}
    </div>
  );
}
