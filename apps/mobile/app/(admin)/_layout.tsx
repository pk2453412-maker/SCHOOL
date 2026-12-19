import React from "react";
import { Tabs } from "expo-router";
import { BarChart3, CheckSquare, Home, Menu, Users } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useAppLocale } from "@/localization/i18n";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function AdminTabsLayout() {
  const { t } = useAppLocale();
  const caps = useMobileCapabilities();
  const screenOptions = useMobileTabScreenOptions();

  return (
    <WorkspaceRouteGuard group="ADMIN">
      <Tabs screenOptions={screenOptions}>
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
          name="approvals"
          options={{
            href: caps.canViewApprovals ? undefined : null,
            title: t("Tasks"),
            tabBarIcon: ({ color, size }) => (
              <CheckSquare size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            href: caps.canViewReports ? undefined : null,
            title: t("Reports"),
            tabBarIcon: ({ color, size }) => (
              <BarChart3 size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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
        <Tabs.Screen name="operations" options={{ href: null }} />
        <Tabs.Screen name="role-workspace" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
