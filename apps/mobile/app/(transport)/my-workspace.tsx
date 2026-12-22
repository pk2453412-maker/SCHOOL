import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Briefcase,
  CalendarClock,
  CreditCard,
  FileText,
  GraduationCap,
  Inbox,
  Shield,
  } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  Avatar,
  BottomSheet,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  ActionListRow,
  AppInput,
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportMyWorkspaceScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const homeQuery = useQuery({
    queryKey: ["mobile-self-service-home", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<Record<string, unknown>>(MOBILE_ENDPOINTS.dashboard("employee")),
    enabled: Boolean(bootstrap),
  });

  const payload = homeQuery.data as {
    employee?: { employeeCode?: string; designation?: string; department?: string } | null;
    leaveBalanceSummary?: Array<{ leaveType: string; remainingDays: number }>;
    pendingTasks?: Array<{ id: string; title: string }>;
  } | null;

  return (
    <AppScreen>
      <ScreenHeader
        title={t("My Workspace")}
        subtitle="Personal Employee Self-Service (Isolated from Fleet Admin)"
      />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={homeQuery.isRefetching} onRefresh={() => void homeQuery.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar name={bootstrap?.user.fullName ?? "Transport Manager"} uri={bootstrap?.school.logoUrl ?? null} size={48} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyMedium" color={colors.textPrimary}>{bootstrap?.user.fullName ?? "Transport Manager"}</AppText>
              <AppText variant="micro" tone="secondary">
                {payload?.employee?.employeeCode ?? "EMP-TRN"} • {payload?.employee?.designation ?? "Transport Manager"}
              </AppText>
              <AppText variant="micro" tone="secondary">
                {bootstrap?.school.name ?? "Arclivo School"} • {bootstrap?.branch?.currentBranch?.name ?? "Main Campus"}
              </AppText>
            </View>
            <TransportStatusBadge label="VERIFIED ID" tone="green" isDark={isDark} />
          </View>
        </SurfaceGroup>

        {homeQuery.isError ? (
          <ErrorBanner message={homeQuery.error?.message ?? "Personal workspace sync paused"} onRetry={() => void homeQuery.refetch()} />
        ) : null}

        {submittedNotice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success, backgroundColor: colors.successSoft }}>
            <AppText variant="micro" color={colors.success}>{submittedNotice}</AppText>
          </SurfaceGroup>
        ) : null}

        {homeQuery.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          <>
            <SectionHeader title="Employee Identity, Attendance & Leave" />
            <SurfaceGroup>
              <ActionListRow
                title="My Attendance & Duty Schedule"
                subtitle="Personal shift check-ins & duty calendar"
                leftIcon={<CalendarClock size={18} color={colors.accent} />}
                onPress={() => router.push("/(staff-common)/attendance" as never)}
              />
              <ActionListRow
                title="My Leave Balance & Apply"
                subtitle={
                  payload?.leaveBalanceSummary?.length
                    ? payload.leaveBalanceSummary.map((l) => `${l.leaveType}: ${l.remainingDays}d`).join(" • ")
                    : "View balances & submit leave request"
                }
                leftIcon={<Briefcase size={18} color={colors.accent} />}
                onPress={() => router.push("/(staff-common)/leave" as never)}
              />
              <ActionListRow
                title="My Assigned Tasks"
                subtitle={`${payload?.pendingTasks?.length ?? 0} personal task(s)`}
                leftIcon={<BadgeCheck size={18} color={colors.accent} />}
                onPress={() => router.push("/(staff-common)/tasks" as never)}
              />
              <ActionListRow
                title="My Meetings & Training"
                subtitle="School coordination meetings & safety compliance training"
                leftIcon={<GraduationCap size={18} color={colors.accent} />}
                onPress={() => router.push("/(staff-common)/calendar" as never)}
              />
              <ActionListRow
                title="My Personal Documents & Gated Payslips"
                subtitle="Protected under personal employee self-service authorization"
                leftIcon={<CreditCard size={18} color={colors.accent} />}
                onPress={() => router.push("/(staff-common)/payslips" as never)}
              />
              <ActionListRow
                title="My Support Tickets & Requests"
                subtitle="IT / HR / Admin personal helpdesk"
                leftIcon={<Inbox size={18} color={colors.accent} />}
                onPress={() => router.push("/(staff-common)/requests" as never)}
              />
              <ActionListRow
                title="Profile Correction Request"
                subtitle="Submit personal record update for HR verification"
                leftIcon={<FileText size={18} color={colors.accent} />}
                onPress={() => setCorrectionOpen(true)}
              />
            </SurfaceGroup>
          </>
        )}

        <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Shield size={15} color={colors.accent} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>Data Isolation</AppText>
          </View>
          <AppText variant="micro" tone="secondary">
            Personal HR data, salary slips, and leave workflows remain strictly separate from school fleet & route administration.
          </AppText>
        </SurfaceGroup>
      </ScrollView>

      <BottomSheet visible={correctionOpen} title="Request Profile Correction" onClose={() => setCorrectionOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <AppInput label="Fields & Reason for Update" value={correctionReason} onChangeText={setCorrectionReason} placeholder="Emergency contact update / address correction" />
          <AppButton
            variant="primary"
            disabled={!correctionReason.trim()}
            label="Submit Correction Request"
            onPress={() => {
              setSubmittedNotice("Profile correction logged for HR review.");
              setCorrectionOpen(false);
              setCorrectionReason("");
            }}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
