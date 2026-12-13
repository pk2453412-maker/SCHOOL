import React from "react";
import { Tabs } from "expo-router";
import { BookOpen, CreditCard, Home, Menu, MessageSquare } from "lucide-react-native";
import { useAppLocale } from "@/localization/i18n";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ParentTabsLayout() {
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
        name="academics"
        options={{
          title: t("Academics"),
          tabBarIcon: ({ color, size }) => <BookOpen size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="fees"
        options={{
          title: t("Fees"),
          tabBarIcon: ({ color, size }) => <CreditCard size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: t("Messages"),
          tabBarIcon: ({ color, size }) => <MessageSquare size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t("More"),
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      />

      <Tabs.Screen name="leave" options={{ href: null }} />
      <Tabs.Screen name="meetings" options={{ href: null }} />
      <Tabs.Screen name="payment-return" options={{ href: null }} />
      <Tabs.Screen name="transport-hostel" options={{ href: null }} />
      <Tabs.Screen name="documents" options={{ href: null }} />
    </Tabs>
  );
}
