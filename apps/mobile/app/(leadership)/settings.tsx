import React from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Building2, Globe, Smartphone } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  ICON_STROKE_WIDTH,
  ListRow,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { useAuthStore } from "@/stores/auth.store";

interface SettingsOverviewRes {
  school?: { name?: string; code?: string; status?: string; currency?: string; timezone?: string };
  profile?: { officialEmail?: string | null; phone?: string | null; websiteUrl?: string | null; city?: string | null } | null;
  settings?: { defaultLanguage?: string | null; timezone?: string | null; currency?: string | null } | null;
}

interface BranchesRes {
  branches?: Array<{ id: string; name: string; code?: string | null; city?: string | null; isActive?: boolean }>;
}

export default function SchoolSettingsOverviewScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const profileQ = useQuery({
    queryKey: ["leadership-settings-profile", schoolId, epoch],
    enabled: Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<SettingsOverviewRes>("/api/v1/school/settings/profile", { signal }),
  });

  const branchesQ = useQuery({
    queryKey: ["leadership-settings-branches", schoolId, epoch],
    enabled: Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<BranchesRes>("/api/v1/school/settings/branches", { signal }),
  });

  const school = profileQ.data?.school;
  const prof = profileQ.data?.profile;
  const settings = profileQ.data?.settings;
  const branches = branchesQ.data?.branches ?? [];

  return (
    <AppScreen
      refreshing={profileQ.isRefetching || branchesQ.isRefetching}
      onRefresh={() => {
        void profileQ.refetch();
        void branchesQ.refetch();
      }}
      header={<AppHeader title="School Settings" subtitle={bootstrap?.school.name} showBack />}
    >
      {profileQ.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : profileQ.isError ? (
        <ApiQueryErrorState error={profileQ.error} onRetry={() => void profileQ.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title="School Profile" />
            <SurfaceGroup>
              <ListRow
                leading={<Globe size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                title={school?.name ?? bootstrap?.school.name ?? "School"}
                subtitle={[school?.code ?? bootstrap?.school.code, prof?.city].filter(Boolean).join(" • ")}
                trailing={<StatusIndicator label={school?.status ?? "ACTIVE"} tone="success" showIcon={false} />}
              />
              <ListRow
                title="Timezone"
                trailing={<AppText variant="bodyMedium">{settings?.timezone ?? school?.timezone ?? bootstrap?.school.timezone ?? "Asia/Kolkata"}</AppText>}
              />
              <ListRow
                title="Currency"
                trailing={<AppText variant="bodyMedium">{settings?.currency ?? school?.currency ?? bootstrap?.school.currency ?? "INR"}</AppText>}
              />
              <ListRow
                title="Language"
                showDivider={Boolean(prof?.officialEmail)}
                trailing={<AppText variant="bodyMedium">{(settings?.defaultLanguage ?? bootstrap?.school.defaultLanguage ?? "en").toUpperCase()}</AppText>}
              />
              {prof?.officialEmail ? (
                <ListRow
                  title="Official Email"
                  showDivider={false}
                  trailing={<AppText variant="bodyMedium">{prof.officialEmail}</AppText>}
                />
              ) : null}
            </SurfaceGroup>
          </View>

          {branches.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={`Branches (${branches.length})`} />
              <SurfaceGroup>
                {branches.map((b, idx, arr) => (
                  <ListRow
                    key={b.id}
                    leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    title={b.name}
                    subtitle={[b.code, b.city].filter(Boolean).join(" · ") || undefined}
                    trailing={
                      <StatusIndicator
                        label={b.isActive === false ? "INACTIVE" : "ACTIVE"}
                        tone={b.isActive === false ? "neutral" : "success"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.xs }}>
            <ListRow
              leading={<Smartphone size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              title="High-impact school profile & numbering edits"
              subtitle="Managed safely from the web School Settings console to preserve historical records."
              showDivider={false}
            />
            <AppText variant="micro" tone="secondary">
              {t("School Admin")} settings remain school-scoped; platform billing and global RBAC policies are protected.
            </AppText>
          </View>
        </View>
      )}
    </AppScreen>
  );
}
