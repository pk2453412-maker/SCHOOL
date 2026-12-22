import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  BookOpen,
  House,
  MoreHorizontal,
  ReceiptIndianRupee,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { invalidateAccountant } from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function AccountantTabsLayout() {
  const { t } = useAccountantLocale();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateAccountant(queryClient);
    });
    return () => listener.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="ACCOUNTANT">
      <Tabs backBehavior="history" screenOptions={screenOptions}>
        <Tabs.Screen
          name="index"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color, size }) => (
              <House size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="fees"
          options={{
            title: t("Fees"),
            tabBarIcon: ({ color, size }) => (
              <ReceiptIndianRupee size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="accounts"
          options={{
            title: t("Accounts"),
            tabBarIcon: ({ color, size }) => (
              <BookOpen size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: t("Reports"),
            tabBarIcon: ({ color, size }) => (
              <BarChart3 size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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

        <Tabs.Screen name="add-expense" options={{ href: null }} />
        <Tabs.Screen name="add-income" options={{ href: null }} />
        <Tabs.Screen name="refunds" options={{ href: null }} />
        <Tabs.Screen name="journal-create" options={{ href: null }} />
        <Tabs.Screen name="reconciliation" options={{ href: null }} />
        <Tabs.Screen name="budgets" options={{ href: null }} />
        <Tabs.Screen name="procurement" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
