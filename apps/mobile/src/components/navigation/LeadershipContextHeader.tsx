import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Calendar, Check, Search } from "lucide-react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  BottomSheet,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { performWorkspaceSwitch } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

/**
 * Compact Academic Session + Branch context selector with quick Universal Search trigger.
 */
export function LeadershipContextBar({ renderControls }: {
  renderControls?: (controls: { openContext: () => void; search?: () => void }) => React.ReactNode;
} = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!bootstrap) return null;

  const branchLabel =
    bootstrap.branch.currentBranch?.name ??
    (bootstrap.branch.canViewAllBranches ? "All Branches" : "Primary Campus");
  const sessionLabel = bootstrap.academicSession.currentSession?.name ?? "Session";
  const isHistorical = bootstrap.academicSession.isHistorical;
  const openContext = () => setSheetOpen(true);
  const search = caps.canUseUniversalSearch ? () => router.push("/(leadership)/search" as never) : undefined;

  const switchBranch = async (branchId: string | null) => {
    setBusyKey(`branch-${branchId ?? "all"}`);
    setError(null);
    try {
      await performWorkspaceSwitch({ branchId });
      await queryClient.invalidateQueries();
      setSheetOpen(false);
    } catch (err) {
      setError(t(toConciseErrorMessage(err, "Could not switch branch.")));
    } finally {
      setBusyKey(null);
    }
  };

  const switchSession = async (academicSessionId: string) => {
    setBusyKey(`sess-${academicSessionId}`);
    setError(null);
    try {
      await performWorkspaceSwitch({ academicSessionId });
      await queryClient.invalidateQueries();
      setSheetOpen(false);
    } catch (err) {
      setError(t(toConciseErrorMessage(err, "Could not switch academic session.")));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <View style={{ gap: spacing.xs }}>
      {error ? <Toast message={error} tone="error" onDismiss={() => setError(null)} /> : null}
      {renderControls ? renderControls({ openContext, search }) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          <FilterChip
            label={isHistorical ? `${sessionLabel} (Read-only)` : sessionLabel}
            selected
            icon={<Calendar size={13} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            onPress={openContext}
          />
          <FilterChip
            label={branchLabel}
            selected={Boolean(bootstrap.branch.currentBranch)}
            icon={<Building2 size={13} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            onPress={openContext}
          />
          {search ? (
            <FilterChip
              label={t("Search")}
              selected={false}
              icon={<Search size={13} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={search}
            />
          ) : null}
        </ScrollView>
      )}

      <BottomSheet
        visible={sheetOpen}
        title={t("Academic session")}
        onClose={() => setSheetOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          {bootstrap.branch.authorizedBranches.length > 0 && bootstrap.branch.canSwitchBranch ? (
            <View style={{ gap: spacing.xs }}>
              <SectionHeader title={t("Branch")} />
              <SurfaceGroup>
                {bootstrap.branch.canViewAllBranches ? (
                  <ListRow
                    title="All Authorized Branches"
                    trailing={
                      !bootstrap.branch.currentBranch ? (
                        <Check size={16} color={colors.accent} />
                      ) : undefined
                    }
                    onPress={() => {
                      if (!busyKey) void switchBranch(null);
                    }}
                  />
                ) : null}
                {bootstrap.branch.authorizedBranches.map((b, idx, arr) => {
                  const selected = bootstrap.branch.currentBranch?.id === b.id;
                  return (
                    <ListRow
                      key={b.id}
                      title={b.name}
                      subtitle={b.code ?? undefined}
                      trailing={selected ? <Check size={16} color={colors.accent} /> : undefined}
                      showDivider={idx < arr.length - 1}
                      onPress={() => {
                        if (!busyKey && !selected) void switchBranch(b.id);
                      }}
                    />
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : null}

          {bootstrap.academicSession.availableSessions.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionHeader title={t("Academic session")} />
              <SurfaceGroup>
                {bootstrap.academicSession.availableSessions.map((sess, idx, arr) => {
                  const selected = bootstrap.academicSession.currentSession?.id === sess.id;
                  return (
                    <ListRow
                      key={sess.id}
                      title={sess.name}
                      subtitle={sess.isCurrent ? "Current session" : "Archived / Historical"}
                      trailing={selected ? <Check size={16} color={colors.accent} /> : undefined}
                      showDivider={idx < arr.length - 1}
                      onPress={() => {
                        if (!busyKey && !selected) void switchSession(sess.id);
                      }}
                    />
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      </BottomSheet>
    </View>
  );
}
