import React from "react";
import { Tabs } from "expo-router";
import { BookOpen, CreditCard, Home, Megaphone, Menu } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useAppLocale } from "@/localization/i18n";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function ParentTabsLayout() {
  const { t } = useAppLocale();
  const screenOptions = useMobileTabScreenOptions();

  return (
    <WorkspaceRouteGuard group="PARENT">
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
          name="academics"
          options={{
            title: t("Academics"),
            tabBarIcon: ({ color, size }) => (
              <BookOpen size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="fees"
          options={{
            title: t("Fees"),
            tabBarIcon: ({ color, size }) => (
              <CreditCard size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="messages"
          options={{
            title: t("Updates"),
            tabBarIcon: ({ color, size }) => (
              <Megaphone size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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

        <Tabs.Screen name="child-profile" options={{ href: null }} />
        <Tabs.Screen name="attendance" options={{ href: null }} />
        <Tabs.Screen name="leave" options={{ href: null }} />
        <Tabs.Screen name="timetable" options={{ href: null }} />
        <Tabs.Screen name="homework" options={{ href: null }} />
        <Tabs.Screen name="homework/[id]" options={{ href: null }} />
        <Tabs.Screen name="performance" options={{ href: null }} />
        <Tabs.Screen name="examinations" options={{ href: null }} />
        <Tabs.Screen name="payment-return" options={{ href: null }} />
        <Tabs.Screen name="conversations/[id]" options={{ href: null }} />
        <Tabs.Screen name="meetings" options={{ href: null }} />
        <Tabs.Screen name="calendar" options={{ href: null }} />
        <Tabs.Screen name="transport-hostel" options={{ href: null }} />
        <Tabs.Screen name="library" options={{ href: null }} />
        <Tabs.Screen name="documents" options={{ href: null }} />
        <Tabs.Screen name="search" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
