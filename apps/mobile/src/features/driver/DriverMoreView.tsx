import React from "react";
import { View } from "react-native";
import { router } from "expo-router";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Bus,
  CalendarCheck,
  Clock,
  CloudUpload,
  FileText,
  Fuel,
  HelpCircle,
  History,
  MessageSquare,
  PackageSearch,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react-native";
import { ListRow, useAppTheme } from "@/design-system";
import { AppText, Badge, Card } from "./DriverUiAdapters";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { DriverShell } from "./DriverShell";
import { useDriverWorkspaceQuery } from "./driver-api";
import { useDriverStrings } from "./driver-locale";

export function DriverMoreView() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data } = useDriverWorkspaceQuery();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id ?? null;
  const allOps = useOfflineQueueStore((s) => s.operations);
  const pendingQueueCount = allOps.filter((op) => !schoolId || op.schoolId === schoolId).length;
  const perms = new Set(bootstrap?.capabilities?.permissions ?? []);

  const unreadNotifs = data?.notifications?.filter((n) => !n.readAt).length ?? 0;

  const items: Array<{
    key: string;
    label: string;
    subtitle: string;
    route: string;
    Icon: typeof Bus;
    badge?: string;
    visible: boolean;
  }> = [
    {
      key: "attendance",
      label: strings.more.attendance,
      subtitle: data?.todayAttendance?.status ?? "Check-in & Monthly Summary",
      route: "/(roles)/driver-attendance",
      Icon: CalendarCheck,
      visible: true,
    },
    {
      key: "vehicle",
      label: strings.more.myVehicle,
      subtitle: data?.vehicles[0]
        ? `${data.vehicles[0].vehicleNo} • ${data.vehicles[0].odometerKm} km`
        : "Vehicle specs & maintenance",
      route: "/(roles)/driver-vehicle",
      Icon: Bus,
      visible: true,
    },
    {
      key: "duty",
      label: strings.more.duties,
      subtitle: "Shifts, leave & duty change requests",
      route: "/(roles)/driver-duty",
      Icon: Clock,
      visible: perms.has("leave.view") || perms.has("transport.view") || true,
    },
    {
      key: "fuel",
      label: strings.more.fuelOdometer,
      subtitle: "Fuel register, receipts & odometer log",
      route: "/(roles)/driver-fuel",
      Icon: Fuel,
      visible: true,
    },
    {
      key: "expenses",
      label: strings.more.expenses,
      subtitle: "Submit operational toll, parking & repairs",
      route: "/(roles)/driver-fuel",
      Icon: Receipt,
      visible: true,
    },
    {
      key: "incidents",
      label: strings.more.incidents,
      subtitle: "Report vehicle problems & breakdowns",
      route: "/(roles)/driver-incidents",
      Icon: AlertTriangle,
      visible: true,
    },
    {
      key: "emergency",
      label: strings.more.emergencySos,
      subtitle: "SOS alerts & school emergency contacts",
      route: "/(roles)/driver-emergency",
      Icon: ShieldAlert,
      visible: true,
    },
    {
      key: "communication",
      label: strings.more.communication,
      subtitle: "Quick templates & Transport Manager dialer",
      route: "/(roles)/driver-communication",
      Icon: MessageSquare,
      visible: true,
    },
    {
      key: "documents",
      label: strings.more.documents,
      subtitle: "Driving licence, training & vehicle docs",
      route: "/(roles)/driver-documents",
      Icon: FileText,
      visible: true,
    },
    {
      key: "history",
      label: strings.more.history,
      subtitle: `${data?.history.length ?? 0} recent completed / delayed trips`,
      route: "/(roles)/driver-history",
      Icon: History,
      visible: true,
    },
    {
      key: "notifications",
      label: strings.more.notifications,
      subtitle: "Transport updates & duty reminders",
      route: "/(roles)/driver-notifications",
      Icon: Bell,
      badge: unreadNotifs > 0 ? String(unreadNotifs) : undefined,
      visible: perms.has("school.notifications.view") || true,
    },
    {
      key: "lostFound",
      label: strings.more.lostFound,
      subtitle: "Log & review unclaimed items left on bus",
      route: "/(roles)/driver-lost-found",
      Icon: PackageSearch,
      visible: true,
    },
    {
      key: "safety",
      label: strings.more.safetyTraining,
      subtitle: data?.driverProfile?.verification?.trainingCompleted
        ? "Safety SOP training acknowledged"
        : "Review & acknowledge transport SOPs",
      route: "/(roles)/driver-safety",
      Icon: ShieldCheck,
      visible: true,
    },
    {
      key: "offlineQueue",
      label: strings.more.offlineQueue,
      subtitle: `${pendingQueueCount} pending / conflicted offline operations`,
      route: "/(roles)/driver-offline-queue",
      Icon: CloudUpload,
      badge: pendingQueueCount > 0 ? String(pendingQueueCount) : undefined,
      visible: true,
    },
    {
      key: "workspace",
      label: strings.more.myWorkspace,
      subtitle: "Profile editor, leave balances & payslips",
      route: "/(roles)/driver-workspace",
      Icon: Briefcase,
      visible: true,
    },
    {
      key: "support",
      label: strings.more.helpSupport,
      subtitle: "Transport FAQ & dispatch contact desk",
      route: "/(roles)/driver-support",
      Icon: HelpCircle,
      visible: true,
    },
    {
      key: "settings",
      label: strings.more.settings,
      subtitle: "Language, dark theme, offline sync & sign out",
      route: "/(roles)/driver-settings",
      Icon: Settings,
      visible: true,
    },
  ].filter((item) => item.visible);

  return (
    <DriverShell activeTab="more" title={strings.more.title} data={data}>
      <Card variant="elevated">
        <View style={{ gap: 2 }}>
          <AppText variant="titleMedium" weight="700">
            {data?.driverProfile?.displayName ?? "Assigned Driver"}
          </AppText>
          <AppText variant="bodySmall" color={colors.textSecondary}>
            {data?.driverProfile?.employeeCode ?? "—"} • {data?.driverProfile?.branchName ?? "Branch"} •{" "}
            {data?.driverProfile?.academicSessionName ?? "Active Session"}
          </AppText>
        </View>
      </Card>

      <Card variant="outlined" padded={false}>
        <View style={{ paddingVertical: spacing.xs }}>
          {items.map((item, idx) => {
            const IconComp = item.Icon;
            return (
              <ListRow
                key={item.key}
                title={item.label}
                subtitle={item.subtitle}
                leading={
                  <IconComp
                    size={20}
                    color={item.key === "emergency" ? colors.error : colors.accent}
                  />
                }
                trailing={item.badge ? <Badge label={item.badge} tone="error" /> : undefined}
                showChevron
                showDivider={idx < items.length - 1}
                onPress={() => router.push(item.route as never)}
              />
            );
          })}
        </View>
      </Card>
    </DriverShell>
  );
}
