"use client";

import { Blocks, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "../button";
import { SidebarNavigation, type NavigationSection } from "./navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "../primitives/tooltip";

export function AppSidebar({
  sections,
  currentPath,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  onAction,
  appName = "Arclivo",
  showCollapseToggle = true,
}: {
  sections: NavigationSection[];
  currentPath: string;
  collapsed: boolean;
  onToggleCollapsed(): void;
  onNavigate?: () => void;
  onAction?: (actionId: string) => void;
  appName?: string;
  showCollapseToggle?: boolean;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[var(--header-height)] items-center gap-2 border-b border-border px-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
          <Blocks aria-hidden="true" size={17} />
        </span>
        {!collapsed && (
          <a href="/" className="min-w-0 truncate text-sm font-semibold tracking-tight text-foreground">
            {appName} <span className="font-normal text-muted-foreground">Cloud</span>
          </a>
        )}
      </div>
      <SidebarNavigation
        sections={sections}
        currentPath={currentPath}
        collapsed={collapsed}
        onNavigate={onNavigate}
        onAction={onAction}
      />
      {showCollapseToggle && <div className="border-t border-border p-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className={collapsed ? "w-full px-0" : "w-full justify-start"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={onToggleCollapsed}
            >
              {collapsed ? <PanelLeftOpen aria-hidden="true" size={16} /> : <PanelLeftClose aria-hidden="true" size={16} />}
              {!collapsed && <span>Collapse sidebar</span>}
            </Button>
          </TooltipTrigger>
          {collapsed && <TooltipContent side="right">Expand sidebar</TooltipContent>}
        </Tooltip>
      </div>}
    </div>
  );
}
