"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@arclivo/ui";
import { useParentContext } from "./ParentContextProvider";
import { useParentT } from "./ParentPrimitives";

function ChildAvatar({
  name,
  photoUrl,
  size = "sm",
}: {
  name: string;
  photoUrl: string | null;
  size?: "sm" | "md";
}) {
  const [imgErr, setImgErr] = useState(false);
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "CH";
  const cls = size === "md" ? "size-9 text-xs" : "size-7 text-[11px]";

  return (
    <span
      className={`border-border flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-[var(--accent)] font-semibold text-[var(--accent-foreground)] ${cls}`}
      aria-hidden="true"
    >
      {photoUrl && !imgErr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt=""
          className="size-full object-cover"
          onError={() => setImgErr(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function ChildSwitcher({
  compact = false,
  inline = false,
}: {
  compact?: boolean;
  inline?: boolean;
}) {
  const { t } = useParentT();
  const { childrenList, activeChild, setActiveChildId } = useParentContext();
  const [open, setOpen] = useState(false);

  if (!activeChild) return null;

  const classLabel = activeChild.className
    ? `${activeChild.className}${activeChild.sectionName ? `-${activeChild.sectionName}` : ""}`
    : "Enrolled";

  // Single-child mode: calm static identity pill (no pointless dropdown)
  if (inline && childrenList.length === 1)
    return <span className="text-foreground font-semibold">{activeChild.name}</span>;
  if (childrenList.length === 1) {
    return (
      <div
        className={`border-border flex min-w-0 items-center gap-2.5 rounded-lg border bg-[var(--parent-surface-subtle)] ${
          compact ? "px-2 py-1" : "px-2.5 py-2"
        }`}
      >
        <ChildAvatar
          key={activeChild.id}
          name={activeChild.name}
          photoUrl={activeChild.photoUrl}
          size={compact ? "sm" : "md"}
        />
        <div className="min-w-0 flex-1">
          <p className="text-foreground truncate text-xs leading-tight font-semibold">
            {activeChild.name}
          </p>
          <p className="text-muted-foreground truncate text-[11px] leading-tight">{classLabel}</p>
        </div>
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${t("Switch child")} · ${activeChild.name}`}
          aria-expanded={open}
          className={
            inline
              ? "text-primary inline-flex min-h-11 max-w-full items-center gap-1 font-semibold hover:underline"
              : `border-border hover:border-primary/40 hover:bg-muted focus-visible:ring-ring flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border bg-[var(--parent-surface-subtle)] text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                  compact ? "px-2 py-1" : "px-2.5 py-2"
                }`
          }
        >
          {inline ? (
            <span className="truncate">{activeChild.name}</span>
          ) : (
            <span className="flex min-w-0 items-center gap-2.5">
              <ChildAvatar
                key={activeChild.id}
                name={activeChild.name}
                photoUrl={activeChild.photoUrl}
                size={compact ? "sm" : "md"}
              />
              <span className="min-w-0">
                <span className="text-foreground block truncate text-xs leading-tight font-semibold">
                  {activeChild.name}
                </span>
                <span className="text-muted-foreground block truncate text-[11px] leading-tight">
                  {classLabel}
                </span>
              </span>
            </span>
          )}
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={t("Switch child")}
        align="start"
        className="parent-theme max-h-[70dvh] w-64 max-w-[90vw] overflow-y-auto p-1.5"
      >
        <p className="text-muted-foreground px-2 py-1 text-[11px] font-semibold tracking-wider uppercase">
          {t("My Children")}
        </p>
        <ul aria-label={t("Switch child")} className="space-y-0.5">
          {childrenList.map((child) => {
            const selected = child.id === activeChild.id;
            const label = [
              child.className
                ? `${child.className}${child.sectionName ? `-${child.sectionName}` : ""}`
                : null,
              child.branchName,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={child.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={[child.name, label].filter(Boolean).join(" · ")}
                  onClick={() => {
                    setActiveChildId(child.id);
                    setOpen(false);
                  }}
                  className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                    selected
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "hover:bg-muted"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <ChildAvatar name={child.name} photoUrl={child.photoUrl} size="sm" />
                    <span className="min-w-0">
                      <span className="text-foreground block truncate text-xs font-semibold">
                        {child.name}
                      </span>
                      <span className="text-muted-foreground block truncate text-[11px]">
                        {label || "Enrolled"}
                      </span>
                    </span>
                  </span>
                  {selected ? (
                    <Check className="size-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
