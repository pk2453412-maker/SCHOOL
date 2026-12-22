import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, Home, Layers, MoreHorizontal, Users } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { invalidateBranch } from "@/features/branch/branch-api";
import { useBranchLocale } from "@/features/branch/branch-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function BranchTabsLayout() {
  const { t } = useBranchLocale();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateBranch(queryClient);
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="BRANCH">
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
            title: t("People"),
            tabBarIcon: ({ color, size }) => (
              <Users size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="operations"
          options={{
            title: t("Operations"),
            tabBarIcon: ({ color, size }) => (
              <Layers size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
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
              <MoreHorizontal size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen name="profile" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
