import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bus,
  Compass,
  LayoutDashboard,
  MapPin,
  MoreHorizontal,
} from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import {
  hasTransportPermission,
  invalidateTransportManager,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportManagerLayout() {
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const queryClient = useQueryClient();
  const screenOptions = useMobileTabScreenOptions();

  const canVehicles = hasTransportPermission(
    bootstrap,
    "transport.view",
    "transport.manage_vehicles",
    "transport.manage_documents",
  );
  const canMap = hasTransportPermission(
    bootstrap,
    "transport.view",
    "transport.manage_routes",
    "transport.manage_trips",
  );
  const canTrips = hasTransportPermission(
    bootstrap,
    "transport.view",
    "transport.manage_trips",
    "transport.record_attendance",
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") invalidateTransportManager(queryClient);
    });
    return () => sub.remove();
  }, [queryClient]);

  return (
    <WorkspaceRouteGuard group="TRANSPORT_MANAGER">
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
          name="vehicles"
          options={{
            title: t("Vehicles"),
            href: canVehicles ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <Bus size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="live-map"
          options={{
            title: t("Live Map"),
            href: canMap ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <MapPin size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
            ),
          }}
        />
        <Tabs.Screen
          name="trips"
          options={{
            title: t("Trips"),
            href: canTrips ? undefined : null,
            tabBarIcon: ({ color, size }) => (
              <Compass size={size} color={color} strokeWidth={TAB_ICON_STROKE} />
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
        <Tabs.Screen name="routes" options={{ href: null }} />
        <Tabs.Screen name="allocations" options={{ href: null }} />
        <Tabs.Screen name="drivers" options={{ href: null }} />
        <Tabs.Screen name="maintenance-fuel" options={{ href: null }} />
        <Tabs.Screen name="complaints-alerts" options={{ href: null }} />
        <Tabs.Screen name="reports" options={{ href: null }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
