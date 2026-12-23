import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CheckSquare,
  LayoutDashboard,
  MoreHorizontal,
  Users,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function PrincipalLayout() {
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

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
          name="people"
          options={{
            title: t("People"),
            href: caps.canViewStudents || caps.canViewEmployees ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <Users size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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
          name="more"
          options={{
            title: t("More"),
            tabBarIcon: ({ color, size }) => (
              <MoreHorizontal size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen name="reports" options={{ href: null }} />
        <Tabs.Screen name="syllabus" options={{ href: null }} />
        <Tabs.Screen name="portal-pages" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
