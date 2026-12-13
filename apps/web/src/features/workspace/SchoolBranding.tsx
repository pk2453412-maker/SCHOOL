"use client";

import { useState } from "react";
import { Badge } from "@arclivo/ui";

export function SchoolBranding({
  schoolName,
  shortName,
  schoolCode,
  monogram,
  logoUrl,
  schoolStatus,
  branchName,
  sessionCode,
  compact = false,
}: {
  schoolName: string;
  shortName?: string;
  schoolCode: string;
  monogram: string;
  logoUrl: string | null;
  schoolStatus?: string;
  branchName?: string | null;
  sessionCode?: string | null;
  compact?: boolean;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-primary/10 text-xs font-semibold text-primary"
        aria-hidden="true"
      >
        {logoUrl && !imgError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt=""
            className="size-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <span>{monogram}</span>
        )}
      </div>
      {!compact && (
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-foreground" title={schoolName}>
              {shortName ?? schoolName}
            </span>
            {schoolStatus === "TRIAL" && (
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                Trial
              </Badge>
            )}
            {schoolStatus === "SUSPENDED" && (
              <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                Suspended
              </Badge>
            )}
          </div>
          <p className="truncate text-[11px] text-muted-foreground">
            {schoolCode}
            {branchName ? ` · ${branchName}` : ""}
            {sessionCode ? ` · ${sessionCode}` : ""}
          </p>
        </div>
      )}
    </div>
  );
}
