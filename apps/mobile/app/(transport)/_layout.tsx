import React, { useEffect } from "react";
import { AppState } from "react-native";
import { Tabs } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bus, Clock, Home, LayoutGrid, MapPin } from "lucide-react-native";
import { TAB_ICON_STROKE, useMobileTabScreenOptions } from "@/design-system/layouts/AppBar";
import {
  hasTransportPermission,
  invalidateTransportManager,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportManagerTabLayout() {
  const tabScreenOptions = useMobileTabScreenOptions();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const queryClient = useQueryClient();

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        invalidateTransportManager(queryClient);
      }
    });
    return () => sub.remove();
  }, [queryClient]);

  const canLiveMap = hasTransportPermission(
    bootstrap,
    "transport.view",
    "transport.track",
    "transport.manage_routes",
    "transport.manage_trips",
  );
  const canTrips = hasTransportPermission(
    bootstrap,
    "transport.view",
    "transport.manage_trips",
    "transport.record_attendance",
  );
  const canFleet = hasTransportPermission(
    bootstrap,
    "transport.view",
    "transport.manage_vehicles",
    "transport.manage_drivers",
    "transport.manage_maintenance",
    "transport.manage_fuel",
    "transport.manage_documents",
  );

  return (
    <WorkspaceRouteGuard group="TRANSPORT_MANAGER">
      <Tabs screenOptions={tabScreenOptions}>
        {/* Primary 5 Bottom Tabs */}
        <Tabs.Screen
          name="index"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color }) => <Home size={20} color={color} strokeWidth={TAB_ICON_STROKE} />,
          }}
        />
        <Tabs.Screen
          name="live-map"
          options={{
            title: t("Live Map"),
            href: canLiveMap ? "/(transport)/live-map" : null,
            tabBarIcon: ({ color }) => <MapPin size={20} color={color} strokeWidth={TAB_ICON_STROKE} />,
          }}
        />
        <Tabs.Screen
          name="trips"
          options={{
            title: t("Trips"),
            href: canTrips ? "/(transport)/trips" : null,
            tabBarIcon: ({ color }) => <Clock size={20} color={color} strokeWidth={TAB_ICON_STROKE} />,
          }}
        />
        <Tabs.Screen
          name="fleet"
          options={{
            title: t("Fleet"),
            href: canFleet ? "/(transport)/fleet" : null,
            tabBarIcon: ({ color }) => <Bus size={20} color={color} strokeWidth={TAB_ICON_STROKE} />,
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: t("More"),
            tabBarIcon: ({ color }) => <LayoutGrid size={20} color={color} strokeWidth={TAB_ICON_STROKE} />,
          }}
        />

        {/* Hidden Focused Operational Sub-screens (Navigated via Cards, Quick Actions, Fleet Hub & More) */}
        <Tabs.Screen name="vehicles" options={{ href: null, title: t("Vehicles") }} />
        <Tabs.Screen name="vehicle-docs" options={{ href: null, title: t("Vehicle Documents") }} />
        <Tabs.Screen name="drivers" options={{ href: null, title: t("Drivers") }} />
        <Tabs.Screen name="driver-attendance" options={{ href: null, title: t("Driver & Conductor Attendance") }} />
        <Tabs.Screen name="conductors" options={{ href: null, title: t("Conductors") }} />
        <Tabs.Screen name="maintenance" options={{ href: null, title: t("Maintenance") }} />
        <Tabs.Screen name="fuel" options={{ href: null, title: t("Fuel") }} />
        <Tabs.Screen name="maintenance-fuel" options={{ href: null, title: t("Maintenance & Fuel") }} />
        <Tabs.Screen name="routes" options={{ href: null, title: t("Routes") }} />
        <Tabs.Screen name="stops" options={{ href: null, title: t("Bus Stops") }} />
        <Tabs.Screen name="allocations" options={{ href: null, title: t("Student Allocation") }} />
        <Tabs.Screen name="requests" options={{ href: null, title: t("Transport Requests") }} />
        <Tabs.Screen name="fees" options={{ href: null, title: t("Transport Fees") }} />
        <Tabs.Screen name="expenses" options={{ href: null, title: t("Expenses") }} />
        <Tabs.Screen name="emergency" options={{ href: null, title: t("Emergency Center") }} />
        <Tabs.Screen name="incidents" options={{ href: null, title: t("Incidents") }} />
        <Tabs.Screen name="complaints-alerts" options={{ href: null, title: t("Complaints") }} />
        <Tabs.Screen name="events" options={{ href: null, title: t("Events & Special Trips") }} />
        <Tabs.Screen name="communication" options={{ href: null, title: t("Communication") }} />
        <Tabs.Screen name="notifications" options={{ href: null, title: t("Notifications") }} />
        <Tabs.Screen name="reports" options={{ href: null, title: t("Reports") }} />
        <Tabs.Screen name="my-workspace" options={{ href: null, title: t("My Workspace") }} />
        <Tabs.Screen name="settings" options={{ href: null, title: t("Settings") }} />
      </Tabs>
    </WorkspaceRouteGuard>
  );
}
