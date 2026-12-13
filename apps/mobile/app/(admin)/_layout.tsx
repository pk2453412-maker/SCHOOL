import React from "react";
import { Tabs } from "expo-router";
import { BarChart3, CheckCheck, LayoutDashboard, Menu, Users } from "lucide-react-native";
import { useAppLocale } from "@/localization/i18n";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function AdminTabsLayout() {
  const { colors } = useAppTheme();
  const { t } = useAppLocale();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("Overview"),
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="people"
        options={{
          title: t("People"),
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="approvals"
        options={{
          title: t("Approvals"),
          tabBarIcon: ({ color, size }) => <CheckCheck size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: t("Reports"),
          tabBarIcon: ({ color, size }) => <BarChart3 size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t("More"),
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      />

      <Tabs.Screen name="operations" options={{ href: null }} />
    </Tabs>
  );
}
