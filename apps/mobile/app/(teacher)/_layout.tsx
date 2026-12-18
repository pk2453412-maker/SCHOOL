import React from "react";
import { Tabs } from "expo-router";
import { BookOpen, CheckSquare, ClipboardList, Home, Menu } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useAppLocale } from "@/localization/i18n";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function TeacherTabsLayout() {
  const { t } = useAppLocale();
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
            title: t("Attendance"),
            tabBarIcon: ({ color, size }) => (
              <CheckSquare size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="homework"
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

        <Tabs.Screen name="homework-create" options={{ href: null }} />
        <Tabs.Screen name="submission-review" options={{ href: null }} />
        <Tabs.Screen name="marks" options={{ href: null }} />
        <Tabs.Screen name="lesson-plans" options={{ href: null }} />
        <Tabs.Screen name="meetings" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
