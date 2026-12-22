import React from "react";
import { View } from "react-native";
import { Building2 } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useBranchList, useBranchScope } from "@/features/branch/branch-api";
import { useBranchLocale } from "@/features/branch/branch-locale";

export default function BranchProfileScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useBranchLocale();
  const { branchId, branchName, hasActiveBranch } = useBranchScope();
  const q = useBranchList(hasActiveBranch);

  const current = (q.data?.branches ?? []).find((b) => b.id === branchId);

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Branch Profile")} subtitle={branchName} showBack />}
    >
      {!hasActiveBranch ? (
        <EmptyState title={t("No active branch assigned")} />
      ) : q.isLoading ? (
        <DirectorySkeleton rows={3} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup>
            <ListRow
              leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title={current?.name ?? branchName}
              subtitle={current?.code ?? undefined}
              trailing={
                <StatusIndicator
                  label={current?.isActive === false ? "INACTIVE" : "ACTIVE"}
                  tone={current?.isActive === false ? "neutral" : "success"}
                  showIcon={false}
                />
              }
            />
            {current?.city ? (
              <ListRow title="City" trailing={<AppText variant="bodyMedium">{current.city}</AppText>} showDivider={Boolean(current?.address)} />
            ) : null}
            {current?.address ? (
              <ListRow title="Address" subtitle={current.address} showDivider={false} />
            ) : null}
          </SurfaceGroup>
          <AppText variant="micro" tone="secondary">
            {t(
              "Branch settings are limited to your assigned branch. School-wide sessions, billing, website, and role policies remain managed by School Admin.",
            )}
          </AppText>
        </View>
      )}
    </AppScreen>
  );
}
