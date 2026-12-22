import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { CheckSquare, Home, Layers, Menu, Users } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { invalidateAdmin } from "@/features/admin/admin-api";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function AdminTabsLayout() {
  const { t } = useAdminLocale();
  const caps = useMobileCapabilities();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateAdmin(queryClient);
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="ADMIN">
      <Tabs backBehavior="history" screenOptions={screenOptions}>
        <Tabs.Screen
          name="index"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color, size }) => (
              <Home size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="people"
          options={{
            href: caps.canViewPeople ? undefined : null,
            title: t("People"),
            tabBarIcon: ({ color, size }) => (
              <Users size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="manage"
          options={{
            title: t("Manage"),
            tabBarIcon: ({ color, size }) => (
              <Layers size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="approvals"
          options={{
            href: caps.canViewApprovals ? undefined : null,
            title: t("Approvals"),
            tabBarIcon: ({ color, size }) => (
              <CheckSquare size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: t("More"),
            tabBarIcon: ({ color, size }) => (
              <Menu size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen name="reports" options={{ href: null }} />
        <Tabs.Screen name="operations" options={{ href: null }} />
        <Tabs.Screen name="role-workspace" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
