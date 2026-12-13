"use client";

import { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { AppShell, PageEntrance, type CommandPaletteItem, type NavigationSection } from "@arclivo/ui";

const navigation: NavigationSection[] = [
  {
    id: "showcase",
    label: "Design system",
    items: [
      { id: "overview", label: "Overview", href: "/dev/ui", icon: "dashboard" },
      {
        id: "components",
        label: "Components",
        icon: "book",
        children: [
          { id: "primitives", label: "Primitives", href: "/dev/ui/components" },
          { id: "forms", label: "Forms", href: "/dev/ui/forms" },
          { id: "tables", label: "Data tables", href: "/dev/ui/tables" },
          { id: "charts", label: "Charts", href: "/dev/ui/charts" },
          { id: "feedback", label: "Feedback", href: "/dev/ui/feedback" },
        ],
      },
      {
        id: "patterns",
        label: "Patterns",
        icon: "documents",
        children: [
          { id: "layouts", label: "Layouts", href: "/dev/ui/layouts" },
          { id: "dashboard", label: "Dashboard", href: "/dev/ui/dashboard" },
          { id: "typography", label: "Typography", href: "/dev/ui/typography" },
          { id: "themes", label: "Themes & tokens", href: "/dev/ui/themes" },
        ],
      },
    ],
  },
];

const commandItems: CommandPaletteItem[] = [
  { id: "overview", label: "Showcase overview", group: "Pages", href: "/dev/ui", icon: "dashboard" },
  { id: "components", label: "Component primitives", group: "Pages", href: "/dev/ui/components", icon: "book" },
  { id: "forms", label: "Form patterns", group: "Pages", href: "/dev/ui/forms", icon: "documents" },
  { id: "tables", label: "Data tables", group: "Pages", href: "/dev/ui/tables", icon: "reports" },
  { id: "charts", label: "Charts", group: "Pages", href: "/dev/ui/charts", icon: "reports" },
  { id: "feedback", label: "Feedback states", group: "Pages", href: "/dev/ui/feedback", icon: "activity" },
  { id: "layouts", label: "Page layouts", group: "Pages", href: "/dev/ui/layouts", icon: "dashboard" },
  { id: "dashboard", label: "Dashboard preview", group: "Pages", href: "/dev/ui/dashboard", icon: "dashboard" },
  { id: "typography", label: "Typography", group: "Pages", href: "/dev/ui/typography", icon: "book" },
  { id: "themes", label: "Themes and tokens", group: "Pages", href: "/dev/ui/themes", icon: "settings" },
];

const notifications = [
  {
    id: "design-system-ready",
    title: "Design system preview",
    detail: "Sample notification used to demonstrate the notification center.",
    time: "Just now",
  },
];

export function UiShowcaseShell({ children }: { children: React.ReactNode }) {
  const currentPath = usePathname();
  const [workspaceId, setWorkspaceId] = useState("design-preview");
  const [branchId, setBranchId] = useState("central");
  const [sessionId, setSessionId] = useState("2026-27");

  const breadcrumbs = useMemo(() => {
    const labels = new Map<string, string>([
      ["/dev/ui", "Overview"],
      ["/dev/ui/components", "Components"],
      ["/dev/ui/forms", "Forms"],
      ["/dev/ui/tables", "Data tables"],
      ["/dev/ui/charts", "Charts"],
      ["/dev/ui/feedback", "Feedback"],
      ["/dev/ui/layouts", "Layouts"],
      ["/dev/ui/dashboard", "Dashboard"],
      ["/dev/ui/typography", "Typography"],
      ["/dev/ui/themes", "Themes"],
    ]);
    const label = labels.get(currentPath);
    return label ? [{ label: "Design system", href: "/dev/ui" }, { label }] : [];
  }, [currentPath]);

  return (
    <AppShell
      navigation={navigation}
      currentPath={currentPath}
      commandItems={commandItems}
      breadcrumbs={breadcrumbs}
      workspace={{
        label: "Design preview",
        options: [
          { id: "design-preview", label: "Design preview" },
          { id: "platform-demo", label: "Platform demo" },
        ],
        value: workspaceId,
        onValueChange: setWorkspaceId,
      }}
      branch={{
        label: "Central campus",
        options: [
          { id: "central", label: "Central campus" },
          { id: "north", label: "North campus" },
        ],
        value: branchId,
        onValueChange: setBranchId,
      }}
      academicSession={{
        label: "2026–27",
        options: [
          { id: "2026-27", label: "2026–27" },
          { id: "2025-26", label: "2025–26" },
        ],
        value: sessionId,
        onValueChange: setSessionId,
      }}
      notifications={notifications}
      appName="Arclivo"
    >
      <PageEntrance>{children}</PageEntrance>
    </AppShell>
  );
}
