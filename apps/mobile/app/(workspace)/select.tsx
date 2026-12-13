import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Briefcase, Building2, Calendar, Check, LogOut, Shield } from "lucide-react-native";
import { OPERATIONAL_ROLE_DESCRIPTORS } from "@arclivo/portal-core";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { ChildSwitcher, SchoolBranding } from "@/components/navigation/workspace-bars";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { performSecureLogout, performWorkspaceSwitch } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function WorkspaceSelectScreen() {
  const router = useRouter();
  const { colors, radius } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const activeRole = useAuthStore((s) => s.activeRole);
  const setActiveRole = useAuthStore((s) => s.setActiveRole);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const setSelectedChildId = useAuthStore((s) => s.setSelectedChildId);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!bootstrap) {
    return <Redirect href="/(auth)/school-select" />;
  }

  const handleSchoolSwitch = async (schoolId: string) => {
    setBusyKey(schoolId);
    setError(null);
    try {
      await performWorkspaceSwitch({ schoolId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch school workspace.");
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
          title="Workspaces & Context"
          subtitle={`Signed in as ${bootstrap.user.fullName}`}
          showBack
        />
      }
    >
      {error ? (
        <Text style={{ color: colors.danger, fontSize: 13, fontWeight: "600" }}>{error}</Text>
      ) : null}

      <AppCard title="Authorized Schools" subtitle="Switch between schools linked to your verified account.">
        <View style={{ gap: 10 }}>
          {bootstrap.workspaces.schools.map((item) => (
            <Pressable
              key={item.schoolId}
              disabled={Boolean(busyKey)}
              onPress={() => handleSchoolSwitch(item.schoolId)}
              style={{
                borderWidth: 1,
                borderColor: item.isCurrent ? colors.accent : colors.border,
                backgroundColor: item.isCurrent ? colors.accentSoft : colors.card,
                borderRadius: radius.md,
                padding: 12,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <SchoolBranding
                compact
                schoolName={item.schoolName}
                schoolCode={item.schoolCode}
                logoUrl={item.logoUrl}
              />
              {item.isCurrent ? <Check size={18} color={colors.accent} /> : <Building2 size={16} color={colors.textSecondary} />}
            </Pressable>
          ))}
        </View>
      </AppCard>

      <AppCard title={t("Switch role")} subtitle="Select an authorized portal workspace in this school.">
        <View style={{ gap: 8 }}>
          {bootstrap.workspaces.availableRoles.map((role) => {
            const current = role === activeRole;
            return (
              <Pressable
                key={role}
                onPress={() => {
                  setActiveRole(role);
                  router.replace(homeRouteForRole(role) as never);
                }}
                style={{
                  borderWidth: 1,
                  borderColor: current ? colors.accent : colors.border,
                  backgroundColor: current ? colors.accentSoft : colors.surfaceMuted,
                  borderRadius: radius.md,
                  padding: 14,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Shield size={18} color={current ? colors.accent : colors.textSecondary} />
                  <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>{role}</Text>
                </View>
                <Text style={{ fontSize: 12, color: colors.accent, fontWeight: "600" }}>Open</Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      {bootstrap.workspaces.identities.children.length > 0 ? (
        <AppCard title="Verified Children" subtitle="Only server-verified guardian relationships appear here.">
          <ChildSwitcher
            childrenList={bootstrap.workspaces.identities.children}
            selectedChildId={selectedChildId}
            onSelectChild={(id) => {
              setSelectedChildId(id);
              setActiveRole("PARENT");
              router.replace("/(parent)");
            }}
          />
        </AppCard>
      ) : null}

      {bootstrap.branch.canSwitchBranch && bootstrap.branch.authorizedBranches.length > 0 ? (
        <AppCard title={t("Switch branch")}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {bootstrap.branch.canViewAllBranches ? (
              <AppButton
                label="All Branches"
                variant={!bootstrap.branch.currentBranch ? "primary" : "outline"}
                onPress={() => handleBranchSwitch(null)}
              />
            ) : null}
            {bootstrap.branch.authorizedBranches.map((br) => (
              <AppButton
                key={br.id}
                label={br.name}
                variant={bootstrap.branch.currentBranch?.id === br.id ? "primary" : "outline"}
                onPress={() => handleBranchSwitch(br.id)}
              />
            ))}
          </View>
        </AppCard>
      ) : null}

      {bootstrap.academicSession.availableSessions.length > 0 ? (
        <AppCard title={t("Academic session")}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {bootstrap.academicSession.availableSessions.map((sess) => {
              const selected = bootstrap.academicSession.currentSession?.id === sess.id;
              return (
                <Pressable
                  key={sess.id}
                  onPress={() => handleSessionSwitch(sess.id)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderWidth: 1,
                    borderColor: selected ? colors.accent : colors.border,
                    backgroundColor: selected ? colors.accentSoft : colors.card,
                    borderRadius: radius.pill,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                  }}
                >
                  <Calendar size={14} color={selected ? colors.accent : colors.textSecondary} />
                  <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>
                    {sess.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </AppCard>
      ) : null}

      {enabledOps.length > 0 ? (
        <AppCard title="Campus Operations Desks" subtitle="Role-restricted campus operational workspaces">
          <View style={{ gap: 8 }}>
            {enabledOps.map((op) => (
              <Pressable
                key={op.key}
                onPress={() => router.push({ pathname: "/(admin)/operations", params: { desk: op.key } })}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                  borderRadius: radius.md,
                  padding: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <Briefcase size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>
                    {t(op.title)}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>{op.description}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </AppCard>
      ) : null}

      <AppButton
        label={t("Sign out")}
        variant="danger"
        onPress={async () => {
          await performSecureLogout();
          router.replace("/(auth)/school-select");
        }}
        icon={<LogOut size={16} color="#FFFFFF" />}
      />
    </AppScreen>
  );
}
