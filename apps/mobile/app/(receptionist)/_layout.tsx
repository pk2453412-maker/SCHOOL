import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  LayoutDashboard,
  MessageSquare,
  MoreHorizontal,
  UserCheck,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import {
  hasReceptionPermission,
  invalidateReceptionist,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function ReceptionistLayout() {
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  const canVisitors = hasReceptionPermission(bootstrap, "visitors.view", "visitors.create");
  const canEnquiries = hasReceptionPermission(
    bootstrap,
    "school.admission_enquiries.view",
    "school.contact_enquiries.view",
    "school.admission_applications.view",
    "school.communication.inbox.view",
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateReceptionist(queryClient);
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="RECEPTIONIST">
      <Tabs backBehavior="history" screenOptions={screenOptions}>
        <Tabs.Screen
          name="index"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color, size }) => (
              <LayoutDashboard size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="visitors"
          options={{
            title: t("Visitors"),
            href: canVisitors ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <UserCheck size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="enquiries"
          options={{
            title: t("Enquiries"),
            href: canEnquiries ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <MessageSquare size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="appointments"
          options={{
            title: t("Appointments"),
            href: canVisitors ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <CalendarClock size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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
        <Tabs.Screen name="pickup-releases" options={{ href: null }} />
        <Tabs.Screen name="lost-found" options={{ href: null }} />
        <Tabs.Screen name="directory" options={{ href: null }} />
        <Tabs.Screen name="reports" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
