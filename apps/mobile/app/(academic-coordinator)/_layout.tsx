import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart2,
  BookOpen,
  Calendar,
  LayoutDashboard,
  MoreHorizontal,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { invalidateCoordinator } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";

export default function AcademicCoordinatorLayout() {
  const { t } = useCoordinatorLocale();
  const caps = useMobileCapabilities();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateCoordinator(queryClient);
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="ACADEMIC_COORDINATOR">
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
            href: caps.canViewAcademics || caps.canViewHomeworkPlans ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <BookOpen size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="schedule"
          options={{
            title: t("Schedule"),
            href: caps.canViewTimetable || caps.canViewCalendar ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <Calendar size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="progress"
          options={{
            title: t("Progress"),
            href: caps.canViewAcademics || caps.canViewHomeworkPlans ? undefined : null,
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
        <Tabs.Screen name="lesson-plans" options={{ href: null }} />
        <Tabs.Screen name="syllabus" options={{ href: null }} />
        <Tabs.Screen name="timetables" options={{ href: null }} />
        <Tabs.Screen name="lms-resources" options={{ href: null }} />
        <Tabs.Screen name="question-bank" options={{ href: null }} />
        <Tabs.Screen name="reports" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
