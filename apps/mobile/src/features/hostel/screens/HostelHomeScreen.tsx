import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  ArrowLeftRight,
  BedDouble,
  Building2,
  ClipboardCheck,
  FileText,
  Megaphone,
  QrCode,
  Search,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
  UtensilsCrossed,
  Wrench,
} from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  ChartContainer,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  ProgressBar,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAuthStore } from "@/stores/auth.store";
import {
  createHostelCapabilities,
  invalidateHostelQueries,
  useHostelDerived,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { HostelOfflinePanel } from "../HostelOfflinePanel";
import { HostelShell } from "../HostelShell";
import { useQueryClient } from "@tanstack/react-query";

export function HostelHomeScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [hostelId, setHostelId] = useState("");
  const [draftRevision, setDraftRevision] = useState(0);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);
  const caps = useMemo(() => createHostelCapabilities(data?.permissions), [data?.permissions]);
  const summary = data?.todaySummary;

  const draftScope = [
    bootstrap?.school.id ?? "",
    bootstrap?.user.id ?? "",
    bootstrap?.branch.currentBranch?.id ?? "",
  ].join(":");

  const occupancyPct =
    derived.occupancy.total > 0
      ? Math.round((derived.occupancy.occupied / derived.occupancy.total) * 100)
      : 0;

  const quickActions = [
    {
      label: strings.tr("Take Attendance", "उपस्थिति लें"),
      route: "/(roles)/hostel-attendance",
      Icon: ClipboardCheck,
      show: caps.canMarkAttendance,
    },
    {
      label: strings.tr("Scan Student QR", "विद्यार्थी QR स्कैन"),
      route: "/(roles)/hostel-qr-scan",
      Icon: QrCode,
      show: caps.canMarkAttendance || caps.canIssueOutpass,
    },
    {
      label: strings.tr("Search Student", "विद्यार्थी खोजें"),
      route: "/(roles)/hostel-students",
      Icon: Search,
      show: caps.canViewHostel,
    },
    {
      label: strings.tr("Allocate Room", "कमरा आवंटन"),
      route: "/(roles)/hostel-allocate",
      Icon: UserPlus,
      show: caps.canAllocate,
    },
    {
      label: strings.tr("Transfer Student", "कमरा स्थानांतरण"),
      route: "/(roles)/hostel-transfers",
      Icon: ArrowLeftRight,
      show: caps.canTransfer,
    },
    {
      label: strings.tr("Issue Outpass", "आउटपास जारी करें"),
      route: "/(roles)/hostel-requests?focus=outpasses",
      Icon: FileText,
      show: caps.canIssueOutpass,
    },
    {
      label: strings.tr("Review Leave", "छुट्टी समीक्षा"),
      route: "/(roles)/hostel-requests?focus=leaves",
      Icon: UserCheck,
      show: caps.canApproveLeave,
    },
    {
      label: strings.tr("Register Visitor", "आगंतुक दर्ज करें"),
      route: "/(roles)/hostel-visitors",
      Icon: Users,
      show: caps.canManageVisitors,
    },
    {
      label: strings.tr("Night Roll Call", "रात्रि हाजिरी"),
      route: "/(roles)/hostel-night-rollcall",
      Icon: BedDouble,
      show: caps.canMarkAttendance,
    },
    {
      label: strings.tr("Report Maintenance", "रखरखाव अनुरोध"),
      route: "/(roles)/hostel-maintenance",
      Icon: Wrench,
      show: caps.canInspectMaintenance,
    },
    {
      label: strings.tr("Mess Menu", "भोजन सूची"),
      route: "/(roles)/hostel-mess",
      Icon: UtensilsCrossed,
      show: caps.canManageMess || caps.canViewHostel,
    },
    {
      label: strings.tr("Complaints", "शिकायतें"),
      route: "/(roles)/hostel-safety?focus=complaints",
      Icon: AlertTriangle,
      show: caps.canManageComplaints || caps.canViewHostel,
    },
    {
      label: strings.tr("Send Notice", "सूचना भेजें"),
      route: "/(roles)/hostel-community",
      Icon: Megaphone,
      show: caps.canManageNotices,
    },
    {
      label: strings.tr("Emergency", "आपातकाल"),
      route: "/(roles)/hostel-safety?focus=emergency",
      Icon: ShieldAlert,
      show: caps.canManageEmergency || caps.canViewHostel,
    },
  ].filter((a) => a.show);

  return (
    <HostelShell
      activeTab="home"
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      isOffline={!isOnline}
      refreshing={query.isRefetching}
      onRefresh={() => {
        setDraftRevision((r) => r + 1);
        void query.refetch();
      }}
    >
      {query.isLoading && !data ? (
        <DashboardSkeleton />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data || data.hostels.length === 0 ? (
        <EmptyState
          icon={<Building2 size={20} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
          title={strings.tr("No hostel assigned", "कोई छात्रावास नियत नहीं")}
          description={strings.tr(
            "Ask your school administrator to assign you to an active hostel.",
            "सक्रिय छात्रावास नियत करने के लिए विद्यालय प्रशासन से संपर्क करें।",
          )}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <HostelOfflinePanel
            scope={draftScope}
            revision={draftRevision}
            onSynced={() => invalidateHostelQueries(qc)}
          />

          {/* Important Alerts */}
          {(data.importantAlerts ?? []).length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={strings.tr("Important Alerts", "महत्वपूर्ण चेतावनियाँ")} />
              <SurfaceGroup>
                {data.importantAlerts!.map((alert, idx, arr) => (
                  <ListRow
                    key={alert.id}
                    title={strings.isHindi ? alert.titleHi : alert.titleEn}
                    subtitle={
                      alert.count > 0
                        ? `${strings.tr("Items", "संख्या")}: ${alert.count}`
                        : strings.tr("Tap to inspect", "जाँचने के लिए टैप करें")
                    }
                    leading={
                      <ShieldAlert
                        size={18}
                        color={alert.severity === "CRITICAL" ? colors.error : colors.warningText}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      <StatusIndicator
                        label={alert.severity}
                        tone={alert.severity === "CRITICAL" ? "error" : "warning"}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => {
                      const s = alert.targetScreen;
                      if (s.includes("exceptions")) router.push("/(roles)/hostel-exceptions" as never);
                      else if (s.includes("night")) router.push("/(roles)/hostel-night-rollcall" as never);
                      else if (s.includes("emergency")) router.push("/(roles)/hostel-safety?focus=emergency" as never);
                      else if (s.includes("maintenance")) router.push("/(roles)/hostel-maintenance" as never);
                      else if (s.includes("complaints")) router.push("/(roles)/hostel-safety?focus=complaints" as never);
                      else if (s.includes("visitors")) router.push("/(roles)/hostel-visitors" as never);
                      else if (s.includes("welfare")) router.push("/(roles)/hostel-safety?focus=welfare" as never);
                      else router.push("/(roles)/hostel-requests" as never);
                    }}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Hostel Overview */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={strings.tr("Hostel Overview", "छात्रावास सारांश")}
              actionLabel={strings.tr("View Rooms", "कमरे देखें")}
              onActionPress={() => router.push("/(roles)/hostel-rooms" as never)}
            />
            <SurfaceGroup>
              <View style={{ padding: spacing.md, gap: spacing.xs }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <AppText variant="bodyMedium">
                    {strings.tr("Occupancy Rate", "आवंटन प्रतिशत")}
                  </AppText>
                  <AppText variant="sectionTitle" tabular color={colors.accent}>
                    {occupancyPct}%
                  </AppText>
                </View>
                <ProgressBar progress={occupancyPct / 100} tone="accent" />
                <AppText variant="micro" tone="secondary" tabular>
                  {derived.occupancy.occupied} / {derived.occupancy.total} {strings.tr("beds occupied", "बिस्तर आवंटित")}
                </AppText>
              </View>
            </SurfaceGroup>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <MetricTile
                label={strings.tr("Residents", "निवासी")}
                value={String(summary?.totalResidents ?? derived.allocations.length)}
                onPress={() => router.push("/(roles)/hostel-students" as never)}
              />
              <MetricTile
                label={strings.tr("Buildings / Floors", "भवन / मंजिल")}
                value={`${summary?.totalBuildings ?? derived.buildings.length} / ${summary?.totalFloors ?? derived.floors.length}`}
                onPress={() => router.push("/(roles)/hostel-buildings" as never)}
              />
              <MetricTile
                label={strings.tr("Rooms", "कमरे")}
                value={String(summary?.totalRooms ?? derived.rooms.length)}
                onPress={() => router.push("/(roles)/hostel-rooms" as never)}
              />
              <MetricTile
                label={strings.bedStatus.AVAILABLE}
                value={String(derived.occupancy.available)}
                tone="success"
                onPress={() => router.push("/(roles)/hostel-rooms?bedStatus=AVAILABLE" as never)}
              />
              <MetricTile
                label={strings.bedStatus.RESERVED}
                value={String(derived.occupancy.reserved)}
                tone="warning"
                onPress={() => router.push("/(roles)/hostel-rooms?bedStatus=RESERVED" as never)}
              />
              <MetricTile
                label={strings.tr("Maint. Rooms", "रखरखाव कमरे")}
                value={String(summary?.roomsUnderMaintenance ?? 0)}
                tone={(summary?.roomsUnderMaintenance ?? 0) > 0 ? "error" : undefined}
                onPress={() => router.push("/(roles)/hostel-maintenance" as never)}
              />
            </View>
          </View>

          {/* Today's Student Overview */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={strings.tr("Today's Student Status", "आज की विद्यार्थी स्थिति")}
              actionLabel={strings.modules.nightRollCall}
              onActionPress={() => router.push("/(roles)/hostel-night-rollcall" as never)}
            />
            <ChartContainer
              title={strings.tr("Live Presence Breakdown", "वर्तमान उपस्थिति विवरण")}
              dateRange={data.asOf.slice(0, 10)}
              data={[
                { label: strings.presenceStatus.PRESENT, value: summary?.confirmedPresent ?? 0 },
                { label: strings.presenceStatus.ON_LEAVE, value: summary?.onApprovedLeave ?? 0 },
                { label: strings.presenceStatus.OUTPASS_ACTIVE, value: summary?.activeOutpass ?? 0 },
                { label: strings.tr("Temp. Outside", "अस्थायी बाहर"), value: summary?.temporarilyOutside ?? 0 },
                { label: strings.tr("Returned Today", "आज लौटे"), value: summary?.returnedToday ?? 0 },
                { label: strings.tr("Pending Att.", "उपस्थिति बाकी"), value: summary?.pendingAttendance ?? 0 },
                { label: strings.tr("Exceptions", "अपवाद"), value: summary?.unresolvedAbsences ?? 0 },
              ]}
            />
          </View>

          {/* Pending Responsibilities */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={strings.tr("Pending Responsibilities", "लंबित जिम्मेदारियाँ")} />
            <SurfaceGroup>
              {[
                {
                  title: strings.tr("Leave requests", "छुट्टी के आवेदन"),
                  count: summary?.pendingLeaves ?? 0,
                  route: "/(roles)/hostel-requests?focus=leaves",
                },
                {
                  title: strings.tr("Parent approvals pending", "अभिभावक अनुमति बाकी"),
                  count: summary?.pendingParentConsent ?? 0,
                  route: "/(roles)/hostel-requests?focus=leaves",
                },
                {
                  title: strings.tr("Outpasses to issue / verify", "आउटपास जारी / सत्यापन"),
                  count: summary?.pendingOutpassesToIssue ?? 0,
                  route: "/(roles)/hostel-requests?focus=outpasses",
                },
                {
                  title: strings.tr("Room transfer requests", "कमरा स्थानांतरण अनुरोध"),
                  count: summary?.pendingTransfers ?? 0,
                  route: "/(roles)/hostel-transfers",
                },
                {
                  title: strings.tr("Visitors waiting / active", "आगंतुक प्रतीक्षित / सक्रिय"),
                  count: summary?.pendingVisitors ?? 0,
                  route: "/(roles)/hostel-visitors",
                },
                {
                  title: strings.tr("Maintenance requests", "रखरखाव अनुरोध"),
                  count: summary?.pendingMaintenance ?? 0,
                  route: "/(roles)/hostel-maintenance",
                },
                {
                  title: strings.tr("Open complaints", "खुली शिकायतें"),
                  count: summary?.openComplaints ?? 0,
                  route: "/(roles)/hostel-safety?focus=complaints",
                },
                {
                  title: strings.tr("Pending inspections & follow-ups", "लंबित निरीक्षण व फॉलो-अप"),
                  count: (summary?.pendingInspections ?? 0) + (summary?.requiringFollowUp ?? 0),
                  route: "/(roles)/hostel-inspections",
                },
              ].map((row, idx, arr) => (
                <ListRow
                  key={row.title}
                  title={row.title}
                  trailing={
                    <StatusIndicator
                      label={String(row.count)}
                      tone={row.count > 0 ? "warning" : "neutral"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push(row.route as never)}
                />
              ))}
            </SurfaceGroup>
          </View>

          {/* Quick Actions */}
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={strings.tr("Quick Actions", "त्वरित कार्य")} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {quickActions.map((act) => (
                <View key={act.label} style={{ flexGrow: 1, flexBasis: "46%", minWidth: 140 }}>
                  <AppButton
                    variant="secondary"
                    compact
                    label={act.label}
                    onPress={() => router.push(act.route as never)}
                  />
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
    </HostelShell>
  );
}
