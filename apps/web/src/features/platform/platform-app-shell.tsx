"use client";

import { AppShell, type CommandPaletteItem, type NavigationSection } from "@arclivo/ui";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function PlatformAppShell({
  children,
  navigation,
  profile,
}: {
  children: ReactNode;
  navigation: NavigationSection[];
  profile: { name: string; role: string };
}) {
  const pathname = usePathname();
  const commandItems: CommandPaletteItem[] = navigation.flatMap((section) =>
    section.items.flatMap((item) =>
      item.href
        ? [{
            id: item.id,
            label: item.label,
            group: section.label ?? "Platform",
            href: item.href,
            icon: item.icon,
          }]
        : [],
    ),
  );

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <AppShell
      navigation={navigation}
      currentPath={pathname}
      commandItems={commandItems}
      showNotifications={false}
      profile={profile}
      profileHref="/admin/profile"
      settingsHref="/admin/settings"
      onLogout={() => void handleLogout()}
      onNavigateAction={(actionId) => {
        if (actionId === "logout") void handleLogout();
      }}
      appName="Arclivo Platform"
    >
      {children}
    </AppShell>
  );
}
