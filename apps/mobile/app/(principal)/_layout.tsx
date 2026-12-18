import React from "react";
import { Tabs } from "expo-router";
import {
  BarChart2,
  BookOpen,
  CheckSquare,
  LayoutDashboard,
  MoreHorizontal,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useAppLocale } from "@/localization/i18n";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function PrincipalLayout() {
  const { t } = useAppLocale();
  const caps = useMobileCapabilities();
  const screenOptions = useMobileTabScreenOptions();

  return (
    <WorkspaceRouteGuard group="PRINCIPAL">
      <Tabs screenOptions={screenOptions}>
        <Tabs.Screen
          name="index"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color, size }) => (
              <LayoutDashboard size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="academics"
          options={{
            title: t("Academics"),
            href: caps.canViewAcademics ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <BookOpen size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="approvals"
          options={{
            title: t("Approvals"),
            href: caps.canViewApprovals ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <CheckSquare size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: t("Reports"),
            href: caps.canViewReports ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <BarChart2 size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: t("More"),
            tabBarIcon: ({ color, size }) => (
              <MoreHorizontal size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
