import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck2,
  CheckSquare,
  House,
  MoreHorizontal,
  Users,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { invalidateHr } from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function HrTabsLayout() {
  const { t } = useHrLocale();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateHr(queryClient);
    });
    return () => listener.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="HR">
      <Tabs backBehavior="history" screenOptions={screenOptions}>
        <Tabs.Screen
          name="index"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color, size }) => (
              <House size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="employees"
          options={{
            title: t("Employees"),
            tabBarIcon: ({ color, size }) => (
              <Users size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="attendance"
          options={{
            title: t("Attendance"),
            tabBarIcon: ({ color, size }) => (
              <CalendarCheck2 size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="approvals"
          options={{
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
              <MoreHorizontal size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />

        <Tabs.Screen name="add-employee" options={{ href: null }} />
        <Tabs.Screen name="departments" options={{ href: null }} />
        <Tabs.Screen name="shifts" options={{ href: null }} />
        <Tabs.Screen name="leave" options={{ href: null }} />
        <Tabs.Screen name="assets" options={{ href: null }} />
        <Tabs.Screen name="documents" options={{ href: null }} />
        <Tabs.Screen name="reports" options={{ href: null }} />
        <Tabs.Screen name="org-chart" options={{ href: null }} />
        <Tabs.Screen name="lifecycle" options={{ href: null }} />
        <Tabs.Screen name="document-issue" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
