import React, { useState } from "react";
import { Modal, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Building2,
  ClipboardList,
  FileText,
  HelpCircle,
  IdCard,
  LogOut,
  Package,
  QrCode,
  Receipt,
  Settings,
  Shield,
} from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { VerificationCode } from "@/components/forms/VerificationCode";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  Avatar,
  ICON_STROKE_WIDTH,
  ListRow,
  ProfileSkeleton,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

export default function EmployeeProfileScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const caps = useMobileCapabilities();
  const [cardOpen, setCardOpen] = useState(false);

  const query = useQuery({
    queryKey: ["employee-profile", epoch],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{
          profile: {
            name: string;
            employeeCode: string;
            designationName: string | null;
            departmentName: string | null;
            branchName: string | null;
            officialEmail: string | null;
            idCard: { cardNumber: string; qrReferenceCode: string; expiresAt: string | null } | null;
          };
        }>("/api/v1/school/self-service/employee/profile", { signal })
        .then(({ profile }) => profile),
  });

  const p = query.data;
  const fullName = p?.name ?? bootstrap?.user.fullName ?? t("Employee");
  const idCard = p?.idCard;

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title={t("Profile")} />}
    >
      {query.isLoading ? (
        <ProfileSkeleton />
      ) : query.isError ? (
        <ApiQueryErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.xl }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar name={fullName} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="sectionTitle">{fullName}</AppText>
              <AppText variant="meta" tone="secondary">
                {[p?.designationName, p?.departmentName].filter(Boolean).join(" • ") || p?.employeeCode}
              </AppText>
            </View>
          </View>

          {p ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Employment Details" />
              <SurfaceGroup>
                <ListRow title="Employee Code" trailing={<AppText variant="bodyMedium" tabular>{p.employeeCode ?? "—"}</AppText>} />
                <ListRow title={t("Branch")} trailing={<AppText variant="bodyMedium">{p.branchName ?? "—"}</AppText>} />
                <ListRow
                  title="Work Email"
                  showDivider={false}
                  trailing={<AppText variant="bodyMedium">{p.officialEmail ?? bootstrap?.user.email ?? "—"}</AppText>}
                />
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="Work & HR" />
            <SurfaceGroup>
              {idCard ? (
                <ListRow
                  title={t("Digital ID Card")}
                  leading={<IdCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => setCardOpen(true)}
                />
              ) : null}
              <ListRow
                title={t("Tasks")}
                leading={<ClipboardList size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/tasks")}
              />
              <ListRow
                title={t("Payslips")}
                leading={<Receipt size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/payslips")}
              />
              <ListRow
                title="HR Documents"
                leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/documents")}
              />
              <ListRow
                title={t("My assets")}
                leading={<Package size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(employee)/assets")}
              />
              {caps.canUseOperationsDesk ? (
                <ListRow
                  title="Campus Operations"
                  leading={<QrCode size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(shared)/operations")}
                />
              ) : null}
              <ListRow
                title={t("Scan QR / Barcode")}
                leading={<QrCode size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/scanner")}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Account")} />
            <SurfaceGroup>
              {!brandedApp || (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ? (
                <ListRow
                  title={t("Workspaces & Context")}
                  leading={<Building2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(workspace)/select")}
                />
              ) : null}
              <ListRow
                title={t("Notifications")}
                leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(shared)/notifications")}
              />
              <ListRow
                title={t("Requests")}
                leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(shared)/requests")}
              />
              <ListRow
                title={t("Security")}
                leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(shared)/security")}
              />
              <ListRow
                title={t("Settings")}
                leading={<Settings size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/settings")}
              />
            </SurfaceGroup>
          </View>

          <SurfaceGroup>
            <ListRow
              title={t("Sign out")}
              destructive
              leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
              showDivider={false}
              onPress={async () => {
                await performSecureLogout();
                router.replace(getFallbackRouteForUnauthenticated());
              }}
            />
          </SurfaceGroup>
        </View>
      )}
      {idCard ? (
        <Modal visible={cardOpen} animationType="slide" onRequestClose={() => setCardOpen(false)}>
          <AppScreen header={<AppHeader title={t("Digital ID Card")} />}>
            <SurfaceGroup style={{ alignItems: "center", padding: spacing.xl, gap: spacing.sm }}>
              <AppText variant="rowTitle">{bootstrap?.school.name}</AppText>
              <Avatar name={fullName} size={64} />
              <AppText variant="sectionTitle">{fullName}</AppText>
              {p?.designationName ? <AppText variant="body">{p.designationName}</AppText> : null}
              <AppText variant="meta" tabular>{idCard.cardNumber}</AppText>
              <VerificationCode value={`EMP:${idCard.qrReferenceCode}`} size={160} />
              {idCard.expiresAt ? (
                <AppText variant="meta" tone="secondary">{t("Expires")} {formatDate(idCard.expiresAt)}</AppText>
              ) : null}
            </SurfaceGroup>
            <AppButton label={t("Close")} variant="outline" onPress={() => setCardOpen(false)} />
          </AppScreen>
        </Modal>
      ) : null}
    </AppScreen>
  );
}
