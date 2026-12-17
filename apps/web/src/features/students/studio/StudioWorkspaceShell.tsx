"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@arclivo/ui";
import {
  Eye,
  FolderKanban,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal,
} from "lucide-react";

interface StudioWorkspaceShellProps {
  heading: string;
  subheading: string;
  headerActions?: ReactNode;
  statsStrip: ReactNode;
  leftPanelTitle: string;
  leftPanel: ReactNode;
  centerStage: ReactNode;
  rightPanelTitle: string;
  rightPanel: ReactNode;
  bottomHistorySection: ReactNode;
}

export function StudioWorkspaceShell({
  heading,
  subheading,
  headerActions,
  statsStrip,
  leftPanelTitle,
  leftPanel,
  centerStage,
  rightPanelTitle,
  rightPanel,
  bottomHistorySection,
}: StudioWorkspaceShellProps) {
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [mobileTab, setMobileTab] = useState<"preview" | "source" | "inspector">("preview");

  return (
    <div className="space-y-4 pb-8">
      {/* Studio Page Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {heading}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{subheading}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden items-center gap-1.5 xl:flex">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setLeftCollapsed((v) => !v)}
              className="gap-1.5"
            >
              {leftCollapsed ? <PanelLeftOpen className="size-3.5" /> : <PanelLeftClose className="size-3.5" />}
              <span>{leftCollapsed ? `Show ${leftPanelTitle}` : `Hide ${leftPanelTitle}`}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setRightCollapsed((v) => !v)}
              className="gap-1.5"
            >
              {rightCollapsed ? <PanelRightOpen className="size-3.5" /> : <PanelRightClose className="size-3.5" />}
              <span>{rightCollapsed ? `Show ${rightPanelTitle}` : `Hide ${rightPanelTitle}`}</span>
            </Button>
          </div>
          {headerActions}
        </div>
      </div>

      {/* Document Statistics */}
      {statsStrip}

      {/* Mobile / Tablet Panel Switcher (< xl) */}
      <div className="flex items-center gap-1.5 rounded-xl border border-border bg-card p-1.5 xl:hidden">
        <Button
          type="button"
          size="sm"
          variant={mobileTab === "source" ? "primary" : "ghost"}
          onClick={() => setMobileTab("source")}
          className="flex-1 gap-1.5 text-xs"
        >
          <FolderKanban className="size-3.5" />
          <span className="truncate">{leftPanelTitle}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mobileTab === "preview" ? "primary" : "ghost"}
          onClick={() => setMobileTab("preview")}
          className="flex-1 gap-1.5 text-xs"
        >
          <Eye className="size-3.5" />
          <span>Live Preview</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mobileTab === "inspector" ? "primary" : "ghost"}
          onClick={() => setMobileTab("inspector")}
          className="flex-1 gap-1.5 text-xs"
        >
          <SlidersHorizontal className="size-3.5" />
          <span className="truncate">{rightPanelTitle}</span>
        </Button>
      </div>

      {/* Three-Panel Desktop Studio + Responsive Stacked Mobile */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-stretch">
        {/* LEFT PANEL */}
        <aside
          className={`${
            mobileTab === "source" ? "block" : "hidden"
          } xl:block ${
            leftCollapsed ? "xl:hidden" : "xl:w-[330px] xl:shrink-0"
          }`}
        >
          <div className="flex h-full max-h-[780px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3.5 py-2.5">
              <h2 className="text-xs font-semibold tracking-wide text-foreground uppercase">
                {leftPanelTitle}
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">{leftPanel}</div>
          </div>
        </aside>

        {/* CENTER PANEL */}
        <section
          className={`${
            mobileTab === "preview" ? "block" : "hidden"
          } min-w-0 flex-1 xl:block`}
        >
          <div className="h-full min-h-[540px]">{centerStage}</div>
        </section>

        {/* RIGHT PANEL */}
        <aside
          className={`${
            mobileTab === "inspector" ? "block" : "hidden"
          } xl:block ${
            rightCollapsed ? "xl:hidden" : "xl:w-[350px] xl:shrink-0"
          }`}
        >
          <div className="flex h-full max-h-[780px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3.5 py-2.5">
              <h2 className="text-xs font-semibold tracking-wide text-foreground uppercase">
                {rightPanelTitle}
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">{rightPanel}</div>
          </div>
        </aside>
      </div>

      {/* Generation & Issuance History */}
      {bottomHistorySection}
    </div>
  );
}
