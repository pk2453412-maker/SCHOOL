"use client";

import {
  Activity,
  Banknote,
  BookOpen,
  Building2,
  CalendarDays,
  ChartColumnIncreasing,
  FileText,
  GraduationCap,
  Globe,
  Home,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  School,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { cn } from "../../lib/cn";
import { Badge } from "../primitives/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "../primitives/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "../primitives/popover";

export const navigationIconRegistry = {
  activity: Activity,
  billing: Banknote,
  book: BookOpen,
  branches: Building2,
  calendar: CalendarDays,
  dashboard: LayoutDashboard,
  documents: FileText,
  help: LifeBuoy,
  home: Home,
  logout: LogOut,
  reports: ChartColumnIncreasing,
  school: School,
  settings: Settings,
  students: GraduationCap,
  users: Users,
  website: Globe,
} satisfies Record<string, LucideIcon>;

export type NavigationIcon = keyof typeof navigationIconRegistry;

export interface NavigationItem {
  id: string;
  label: string;
  href?: string;
  exactMatch?: boolean;
  actionId?: string;
  icon?: NavigationIcon;
  permission?: string;
  featureKey?: string;
  children?: NavigationItem[];
  disabled?: boolean;
  badge?: string;
}

export interface NavigationSection {
  id: string;
  label?: string;
  items: NavigationItem[];
}

function isActive(href: string | undefined, currentPath: string, exactMatch = false) {
  if (!href) return false;
  if (exactMatch) return currentPath === href;
  return currentPath === href || (href !== "/" && currentPath.startsWith(`${href}/`));
}

export function SidebarItem({
  item,
  currentPath,
  collapsed = false,
  onNavigate,
  onAction,
}: {
  item: NavigationItem;
  currentPath: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  onAction?: (actionId: string) => void;
}) {
  const childActive =
    item.children?.some((child) => isActive(child.href, currentPath, child.exactMatch)) ?? false;
  const activeChild = item.children?.find((child) =>
    isActive(child.href, currentPath, child.exactMatch),
  );
  const [manuallyExpanded, setManuallyExpanded] = useState(false);
  const [collapsedActiveChild, setCollapsedActiveChild] = useState<string | null>(null);
  const expanded = activeChild ? collapsedActiveChild !== activeChild.href : manuallyExpanded;
  const active = isActive(item.href, currentPath, item.exactMatch) || childActive;
  const Icon = item.icon ? navigationIconRegistry[item.icon] : undefined;
  const icon = Icon ? (
    <Icon aria-hidden="true" className="size-4 shrink-0" />
  ) : (
    <span aria-hidden="true" className="size-4" />
  );
  const contents = (
    <>
      {icon}
      {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>}
      {!collapsed && item.badge && <Badge variant="secondary">{item.badge}</Badge>}
    </>
  );
  const itemClass = cn(
    "flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? "bg-accent text-accent-foreground"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
    item.disabled && "cursor-not-allowed opacity-50",
    collapsed && "justify-center px-0",
  );

  if (item.children?.length) {
    if (collapsed) {
      return (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={itemClass}
              aria-label={item.label}
              aria-haspopup="menu"
            >
              {icon}
            </button>
          </PopoverTrigger>
          <PopoverContent side="right" align="start" className="w-56 p-2">
            <p className="text-muted-foreground px-2 py-1.5 text-xs font-semibold">{item.label}</p>
            <ul className="space-y-1">
              {item.children.map((child) => (
                <li key={child.id}>
                  <SidebarItem item={child} currentPath={currentPath} onNavigate={onNavigate} onAction={onAction} />
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      );
    }

    return (
      <div>
        <button
          type="button"
          className={itemClass}
          aria-expanded={expanded}
          aria-label={collapsed ? item.label : undefined}
          title={collapsed ? item.label : undefined}
          disabled={item.disabled}
          onClick={() => {
            if (activeChild?.href) {
              setCollapsedActiveChild(expanded ? activeChild.href : null);
              return;
            }
            setManuallyExpanded((value) => !value);
          }}
        >
          {contents}
        </button>
        {!collapsed && expanded && (
          <ul className="border-border mt-1 ml-4 space-y-1 border-l pl-2">
            {item.children.map((child) => (
              <li key={child.id}>
                <SidebarItem item={child} currentPath={currentPath} onNavigate={onNavigate} onAction={onAction} />
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (item.actionId && !item.disabled) {
    const actionBtn = (
      <button
        type="button"
        className={itemClass}
        aria-label={collapsed ? item.label : undefined}
        title={collapsed ? item.label : undefined}
        onClick={() => {
          onAction?.(item.actionId!);
          onNavigate?.();
        }}
      >
        {contents}
      </button>
    );

    return collapsed ? (
      <Tooltip>
        <TooltipTrigger asChild>{actionBtn}</TooltipTrigger>
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    ) : (
      actionBtn
    );
  }

  if (item.disabled || !item.href) {
    return (
      <span className={itemClass} aria-disabled="true" title={collapsed ? item.label : undefined}>
        {contents}
      </span>
    );
  }

  const link = (
    <a
      href={item.href}
      className={itemClass}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      onClick={onNavigate}
    >
      {contents}
    </a>
  );

  return collapsed ? (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  ) : (
    link
  );
}

export function SidebarNavigation({
  sections,
  currentPath,
  collapsed = false,
  onNavigate,
  onAction,
}: {
  sections: NavigationSection[];
  currentPath: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  onAction?: (actionId: string) => void;
}) {
  return (
    <nav aria-label="Primary navigation" className="min-h-0 flex-1 overflow-y-auto px-2 py-3">
      {sections.map((section) => (
        <section key={section.id} className="mb-5">
          {!collapsed && section.label && (
            <h2 className="text-muted-foreground px-2.5 pb-2 text-[0.6875rem] font-semibold tracking-wide uppercase">
              {section.label}
            </h2>
          )}
          <ul className="space-y-1">
            {section.items.map((item) => (
              <li key={item.id}>
                <SidebarItem
                  item={item}
                  currentPath={currentPath}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                  onAction={onAction}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
