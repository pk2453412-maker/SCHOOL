import React from "react";
import { Tabs } from "expo-router";
import { BookOpen, CheckSquare, Home, Menu, Users } from "lucide-react-native";
import { useAppLocale } from "@/localization/i18n";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function TeacherTabsLayout() {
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
          title: t("Home"),
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="classes"
        options={{
          title: t("Classes"),
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: t("Attendance"),
          tabBarIcon: ({ color, size }) => <CheckSquare size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="homework"
        options={{
          title: t("Homework"),
          tabBarIcon: ({ color, size }) => <BookOpen size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t("More"),
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      />

      <Tabs.Screen name="homework-create" options={{ href: null }} />
      <Tabs.Screen name="submission-review" options={{ href: null }} />
      <Tabs.Screen name="marks" options={{ href: null }} />
      <Tabs.Screen name="lesson-plans" options={{ href: null }} />
      <Tabs.Screen name="meetings" options={{ href: null }} />
    </Tabs>
  );
}
