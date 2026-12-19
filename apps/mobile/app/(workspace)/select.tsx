import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Briefcase, Building2, Calendar, Check, LogOut, Shield } from "lucide-react-native";
import { OPERATIONAL_ROLE_DESCRIPTORS } from "@arclivo/portal-core";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { toConciseErrorMessage } from "@/api/session-client";
import { ChildSwitcher, SchoolBranding } from "@/components/navigation/workspace-bars";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppHeader,
  AppScreen,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { homeRouteForRole, isPrincipalNavigationProfile } from "@/features/workspace/role-routes";
import { performSecureLogout, performWorkspaceSwitch } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";

export default function WorkspaceSelectScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!bootstrap) {
    return <Redirect href={getFallbackRouteForUnauthenticated()} />;
  }

  const handleSchoolSwitch = async (schoolId: string) => {
    setBusyKey(schoolId);
    setError(null);
    try {
      await performWorkspaceSwitch({ schoolId });
    } catch (err) {
      setError(toConciseErrorMessage(err, "Could not switch school workspace."));
    } finally {
      setBusyKey(null);
    }
  };

  const handleBranchSwitch = async (branchId: string | null) => {
    setBusyKey(`branch-${branchId ?? "all"}`);
    setError(null);
    try {
      await performWorkspaceSwitch({ branchId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch branch.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleSessionSwitch = async (academicSessionId: string) => {
    setBusyKey(`sess-${academicSessionId}`);
    setError(null);
    try {
      await performWorkspaceSwitch({ academicSessionId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch academic session.");
    } finally {
      setBusyKey(null);
    }
  };

  const enabledOps = OPERATIONAL_ROLE_DESCRIPTORS.filter(
    (d) => bootstrap.workspaces.operationalRoles[d.key],
  );

  return (
    <AppScreen
      header={
        <AppHeader
          title={t("Workspaces & Context")}
          subtitle={bootstrap.user.fullName}
          showBack
        />
      }
    >
      {error ? <Toast message={error} tone="error" onDismiss={() => setError(null)} /> : null}

      {!brandedApp && bootstrap.workspaces.schools.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Schools" />
          <SurfaceGroup>
            {bootstrap.workspaces.schools.map((item, idx, arr) => (
              <ListRow
                key={item.schoolId}
                title={item.schoolName}
                subtitle={item.schoolCode}
                leading={
                  <Building2
                    size={17}
                    color={item.isCurrent ? colors.accent : colors.textSecondary}
                    strokeWidth={ICON_STROKE_WIDTH}
                  />
                }
                trailing={item.isCurrent ? <Check size={17} color={colors.accent} /> : undefined}
                showDivider={idx < arr.length - 1}
                onPress={() => {
                  if (!busyKey && !item.isCurrent) void handleSchoolSwitch(item.schoolId);
                }}
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : (
        <SchoolBranding
          schoolName={bootstrap.school.name}
          schoolCode={bootstrap.school.code}
          logoUrl={bootstrap.school.logoUrl}
        />
      )}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Switch role")} />
        <SurfaceGroup>
          {bootstrap.workspaces.availableRoles.map((role, idx, arr) => {
            const current = role === activeRole;
            const roleLabel =
              role === "ADMIN"
                ? isPrincipalNavigationProfile(bootstrap)
                  ? t("Principal")
                  : t("School Admin")
                : role.charAt(0) + role.slice(1).toLowerCase();
            return (
              <ListRow
                key={role}
                title={roleLabel}
                leading={
                  <Shield
                    size={17}
                    color={current ? colors.accent : colors.textSecondary}
                    strokeWidth={ICON_STROKE_WIDTH}
                  />
                }
                trailing={current ? <Check size={17} color={colors.accent} /> : undefined}
                showChevron={!current}
                showDivider={idx < arr.length - 1}
                onPress={() => {
                  void clearPrivateMobileQueryCache();
                  setActiveRole(role);
                  router.replace(homeRouteForRole(role, bootstrap) as never);
                }}
              />
            );
          })}
        </SurfaceGroup>
      </View>

      {bootstrap.workspaces.identities.children.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Linked Children" />
          <ChildSwitcher
            childrenList={bootstrap.workspaces.identities.children}
            selectedChildId={selectedChildId}
            onSelectChild={(id) => {
              setSelectedChildId(id);
              setActiveRole("PARENT");
              router.replace("/(parent)");
            }}
          />
        </View>
      ) : null}

      {bootstrap.branch.canSwitchBranch && bootstrap.branch.authorizedBranches.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Switch branch")} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {bootstrap.branch.canViewAllBranches ? (
              <FilterChip
                label="All Branches"
                selected={!bootstrap.branch.currentBranch}
                onPress={() => void handleBranchSwitch(null)}
              />
            ) : null}
            {bootstrap.branch.authorizedBranches.map((br) => (
              <FilterChip
                key={br.id}
                label={br.name}
                selected={bootstrap.branch.currentBranch?.id === br.id}
                onPress={() => void handleBranchSwitch(br.id)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {bootstrap.academicSession.availableSessions.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Academic session")} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {bootstrap.academicSession.availableSessions.map((sess) => (
              <FilterChip
                key={sess.id}
                label={sess.name}
                icon={
                  <Calendar
                    size={14}
                    color={
                      bootstrap.academicSession.currentSession?.id === sess.id
                        ? colors.accent
                        : colors.textSecondary
                    }
                    strokeWidth={ICON_STROKE_WIDTH}
                  />
                }
                selected={bootstrap.academicSession.currentSession?.id === sess.id}
                onPress={() => void handleSessionSwitch(sess.id)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {enabledOps.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Operations")} />
          <SurfaceGroup>
            {enabledOps.map((op, idx, arr) => (
              <ListRow
                key={op.key}
                title={t(op.title)}
                subtitle={op.description}
                leading={<Briefcase size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() => router.push({ pathname: "/(shared)/operations", params: { desk: op.key } })}
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : null}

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
    </AppScreen>
  );
}
