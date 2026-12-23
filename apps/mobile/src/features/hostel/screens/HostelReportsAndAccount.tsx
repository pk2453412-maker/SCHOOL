import React, { useMemo, useState } from "react";
import { Share, View } from "react-native";
import { useRouter } from "expo-router";
import { useCameraPermissions } from "expo-camera";
import { BarChart3, Bell, Briefcase, Camera, Download, LogOut, Moon, Settings, Sun } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  ChartContainer,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { MyWorkspaceHubContent } from "@/components/workspace/RoleWorkspaceShell";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import {
  buildHostelReportCsv,
  generateOccupancyCsvReport,
  useHostelDerived,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { HostelShell } from "../HostelShell";

export type AccountReportMode = "reports" | "notifications" | "workspace" | "settings";

export function HostelReportsAndAccount({ mode = "reports" }: { mode?: AccountReportMode }) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const isOnline = useNetInfo().isConnected !== false;
  const preferences = usePreferencesStore();
  const [camPermission, requestCamPermission] = useCameraPermissions();

  const [hostelId, setHostelId] = useState("");
  const [reportCat, setReportCat] = useState<"OCCUPANCY" | "ATTENDANCE" | "MOVEMENT" | "MESS" | "OPERATIONS">("OCCUPANCY");
  const [notifFilter, setNotifFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [readOverrides, setReadOverrides] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);

  const exportCsv = async () => {
    if (!data) return;
    let csv = "";
    if (reportCat === "OCCUPANCY") {
      csv = generateOccupancyCsvReport(data);
    } else if (reportCat === "ATTENDANCE") {
      csv = buildHostelReportCsv({
        headers: ["Date", "Session", "Total", "Present", "Absent", "On Leave", "Outpass", "Locked"],
        rows: (data.attendanceHistory ?? []).map((h) => [h.date, h.session, h.total, h.present, h.absent, h.onLeave, h.outpass, h.locked ? "YES" : "NO"]),
      });
    } else if (reportCat === "MOVEMENT") {
      csv = buildHostelReportCsv({
        headers: ["Pass Number", "Pickup Person", "Purpose", "Status", "Valid Until"],
        rows: data.passes.map((p) => [p.passNumber, p.pickupPersonName, p.purpose, p.status, p.validUntil]),
      });
    } else {
      csv = buildHostelReportCsv({
        headers: ["Kind", "Title", "Priority", "Status", "Created At"],
        rows: data.records.map((r) => [r.kind, r.title, r.priority, r.status, r.createdAt]),
      });
    }
    await Share.share({ message: csv, title: `hostel-${reportCat.toLowerCase()}-report.csv` });
  };

  const notifications = useMemo(() => {
    const raw = data?.hostelNotifications ?? [];
    if (notifFilter === "UNREAD") return raw.filter((n) => !n.readAt && !readOverrides.has(n.id));
    return raw;
  }, [data?.hostelNotifications, notifFilter, readOverrides]);

  return (
    <HostelShell
      activeTab="more"
      title={
        mode === "reports"
          ? strings.modules.reports
          : mode === "notifications"
            ? strings.modules.notifications
            : mode === "workspace"
              ? strings.modules.myWorkspace
              : strings.modules.settings
      }
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      showBack
      isOffline={!isOnline}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      {mode === "reports" ? (
        query.isLoading && !data ? (
          <ListSkeleton rows={4} />
        ) : query.isError ? (
          <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !data ? null : (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {(["OCCUPANCY", "ATTENDANCE", "MOVEMENT", "MESS", "OPERATIONS"] as const).map((cat) => (
                <FilterChip key={cat} label={cat} selected={reportCat === cat} onPress={() => setReportCat(cat)} />
              ))}
            </View>

            {reportCat === "OCCUPANCY" ? (
              <ChartContainer
                title={strings.tr("Bed Availability & Occupancy", "बिस्तर उपलब्धता व आवंटन")}
                data={[
                  { label: strings.bedStatus.AVAILABLE, value: derived.occupancy.available },
                  { label: strings.bedStatus.OCCUPIED, value: derived.occupancy.occupied },
                  { label: strings.bedStatus.RESERVED, value: derived.occupancy.reserved },
                  { label: strings.bedStatus.MAINTENANCE, value: derived.occupancy.unavailable },
                  { label: strings.bedStatus.INACTIVE, value: derived.occupancy.inactive },
                ]}
              />
            ) : null}

            {reportCat === "ATTENDANCE" ? (
              <SurfaceGroup>
                {(data.attendanceHistory ?? []).slice(0, 10).map((row, idx, arr) => (
                  <ListRow
                    key={`${row.date}-${row.session}`}
                    title={`${row.date} · ${row.session}`}
                    subtitle={`Present ${row.present}/${row.total} · Absent ${row.absent} · Leave ${row.onLeave}`}
                    trailing={<StatusIndicator label={row.locked ? "Locked" : "Open"} tone={row.locked ? "success" : "info"} showIcon={false} />}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : null}

            {reportCat === "MOVEMENT" ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <MetricTile label={strings.tr("Total Leaves", "कुल छुट्टियाँ")} value={String(data.leaves.length)} />
                <MetricTile label={strings.tr("Total Outpasses", "कुल आउटपास")} value={String(data.passes.length)} />
                <MetricTile label={strings.tr("Active Released", "बाहर छात्र")} value={String(data.passes.filter((p) => p.status === "RELEASED").length)} />
              </View>
            ) : null}

            {reportCat === "MESS" ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <MetricTile label={strings.tr("Expected Meals", "अपेक्षित भोजन")} value={String(data.messSummary?.expectedMealCount ?? derived.allocations.length)} />
                <MetricTile label={strings.tr("Leave Exclusions", "छुट्टी कटौती")} value={String(data.messSummary?.approvedLeaveCount ?? 0)} />
              </View>
            ) : null}

            {reportCat === "OPERATIONS" ? (
              <ChartContainer
                title={strings.tr("Operational Record Distribution", "संचालन रिकॉर्ड विवरण")}
                data={[
                  { label: "Maintenance", value: data.records.filter((r) => r.kind === "MAINTENANCE").length },
                  { label: "Inspections", value: data.records.filter((r) => r.kind === "INSPECTION").length },
                  { label: "Housekeeping", value: data.records.filter((r) => r.kind === "HOUSEKEEPING").length },
                  { label: "Complaints", value: data.records.filter((r) => r.kind === "COMPLAINT").length },
                ]}
              />
            ) : null}

            {derived.capabilities.canExportReports ? (
              <AppButton label={strings.actions.exportCsv} onPress={() => void exportCsv()} />
            ) : null}
          </View>
        )
      ) : mode === "notifications" ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <FilterChip label={strings.tr("All", "सभी")} selected={notifFilter === "ALL"} onPress={() => setNotifFilter("ALL")} />
              <FilterChip label={strings.tr("Unread", "अपठित")} selected={notifFilter === "UNREAD"} onPress={() => setNotifFilter("UNREAD")} />
            </View>
            <AppButton
              compact
              variant="ghost"
              label={strings.tr("Mark all read", "सभी पढ़ा मानें")}
              onPress={() => setReadOverrides(new Set((data?.hostelNotifications ?? []).map((n) => n.id)))}
            />
          </View>
          {notifications.length === 0 ? (
            <EmptyState icon={<Bell size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />} title={strings.tr("No hostel notifications", "कोई सूचना नहीं")} />
          ) : (
            <SurfaceGroup>
              {notifications.map((n, idx, arr) => (
                <ListRow
                  key={n.id}
                  title={n.title}
                  subtitle={`${n.body} · ${n.createdAt.slice(0, 16).replace("T", " ")}`}
                  trailing={
                    <StatusIndicator
                      label={readOverrides.has(n.id) || n.readAt ? strings.tr("Read", "पढ़ा") : strings.tr("New", "नया")}
                      tone={readOverrides.has(n.id) || n.readAt ? "neutral" : n.severity === "URGENT" ? "error" : "info"}
                      showIcon={false}
                    />
                  }
                  showDivider={idx < arr.length - 1}
                  onPress={() => setReadOverrides((prev) => new Set(prev).add(n.id))}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : mode === "workspace" ? (
        <View style={{ gap: spacing.md }}>
          {data?.employeeSelfSummary ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <MetricTile label={strings.tr("Attendance Today", "आज उपस्थिति")} value={data.employeeSelfSummary.attendanceToday ?? "PENDING"} />
              <MetricTile label={strings.tr("Leave Balance", "शेष अवकाश")} value={String(data.employeeSelfSummary.leaveBalances.reduce((s, b) => s + b.availableDays, 0))} />
            </View>
          ) : null}
          <MyWorkspaceHubContent />
        </View>
      ) : (
        /* SETTINGS */
        <View style={{ gap: spacing.md }}>
          <SurfaceGroup>
            <ListRow title={strings.tr("Warden", "वार्डन")} subtitle={data?.wardenProfile?.displayName ?? bootstrap?.user.fullName ?? "-"} />
            <ListRow title={strings.tr("Assigned Hostel", "नियत छात्रावास")} subtitle={derived.activeHostel?.name ?? "-"} />
            <ListRow
              title={strings.tr("Language", "भाषा")}
              trailing={
                <AppButton
                  compact
                  variant="secondary"
                  label={preferences.language === "hi" ? "हिंदी (Switch EN)" : "English (हिंदी चुनें)"}
                  onPress={() => preferences.setLanguage(preferences.language === "hi" ? "en" : "hi")}
                />
              }
            />
            <ListRow
              title={strings.tr("Theme", "थीम")}
              trailing={
                <AppButton
                  compact
                  variant="secondary"
                  label={preferences.themeMode === "dark" ? strings.tr("Dark", "डार्क") : strings.tr("Light", "लाइट")}
                  onPress={() => preferences.setThemeMode(preferences.themeMode === "dark" ? "light" : "dark")}
                />
              }
            />
            <ListRow
              title={strings.tr("Camera permission (QR)", "कैमरा अनुमति")}
              trailing={
                <AppButton
                  compact
                  variant="secondary"
                  label={camPermission?.granted ? strings.tr("Granted", "अनुमति प्राप्त") : strings.tr("Check / Grant", "अनुमति दें")}
                  onPress={() => void requestCamPermission()}
                />
              }
              showDivider={false}
            />
          </SurfaceGroup>
          <AppButton
            variant="outline"
            label={strings.tr("Sign out", "लॉगआउट करें")}
            onPress={() =>
              void performSecureLogout({
                clearSchoolSelection: false,
                onNavigate: (fallback?: string) =>
                  router.replace((fallback ?? getFallbackRouteForUnauthenticated()) as never),
              })
            }
          />
        </View>
      )}
    </HostelShell>
  );
}
