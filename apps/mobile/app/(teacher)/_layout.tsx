import React from "react";
import { Tabs } from "expo-router";
import { BookOpen, CheckSquare, ClipboardList, Home, Menu } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useAppLocale } from "@/localization/i18n";
import { WorkspaceRouteGuard } from "@/navigation/guards";

import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { StudentTheme } from "@/features/student/StudentTheme";

export default function TeacherTabsLayout() {
  return <StudentTheme><TeacherTabs /></StudentTheme>;
}

function TeacherTabs() {
  const { t } = useAppLocale();
  const { canMarkTeacherAttendance } = useMobileCapabilities();
  const screenOptions = useMobileTabScreenOptions();

  return (
    <WorkspaceRouteGuard group="TEACHER">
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
          name="classes"
          options={{
            title: t("Classes"),
            tabBarIcon: ({ color, size }) => (
              <BookOpen size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="attendance"
          options={{
            href: canMarkTeacherAttendance ? undefined : null,
            title: t("Attendance"),
            tabBarIcon: ({ color, size }) => (
              <CheckSquare size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="tasks"
          options={{
            title: t("Tasks"),
            tabBarIcon: ({ color, size }) => (
              <ClipboardList size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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

        <Tabs.Screen name="schedule" options={{ href: null }} />
        <Tabs.Screen name="calendar" options={{ href: null }} />
        <Tabs.Screen name="classes/[id]" options={{ href: null }} />
        <Tabs.Screen name="students" options={{ href: null }} />
        <Tabs.Screen name="students/[id]" options={{ href: null }} />
        <Tabs.Screen name="attendance-history" options={{ href: null }} />
        <Tabs.Screen name="homework" options={{ href: null }} />
        <Tabs.Screen name="homework-create" options={{ href: null }} />
        <Tabs.Screen name="homework/[id]" options={{ href: null }} />
        <Tabs.Screen name="submission-review" options={{ href: null }} />
        <Tabs.Screen name="materials" options={{ href: null }} />
        <Tabs.Screen name="lesson-plans" options={{ href: null }} />
        <Tabs.Screen name="syllabus" options={{ href: null }} />
        <Tabs.Screen name="examinations" options={{ href: null }} />
        <Tabs.Screen name="marks" options={{ href: null }} />
        <Tabs.Screen name="quizzes" options={{ href: null }} />
        <Tabs.Screen name="analytics" options={{ href: null }} />
        <Tabs.Screen name="class-teacher" options={{ href: null }} />
        <Tabs.Screen name="announcements" options={{ href: null }} />
        <Tabs.Screen name="messages" options={{ href: null }} />
        <Tabs.Screen name="conversations/[id]" options={{ href: null }} />
        <Tabs.Screen name="meetings" options={{ href: null }} />
        <Tabs.Screen name="search" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
