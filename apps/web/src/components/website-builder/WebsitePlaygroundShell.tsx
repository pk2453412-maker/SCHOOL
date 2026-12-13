"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell, PageEntrance, type CommandPaletteItem, type NavigationSection } from "@arclivo/ui";

const navigation: NavigationSection[] = [
  {
    id: "website-playground",
    label: "Website Builder Playground",
    items: [
      { id: "playground-overview", label: "Overview & 4 Demo Schools", href: "/dev/website-builder", icon: "dashboard" },
      { id: "playground-editor", label: "Visual Drag & Drop Editor", href: "/dev/website-builder/editor", icon: "website" },
      { id: "playground-components", label: "25+ Components, Headers & Footers", href: "/dev/website-builder/components", icon: "website" },
      { id: "playground-themes", label: "Dynamic Theme & WCAG Audit", href: "/dev/website-builder/themes", icon: "settings" },
      { id: "playground-templates", label: "4 Multi-Page Templates", href: "/dev/website-builder/templates", icon: "documents" },
      { id: "playground-preview", label: "Responsive Viewport Preview", href: "/dev/website-builder/preview", icon: "reports" },
    ],
  },
  {
    id: "erp-design",
    label: "ERP System Reference",
    items: [
      { id: "ui-showcase", label: "Phase 2 ERP Design System", href: "/dev/ui", icon: "dashboard" },
    ],
  },
];

const commandItems: CommandPaletteItem[] = navigation.flatMap((section) =>
  section.items.flatMap((item) =>
    item.href
      ? [{ id: item.id, label: item.label, group: section.label ?? "Playground", href: item.href, icon: item.icon }]
      : [],
  ),
);

export function WebsitePlaygroundShell({ children }: { children: ReactNode }) {
  const currentPath = usePathname();
  return (
    <AppShell
      navigation={navigation}
      currentPath={currentPath}
      commandItems={commandItems}
      showNotifications={false}
      appName="Arclivo Website Builder Dev"
    >
      <PageEntrance>{children}</PageEntrance>
    </AppShell>
  );
}
