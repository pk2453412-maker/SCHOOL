import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Building2,
  House,
  MoreHorizontal,
  Wallet,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { invalidateOwner } from "@/features/owner/owner-api";
import { useOwnerLocale } from "@/features/owner/owner-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function OwnerTabsLayout() {
  const { t } = useOwnerLocale();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateOwner(queryClient);
    });
    return () => listener.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="OWNER">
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
          name="branches"
          options={{
            title: t("Branches"),
            tabBarIcon: ({ color, size }) => (
              <Building2 size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="finance"
          options={{
            title: t("Finance"),
            tabBarIcon: ({ color, size }) => (
              <Wallet size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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

        <Tabs.Screen name="activity" options={{ href: null }} />
        <Tabs.Screen name="subscription" options={{ href: null }} />
        <Tabs.Screen name="alerts" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
