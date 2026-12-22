import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  PersonRow,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface GuardianRow {
  id: string;
  fullName?: string;
  displayName?: string;
  primaryPhone?: string | null;
  email?: string | null;
  linkedStudentCount?: number;
}

interface GuardianDetailRes {
  guardian?: {
    id?: string;
    full_name?: string;
    fullName?: string;
    primary_phone?: string | null;
    primaryPhone?: string | null;
    email?: string | null;
    occupation?: string | null;
  };
  linkedStudents?: Array<{
    student_id?: string;
    studentId?: string;
    student_name?: string;
    studentName?: string;
    admission_number?: string;
    class_name?: string | null;
    relationship_type?: string;
    is_primary_contact?: boolean;
  }>;
  students?: Array<{
    student_id?: string;
    studentId?: string;
    student_name?: string;
    studentName?: string;
    admission_number?: string;
    class_name?: string | null;
    relationship_type?: string;
    is_primary_contact?: boolean;
  }>;
}

export default function LeadershipGuardiansScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["leadership-guardians-list", schoolId, search.trim(), page, epoch],
    queryFn: () =>
      mobileApi.get<{ items?: GuardianRow[]; guardians?: GuardianRow[]; totalCount?: number }>(
        buildQueryPath("/api/v1/school/guardians", {
          search: search.trim() || undefined,
          page,
          pageSize: 20,
        }),
      ),
    enabled: caps.canViewGuardians,
  });

  const detailQ = useQuery({
    queryKey: ["leadership-guardian-detail", schoolId, selectedId, epoch],
    queryFn: () => mobileApi.get<GuardianDetailRes>(`/api/v1/school/guardians/${selectedId}`),
    enabled: caps.canViewGuardians && Boolean(selectedId),
  });

  if (!caps.canViewGuardians) {
    return (
      <AppScreen header={<AppHeader title={t("Guardians")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const rows = q.data?.items ?? q.data?.guardians ?? [];
  const children = detailQ.data?.linkedStudents ?? detailQ.data?.students ?? [];
  const gd = detailQ.data?.guardian;

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Guardians")} showBack />}
    >
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search guardian name or phone" />

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No guardians found" />
      ) : (
        <SurfaceGroup>
          {rows.map((g, idx) => (
            <PersonRow
              key={g.id}
              name={g.fullName ?? g.displayName ?? "Guardian"}
              meta={[g.primaryPhone, g.email].filter(Boolean).join(" • ") || "Parent / Guardian"}
              statusLabel={
                typeof g.linkedStudentCount === "number" ? `${g.linkedStudentCount} linked` : "ACTIVE"
              }
              statusTone="neutral"
              showDivider={idx < rows.length - 1}
              onPress={() => setSelectedId(g.id)}
            />
          ))}
        </SurfaceGroup>
      )}

      {page > 0 || rows.length >= 20 ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Previous")}
              variant="outline"
              compact
              disabled={page === 0}
              onPress={() => setPage((p) => Math.max(0, p - 1))}
            />
          </View>
          <AppText variant="micro" tone="secondary" tabular>
            Page {page + 1}
          </AppText>
          <View style={{ flex: 1 }}>
            <AppButton
              label={t("Next")}
              variant="outline"
              compact
              disabled={rows.length < 20}
              onPress={() => setPage((p) => p + 1)}
            />
          </View>
        </View>
      ) : null}

      <BottomSheet
        visible={Boolean(selectedId)}
        title={gd?.full_name ?? gd?.fullName ?? t("Guardians")}
        onClose={() => setSelectedId(null)}
      >
        {detailQ.isLoading ? (
          <ListSkeleton rows={3} rowHeight={48} />
        ) : detailQ.isError ? (
          <ApiQueryErrorState error={detailQ.error} onRetry={() => void detailQ.refetch()} />
        ) : (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup>
              <ListRow title="Phone" trailing={<AppText variant="bodyMedium" tabular>{gd?.primary_phone ?? gd?.primaryPhone ?? "—"}</AppText>} />
              <ListRow title="Email" trailing={<AppText variant="bodyMedium">{gd?.email ?? "—"}</AppText>} showDivider={Boolean(gd?.occupation)} />
              {gd?.occupation ? (
                <ListRow title="Occupation" trailing={<AppText variant="bodyMedium">{gd.occupation}</AppText>} showDivider={false} />
              ) : null}
            </SurfaceGroup>
            <AppText variant="micro" tone="secondary">
              LINKED CHILDREN ({children.length})
            </AppText>
            {children.length === 0 ? (
              <EmptyState title="No children linked" />
            ) : (
              <SurfaceGroup>
                {children.map((ch, idx, arr) => {
                  const sid = ch.student_id ?? ch.studentId;
                  return (
                    <ListRow
                      key={sid ?? String(idx)}
                      leading={<Users size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      title={ch.student_name ?? ch.studentName ?? "Student"}
                      subtitle={[ch.admission_number, ch.class_name, ch.relationship_type].filter(Boolean).join(" • ")}
                      trailing={ch.is_primary_contact ? <StatusIndicator label="PRIMARY" tone="success" showIcon={false} /> : undefined}
                      showChevron={Boolean(sid)}
                      showDivider={idx < arr.length - 1}
                      onPress={
                        sid
                          ? () => {
                              setSelectedId(null);
                              router.push({ pathname: "/(leadership)/students/[id]", params: { id: sid } } as never);
                            }
                          : undefined
                      }
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>
        )}
      </BottomSheet>
    </AppScreen>
  );
}
