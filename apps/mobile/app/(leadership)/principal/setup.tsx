import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppText,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  StatusIndicator,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalKpiStrip,
  PrincipalProgressBar,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SetupStep {
  key: string;
  label: string;
  description?: string;
  href: string;
  required?: boolean;
  completed: boolean;
}

function mapSetupHrefToNative(href: string): string {
  if (href.includes("/school") || href.includes("/general")) return "/(leadership)/principal/school-settings";
  if (href.includes("/branding")) return "/(leadership)/branding";
  if (href.includes("/branches")) return "/(leadership)/principal/school-settings";
  if (href.includes("/academic-sessions")) return "/(leadership)/academics/sessions";
  if (href.includes("/classes")) return "/(leadership)/academics/classes";
  if (href.includes("/subjects")) return "/(leadership)/academics/subjects";
  if (href.includes("/website")) return "/(leadership)/principal/website-cms";
  if (href.includes("/users")) return "/(leadership)/users";
  return "/(leadership)/principal/school-settings";
}

export default function PrincipalSetupProgressScreen() {
  const router = useRouter();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const q = useQuery({
    queryKey: ["principal-setup-progress", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewSetup,
    queryFn: ({ signal }) =>
      mobileApi.get<{
        completionPercentage?: number;
        completedCount?: number;
        totalCount?: number;
        currentSteps?: SetupStep[];
        futureModules?: Array<{ label: string; description?: string; status?: string }>;
      }>("/api/v1/school/setup", { signal }),
  });

  if (!caps.canViewSetup) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Setup Progress")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  const steps = q.data?.currentSteps ?? [];
  const completedCount = q.data?.completedCount ?? steps.filter((s) => s.completed).length;
  const totalCount = q.data?.totalCount ?? steps.length;
  const pct =
    q.data?.completionPercentage ?? (totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0);

  return (
    <PrincipalScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <PrincipalHeader
          title={t("Setup Progress")}
          subtitle={t("Principal")}
          showBack
        />
      }
    >
      <LeadershipContextBar />

      {q.isLoading ? (
        <ListSkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <PrincipalKpiStrip
            items={[
              {
                label: "Completion",
                value: `${pct}%`,
                tone: pct >= 80 ? "success" : "accent",
                icon: <CheckCircle2 size={16} color={pct >= 80 ? colors.success : colors.primary} strokeWidth={ICON_STROKE_WIDTH} />,
              },
              {
                label: "Steps Done",
                value: `${completedCount}/${totalCount}`,
                tone: "primary",
              },
            ]}
          />

          <PrincipalCard>
            <PrincipalProgressBar
              label="School Setup Readiness"
              valueLabel={`${completedCount} of ${totalCount} steps`}
              percentage={pct}
              tone={pct >= 80 ? "success" : "primary"}
            />
          </PrincipalCard>

          <View style={{ gap: spacing.xs }}>
            <PrincipalSectionHeader title="Configuration Milestones" />
            <PrincipalSectionCard>
              {steps.map((step, idx, arr) => (
                <ListRow
                  key={step.key}
                  title={step.label}
                  subtitle={step.description}
                  leading={
                    step.completed ? (
                      <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                    ) : (
                      <Circle size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />
                    )
                  }
                  trailing={
                    <StatusIndicator
                      label={step.completed ? "Done" : step.required ? "Required" : "Optional"}
                      tone={step.completed ? "success" : step.required ? "warning" : "neutral"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push(mapSetupHrefToNative(step.href) as never)}
                />
              ))}
            </PrincipalSectionCard>
          </View>

          {(q.data?.futureModules?.length ?? 0) > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <PrincipalSectionHeader title="Module Readiness" />
              <PrincipalSectionCard>
                {q.data!.futureModules!.slice(0, 8).map((fm, idx, arr) => (
                  <ListRow
                    key={`${fm.label}-${idx}`}
                    title={fm.label}
                    subtitle={fm.description}
                    trailing={<AppText variant="micro" color={colors.textMuted}>{fm.status ?? "Active"}</AppText>}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </PrincipalSectionCard>
            </View>
          ) : null}
        </View>
      )}
    </PrincipalScreen>
  );
}
