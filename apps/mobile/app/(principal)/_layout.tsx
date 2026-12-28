import React, { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  CheckSquare,
  Grid2X2,
  LayoutDashboard,
  MoreHorizontal,
  Users,
} from "lucide-react-native";
import {
  PRINCIPAL_TAB_ICON_STROKE,
  usePrincipalTabScreenOptions,
} from "@/features/principal/PrincipalTheme";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

const MoreIcon = Platform.OS === "android" ? Grid2X2 : MoreHorizontal;

export default function PrincipalTabsLayout() {
  const screenOptions = usePrincipalTabScreenOptions();
  const { t } = usePrincipalLocale();
  const queryClient = useQueryClient();
  const caps = useMobileCapabilities();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void queryClient.invalidateQueries({ queryKey: ["principal-dashboard"] });
        void queryClient.invalidateQueries({ queryKey: ["principal-syllabus"] });
      }
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="PRINCIPAL">
      <Tabs backBehavior="history" screenOptions={screenOptions}>
        <Tabs.Screen
          name="index"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color, size }) => (
              <LayoutDashboard size={size} color={color} strokeWidth={PRINCIPAL_TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="people"
          options={{
            title: t("Students"),
            href: caps.canViewStudents || caps.canViewEmployees ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <Users size={size} color={color} strokeWidth={PRINCIPAL_TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="approvals"
          options={{
            title: t("Approvals"),
            href: caps.canViewApprovals ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <CheckSquare size={size} color={color} strokeWidth={PRINCIPAL_TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: t("Reports"),
            href: caps.canViewReports ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <BarChart3 size={size} color={color} strokeWidth={PRINCIPAL_TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: t("More"),
            tabBarIcon: ({ color, size }) => (
              <MoreIcon size={size} color={color} strokeWidth={PRINCIPAL_TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen name="academics" options={{ href: null }} />
        <Tabs.Screen name="syllabus" options={{ href: null }} />
        <Tabs.Screen name="portal-pages" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
