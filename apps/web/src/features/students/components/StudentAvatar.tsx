"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@arclivo/ui";

export function StudentAvatar({
  studentId,
  displayName,
  photoAssetId,
  size = "md",
}: {
  studentId: string;
  displayName: string;
  photoAssetId?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "ST";

  const dims = size === "lg" ? "h-14 w-14 text-base" : size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";

  return (
    <Avatar className={`${dims} border border-border`}>
      {photoAssetId ? (
        <AvatarImage
          src={`/api/v1/school/students/${studentId}/files/${photoAssetId}`}
          alt={`${displayName} private portrait`}
        />
      ) : null}
      <AvatarFallback className="bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
