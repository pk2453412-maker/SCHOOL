"use client";

import { useState } from "react";
import { GitBranch } from "lucide-react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { NativeSelect } from "@arclivo/ui";
import type { ClientSchoolWorkspaceData } from "./workspace-types";

export function BranchSwitcher({
  currentBranch,
  authorizedBranches,
  canSwitchBranch,
  canViewAllBranches,
  onSelectBranch,
  demoMode = false,
}: {
  currentBranch: ClientSchoolWorkspaceData["currentBranch"];
  authorizedBranches: ClientSchoolWorkspaceData["authorizedBranches"];
  canSwitchBranch: boolean;
  canViewAllBranches: boolean;
  onSelectBranch?: (branchId: string | null) => void | Promise<void>;
  demoMode?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  const currentValue = currentBranch?.id ?? "__ALL__";

  const handleChange = async (value: string) => {
    const branchId = value === "__ALL__" ? null : value;
    if (onSelectBranch) {
      setBusy(true);
      try {
        queryClient.clear();
        await onSelectBranch(branchId);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (demoMode) return;

    setBusy(true);
    try {
      const response = await fetch("/api/v1/school/workspace/switch-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId }),
      });
      if (response.ok) {
        queryClient.clear();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  if (authorizedBranches.length === 0) {
    return (
      <div className="hidden items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground md:flex">
        <GitBranch aria-hidden="true" className="size-3.5" />
        <span>School scope</span>
      </div>
    );
  }

  const canChange = canSwitchBranch && (authorizedBranches.length > 1 || canViewAllBranches);

  if (!canChange) {
    const label = currentBranch?.name ?? authorizedBranches[0]?.name ?? "Branch";
    return (
      <div className="hidden items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground md:flex">
        <GitBranch aria-hidden="true" className="size-3.5 text-muted-foreground" />
        <span className="max-w-36 truncate" title={label}>
          {label}
        </span>
      </div>
    );
  }

  return (
    <div className="relative hidden items-center md:flex">
      <GitBranch aria-hidden="true" className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
      <NativeSelect
        aria-label="Select branch scope"
        disabled={busy}
        value={currentValue}
        onChange={(e) => handleChange(e.currentTarget.value)}
        className="h-8 max-w-44 border-border bg-background pl-7 pr-6 text-xs font-medium"
      >
        {canViewAllBranches && (
          <option value="__ALL__">All authorized ({authorizedBranches.length})</option>
        )}
        {authorizedBranches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
            {branch.isPrimary ? " (Primary)" : ""}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
