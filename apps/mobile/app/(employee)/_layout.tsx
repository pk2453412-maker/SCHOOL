import React from "react";
import { Tabs } from "expo-router";
import { CalendarClock, CalendarOff, Home, User } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useAppLocale } from "@/localization/i18n";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function EmployeeTabsLayout() {
  const { t } = useAppLocale();
  const screenOptions = useMobileTabScreenOptions();

  return (
    <WorkspaceRouteGuard group="EMPLOYEE">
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
          name="attendance"
          options={{
            title: t("Attendance"),
            tabBarIcon: ({ color, size }) => (
              <CalendarClock size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="leave"
          options={{
            title: t("Requests"),
            tabBarIcon: ({ color, size }) => (
              <CalendarOff size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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

        <Tabs.Screen name="tasks" options={{ href: null }} />
        <Tabs.Screen name="more" options={{ href: null }} />
        <Tabs.Screen name="payslips" options={{ href: null }} />
        <Tabs.Screen name="documents" options={{ href: null }} />
        <Tabs.Screen name="assets" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
