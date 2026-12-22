import React from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Briefcase,
  Bus,
  CalendarDays,
  CreditCard,
  FileBarChart2,
  FileCheck,
  Inbox,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Receipt,
  Route as RouteIcon,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react-native";
import {
  AppScreen,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { ActionListRow } from "@/features/transport-manager/TransportDesignAdapters";
import { hasTransportPermission } from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportMoreScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const canRoutes = hasTransportPermission(bootstrap, "transport.view", "transport.manage_routes");
  const canAssign = hasTransportPermission(bootstrap, "transport.view", "transport.assign_students");
  const canReports = hasTransportPermission(bootstrap, "transport.view", "transport.export");

  return (
    <AppScreen>
      <ScreenHeader title={t("More")} subtitle={t("Transport Command")} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}>
        <SectionHeader title={t("Routes & Student Allocation")} />
        <SurfaceGroup>
          {canRoutes ? (
            <ActionListRow
              title={t("Routes")}
              subtitle="Route creation, versioning, diversion & stop sequence"
              leftIcon={<RouteIcon size={18} color={colors.accent} />}
              onPress={() => router.push("/(transport)/routes")}
            />
          ) : null}
          {canRoutes ? (
            <ActionListRow
              title={t("Bus Stops")}
              subtitle="Landmarks, localities, GPS coordinates & waiting times"
              leftIcon={<MapPin size={18} color={colors.accent} />}
              onPress={() => router.push("/(transport)/stops")}
            />
          ) : null}
          {canAssign ? (
            <ActionListRow
              title={t("Student Allocation")}
              subtitle="Pickup/drop enrollment, suspension, resume & capacity guard"
              leftIcon={<Users size={18} color={colors.accent} />}
              onPress={() => router.push("/(transport)/allocations")}
            />
          ) : null}
          {canAssign ? (
            <ActionListRow
              title={t("Transport Requests")}
              subtitle="Review 12 request categories & capacity/fee impact"
              leftIcon={<Inbox size={18} color={colors.accent} />}
              onPress={() => router.push("/(transport)/requests")}
            />
          ) : null}
          <ActionListRow
            title={t("Events & Special Trips")}
            subtitle="Educational tours, sports, exam & special event buses"
            leftIcon={<CalendarDays size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/events")}
          />
        </SurfaceGroup>

        <SectionHeader title="Safety, Emergencies & Communication" />
        <SurfaceGroup>
          <ActionListRow
            title={t("Emergency Center")}
            subtitle="Active SOS alerts, breakdown dispatch & escalation"
            leftIcon={<ShieldAlert size={18} color={colors.error} />}
            onPress={() => router.push("/(transport)/emergency")}
          />
          <ActionListRow
            title={t("Incidents")}
            subtitle="Confidential accident & incident reporting (TRN-INC)"
            leftIcon={<MessageSquareWarning size={18} color={colors.warningText} />}
            onPress={() => router.push("/(transport)/incidents")}
          />
          <ActionListRow
            title={t("Complaints")}
            subtitle="Parent & route complaints linked with Reception"
            leftIcon={<MessageSquareWarning size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/complaints-alerts")}
          />
          <ActionListRow
            title={t("Communication")}
            subtitle="14 templates for parents, drivers, conductors & admins"
            leftIcon={<Megaphone size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/communication")}
          />
          <ActionListRow
            title={t("Notifications")}
            subtitle="19 alert categories with privacy-safe lock screen copy"
            leftIcon={<Bell size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/notifications")}
          />
        </SurfaceGroup>

        <SectionHeader title="Expenses, Fees & Reports" />
        <SurfaceGroup>
          <ActionListRow
            title={t("Expenses")}
            subtitle="Submit operational bills synced to Accounts approval"
            leftIcon={<Receipt size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/expenses")}
          />
          <ActionListRow
            title={t("Transport Fees")}
            subtitle="Read-only route/stop fee slabs & active fee summary"
            leftIcon={<CreditCard size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/fees")}
          />
          {canReports ? (
            <ActionListRow
              title={t("Reports")}
              subtitle="Fleet, route, fuel efficiency, safety charts & exports"
              leftIcon={<FileBarChart2 size={18} color={colors.accent} />}
              onPress={() => router.push("/(transport)/reports")}
            />
          ) : null}
          <ActionListRow
            title={t("Vehicle Documents")}
            subtitle="Certificates, 30/15/7/1d reminders & renewal uploads"
            leftIcon={<FileCheck size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/vehicle-docs")}
          />
          <ActionListRow
            title={t("Vehicles")}
            subtitle="Full vehicle profiles, ownership & GPS references"
            leftIcon={<Bus size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/vehicles")}
          />
        </SurfaceGroup>

        <SectionHeader title="Personal & Preferences" />
        <SurfaceGroup>
          <ActionListRow
            title={t("My Workspace")}
            subtitle="Personal attendance, ID card, leave, tasks & gated slips"
            leftIcon={<Briefcase size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/my-workspace")}
          />
          <ActionListRow
            title={t("Settings")}
            subtitle="School branding, EN/HI, light/dark mode, map & logout"
            leftIcon={<Settings size={18} color={colors.accent} />}
            onPress={() => router.push("/(transport)/settings")}
          />
        </SurfaceGroup>

        <View style={{ height: 12 }} />
      </ScrollView>
    </AppScreen>
  );
}
