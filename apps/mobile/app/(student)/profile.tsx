import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function StudentProfileScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["student-profile", epoch],
    queryFn: () =>
      mobileApi.get<{
        fullName?: string;
        admissionNumber?: string;
        rollNumber?: string | null;
        className?: string | null;
        sectionName?: string | null;
        houseName?: string | null;
        guardians?: Array<{ name: string; relationship: string }>;
      }>("/api/v1/school/self-service/student/profile"),
  });

  const p = query.data;

  return (
    <AppScreen header={<AppHeader title={t("My profile")} showBack />}>
      {query.isLoading ? (
        <AppSkeleton lines={4} height={34} />
      ) : query.isError ? (
        <AppErrorState message="Could not load student profile." onRetry={() => void query.refetch()} />
      ) : p ? (
        <View style={{ gap: 14 }}>
          <AppCard title={p.fullName ?? "Student"} subtitle={`Admission #${p.admissionNumber ?? "-"}`}>
            <Text style={{ fontSize: 13, color: colors.text }}>
              Class: {[p.className, p.sectionName].filter(Boolean).join(" - ") || "-"}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              Roll Number: {p.rollNumber ?? "-"} {p.houseName ? `• House: ${p.houseName}` : ""}
            </Text>
          </AppCard>

          {p.guardians?.length ? (
            <AppCard title="Verified Guardians">
              {p.guardians.map((g, i) => (
                <Text key={i} style={{ fontSize: 13, color: colors.text }}>
                  • {g.name} ({g.relationship})
                </Text>
              ))}
            </AppCard>
          ) : null}

          <AppButton
            label="Request Profile Correction"
            variant="secondary"
            onPress={() => router.push("/(shared)/requests")}
          />
        </View>
      ) : null}
    </AppScreen>
  );
}
