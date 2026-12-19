import React from "react";
import { Tabs } from "expo-router";
import { BarChart3, BookOpen, CheckSquare, Home, User } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useAppLocale } from "@/localization/i18n";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function StudentTabsLayout() {
  const { t } = useAppLocale();
  const screenOptions = useMobileTabScreenOptions();

  return (
    <WorkspaceRouteGuard group="STUDENT">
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
          name="learning"
          options={{
            title: t("Classes"),
            tabBarIcon: ({ color, size }) => (
              <BookOpen size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="homework"
          options={{
            title: t("Tasks"),
            tabBarIcon: ({ color, size }) => (
              <CheckSquare size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="results"
          options={{
            title: t("Results"),
            tabBarIcon: ({ color, size }) => (
              <BarChart3 size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t("Profile"),
            tabBarIcon: ({ color, size }) => (
              <User size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />

        <Tabs.Screen name="calendar" options={{ href: null }} />
        <Tabs.Screen name="materials" options={{ href: null }} />
        <Tabs.Screen name="subjects/[id]" options={{ href: null }} />
        <Tabs.Screen name="courses/[id]" options={{ href: null }} />
        <Tabs.Screen name="lessons/[id]" options={{ href: null }} />
        <Tabs.Screen name="homework/[id]" options={{ href: null }} />
        <Tabs.Screen name="quizzes" options={{ href: null }} />
        <Tabs.Screen name="quiz/[id]" options={{ href: null }} />
        <Tabs.Screen name="attendance" options={{ href: null }} />
        <Tabs.Screen name="examinations" options={{ href: null }} />
        <Tabs.Screen name="examinations/[id]" options={{ href: null }} />
        <Tabs.Screen name="id-card" options={{ href: null }} />
        <Tabs.Screen name="certificates" options={{ href: null }} />
        <Tabs.Screen name="documents" options={{ href: null }} />
        <Tabs.Screen name="campus" options={{ href: null }} />
        <Tabs.Screen name="notices" options={{ href: null }} />
        <Tabs.Screen name="teachers" options={{ href: null }} />
        <Tabs.Screen name="search" options={{ href: null }} />
        <Tabs.Screen name="fees" options={{ href: null }} />
        <Tabs.Screen name="more" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
