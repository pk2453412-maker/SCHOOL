import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, HelpCircle, LifeBuoy, Palette, ShieldCheck } from "lucide-react-native";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  SearchInput,
  StatusIndicator,
  TextInputField,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalPillTabs,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

const HELP_GUIDES = [
  {
    id: "g-1",
    title: "Approving Leave, Corrections & Lesson Plans",
    summary: "Open Approvals tab to filter pending requests, inspect details, and record approved/rejected decisions.",
    route: "/(principal)/approvals",
  },
  {
    id: "g-2",
    title: "Managing Timetables & Daily Substitutions",
    summary: "Review daily teacher gaps under Academics → Substitutes or manage solver timetables in Academic Operations.",
    route: "/(leadership)/academics/substitutes",
  },
  {
    id: "g-3",
    title: "Examinations, Marks Moderation & Publishing Results",
    summary: "Open Exams Control Center to approve marks submissions, verify grading scales, and publish results.",
    route: "/(leadership)/principal/exams-center",
  },
  {
    id: "g-4",
    title: "Running & Exporting School Reports",
    summary: "Run built-in templates or build custom reports under Reports tab, then export CSV cleanly.",
    route: "/(principal)/reports",
  },
];

export default function PrincipalSchoolSettingsAndHelpScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"SETTINGS" | "BRANCHES" | "HELP">("SETTINGS");
  const [helpSearch, setHelpSearch] = useState("");
  const [officialEmail, setOfficialEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [timezone, setTimezone] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const profileQ = useQuery({
    queryKey: ["principal-settings-profile", schoolId, epoch],
    enabled: Boolean(schoolId) && tab === "SETTINGS",
    queryFn: async ({ signal }) => {
      const res = await mobileApi.get<{
        school?: { name?: string; code?: string; status?: string };
        profile?: { email?: string; phone?: string; educationBoard?: string; affiliationNumber?: string } | null;
        regional?: { timezone?: string; locale?: string; currency?: string };
      }>("/api/v1/school/settings/profile", { signal });
      if (!officialEmail && res.profile?.email) setOfficialEmail(res.profile.email);
      if (!phone && res.profile?.phone) setPhone(res.profile.phone);
      if (!timezone && res.regional?.timezone) setTimezone(res.regional.timezone);
      return res;
    },
  });

  const branchesQ = useQuery({
    queryKey: ["principal-settings-branches", schoolId, epoch],
    enabled: Boolean(schoolId) && tab === "BRANCHES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ branches?: Array<{ id: string; name: string; code?: string; city?: string; isActive?: boolean }> }>(
        "/api/v1/school/settings/branches",
        { signal },
      ),
  });

  const canEditProfile = caps.permissions.has("school.update") || caps.permissions.has("settings.update");

  const saveProfileM = useMutation({
    mutationFn: () =>
      mobileApi.patch("/api/v1/school/settings/profile", {
        ...(officialEmail.trim() ? { email: officialEmail.trim() } : {}),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(timezone.trim() ? { timezone: timezone.trim() } : {}),
      }),
    onSuccess: () => {
      setToast({ text: "School profile & regional settings updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-settings-profile"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const switchBranchM = useMutation({
    mutationFn: (branchId: string) => mobileApi.post("/api/v1/school/workspace/switch-branch", { branchId }),
    onSuccess: () => {
      void clearPrivateMobileQueryCache();
      setToast({ text: "Active branch switched.", tone: "success" });
      void queryClient.invalidateQueries();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const helpItems = useMemo(() => {
    const q = helpSearch.trim().toLowerCase();
    return q
      ? HELP_GUIDES.filter((g) => `${g.title} ${g.summary}`.toLowerCase().includes(q))
      : HELP_GUIDES;
  }, [helpSearch]);

  const currentBranchId = bootstrap?.branch.currentBranch?.id;

  return (
    <PrincipalScreen
      refreshing={profileQ.isRefetching || branchesQ.isRefetching}
      onRefresh={() => {
        if (tab === "SETTINGS") void profileQ.refetch();
        if (tab === "BRANCHES") void branchesQ.refetch();
      }}
      header={<PrincipalHeader title={t("School Settings")} subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <PrincipalPillTabs
        selected={tab}
        onSelect={setTab}
        tabs={[
          { key: "SETTINGS", label: "Profile & Regional" },
          { key: "BRANCHES", label: t("Branches") },
          { key: "HELP", label: t("Help Center") },
        ]}
      />

      {tab === "SETTINGS" ? (
        profileQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : profileQ.isError ? (
          <ApiQueryErrorState
            error={profileQ.error}
            onRetry={() => void profileQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : (
          <View style={{ gap: spacing.lg }}>
            <PrincipalSectionCard>
              <ListRow
                title={profileQ.data?.school?.name ?? bootstrap?.school.name ?? "School"}
                subtitle={[
                  profileQ.data?.school?.code ?? bootstrap?.school.code,
                  profileQ.data?.profile?.educationBoard,
                  profileQ.data?.profile?.affiliationNumber,
                ]
                  .filter(Boolean)
                  .join(" • ")}
                trailing={<StatusIndicator label={profileQ.data?.school?.status ?? "ACTIVE"} tone="success" showIcon={false} />}
              />
              <ListRow
                title="Timezone"
                trailing={profileQ.data?.regional?.timezone ?? bootstrap?.school.timezone ?? "Asia/Kolkata"}
              />
              <ListRow
                title="Currency"
                trailing={profileQ.data?.regional?.currency ?? bootstrap?.school.currency ?? "INR"}
              />
              <ListRow
                title="Default Locale"
                showDivider={false}
                trailing={(profileQ.data?.regional?.locale ?? bootstrap?.school.defaultLanguage ?? "en").toUpperCase()}
              />
            </PrincipalSectionCard>

            {canEditProfile ? (
              <PrincipalCard>
                <View style={{ gap: spacing.sm }}>
                  <PrincipalSectionHeader title="Update Official Profile & Timezone" />
                  <TextInputField label="Official Email" value={officialEmail} onChangeText={setOfficialEmail} />
                  <TextInputField label="Phone" value={phone} onChangeText={setPhone} />
                  <TextInputField label="Timezone" value={timezone} onChangeText={setTimezone} />
                  <AppButton label={t("Save")} loading={saveProfileM.isPending} onPress={() => saveProfileM.mutate()} />
                </View>
              </PrincipalCard>
            ) : (
              <AppText variant="micro" color={colors.textMuted}>
                School profile edits are restricted to School Admin update permissions; app language & theme can be customized in Account Preferences.
              </AppText>
            )}

            <PrincipalSectionCard>
              <ListRow
                title="School Branding"
                subtitle="School logo & public appearance"
                leading={<Palette size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(leadership)/branding" as never)}
              />
              <ListRow
                title="App Theme & Language (EN / हिन्दी)"
                subtitle="Light, Dark, System & bilingual switch"
                showChevron
                onPress={() => router.push("/(shared)/settings" as never)}
              />
              <ListRow
                title={t("Security")}
                subtitle="Active sessions & 2FA verification"
                leading={<ShieldCheck size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/security" as never)}
              />
            </PrincipalSectionCard>
          </View>
        )
      ) : null}

      {tab === "BRANCHES" ? (
        branchesQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : branchesQ.isError ? (
          <ApiQueryErrorState error={branchesQ.error} onRetry={() => void branchesQ.refetch()} />
        ) : (branchesQ.data?.branches ?? []).length === 0 ? (
          <EmptyState title="No branches configured" />
        ) : (
          <PrincipalSectionCard>
            {(branchesQ.data?.branches ?? []).map((br, idx, arr) => {
              const isCurrent = currentBranchId === br.id;
              return (
                <ListRow
                  key={br.id}
                  title={br.name}
                  subtitle={[br.code, br.city].filter(Boolean).join(" • ")}
                  leading={<Building2 size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    isCurrent ? (
                      <StatusIndicator label="Current" tone="success" showIcon={false} />
                    ) : caps.canSwitchBranch ? (
                      <AppButton
                        label="Switch"
                        variant="secondary"
                        compact
                        loading={switchBranchM.isPending && switchBranchM.variables === br.id}
                        onPress={() => switchBranchM.mutate(br.id)}
                      />
                    ) : (
                      <StatusIndicator label={br.isActive ? "Active" : "Inactive"} tone="neutral" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              );
            })}
          </PrincipalSectionCard>
        )
      ) : null}

      {tab === "HELP" ? (
        <View style={{ gap: spacing.md }}>
          <PrincipalCard>
            <SearchInput value={helpSearch} onChangeText={setHelpSearch} placeholder="Search Principal guides" />
          </PrincipalCard>
          <PrincipalSectionCard>
            {helpItems.map((h, idx, arr) => (
              <ListRow
                key={h.id}
                title={h.title}
                subtitle={h.summary}
                leading={<HelpCircle size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() => router.push(h.route as never)}
              />
            ))}
          </PrincipalSectionCard>
          <AppButton
            label="Raise Support Ticket"
            variant="secondary"
            onPress={() => router.push("/(leadership)/support" as never)}
            icon={<LifeBuoy size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      ) : null}
    </PrincipalScreen>
  );
}
