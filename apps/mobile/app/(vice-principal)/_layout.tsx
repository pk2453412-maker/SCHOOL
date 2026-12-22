import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  CheckSquare,
  LayoutDashboard,
  MoreHorizontal,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { invalidateVicePrincipal } from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function VicePrincipalLayout() {
  const { t } = useVpLocale();
  const caps = useMobileCapabilities();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateVicePrincipal(queryClient);
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="VICE_PRINCIPAL">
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
          name="operations"
          options={{
            title: t("Operations"),
            tabBarIcon: ({ color, size }) => (
              <Activity size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="academics"
          options={{
            title: t("Academics"),
            href: caps.canViewAcademics || caps.canViewTimetable || caps.canViewExams ? undefined : null,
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
          name="more"
          options={{
            title: t("More"),
            tabBarIcon: ({ color, size }) => (
              <MoreHorizontal size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen name="substitutions" options={{ href: null }} />
        <Tabs.Screen name="teachers" options={{ href: null }} />
        <Tabs.Screen name="students" options={{ href: null }} />
        <Tabs.Screen name="syllabus" options={{ href: null }} />
        <Tabs.Screen name="exams" options={{ href: null }} />
        <Tabs.Screen name="departments" options={{ href: null }} />
        <Tabs.Screen name="reports" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
