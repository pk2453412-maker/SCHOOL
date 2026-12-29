import React, { useEffect } from "react";
import { AppState, View } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Barcode, BookOpen, House, ListChecks, MoreHorizontal } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import { useLibraryLocale } from "@/features/librarian/library-locale";
import { invalidateLibrary } from "@/features/librarian/library-api";
import { useAppTheme } from "@/design-system";
import { WorkspaceRouteGuard } from "@/navigation/guards";

export default function LibrarianTabsLayout() {
  const { t } = useLibraryLocale();
  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateLibrary(queryClient);
    });
    return () => listener.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="LIBRARIAN">
      <Tabs backBehavior="history" screenOptions={{...screenOptions,tabBarActiveTintColor:colors.scheme === "dark" ? "#9de4c0" : "#145a46"}}>
        <Tabs.Screen name="index" options={{ title: t("Home"), tabBarIcon: ({ color, size }) => <House size={size} color={color} strokeWidth={TAB_ICON_STROKE} /> }} />
        <Tabs.Screen name="catalog" options={{ title: t("Catalog"), tabBarIcon: ({ color, size }) => <BookOpen size={size} color={color} strokeWidth={TAB_ICON_STROKE} /> }} />
        <Tabs.Screen name="scan" options={{ title: t("Scan"), tabBarIcon: ({ size }) => (
          <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, backgroundColor: "#145a46" }}>
            <Barcode size={size} color="#ffffff" strokeWidth={TAB_ICON_STROKE} />
          </View>
        ) }} />
        <Tabs.Screen name="loans" options={{ title: t("Loans"), tabBarIcon: ({ color, size }) => <ListChecks size={size} color={color} strokeWidth={TAB_ICON_STROKE} /> }} />
        <Tabs.Screen name="more" options={{ title: t("More"), tabBarIcon: ({ color, size }) => <MoreHorizontal size={size} color={color} strokeWidth={TAB_ICON_STROKE} /> }} />
        <Tabs.Screen name="fines" options={{ href: null }} />
        <Tabs.Screen name="stock-verification" options={{ href: null }} />
        <Tabs.Screen name="catalog/[titleId]" options={{ href: null }} />
        <Tabs.Screen name="members" options={{ href: null }} />
        <Tabs.Screen name="tools" options={{ href: null }} />
        <Tabs.Screen name="book-edit" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
