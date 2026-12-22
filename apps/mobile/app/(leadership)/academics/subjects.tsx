import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  PermissionDeniedState,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface SubjectRow {
  id: string;
  code: string;
  name: string;
  short_name?: string;
  category?: string;
  has_theory?: boolean;
  has_practical?: boolean;
  is_active?: boolean;
}

const CATEGORIES = ["CORE", "ELECTIVE", "LANGUAGE", "CO_CURRICULAR", "VOCATIONAL"] as const;

export default function AcademicsSubjectsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canCreateSubject = perms.has("subjects.create") || perms.has("subjects.manage");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("CORE");
  const [hasPractical, setHasPractical] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const q = useQuery({
    queryKey: ["leadership-academics-subjects", schoolId, epoch],
    queryFn: () => mobileApi.get<{ subjects?: SubjectRow[] }>("/api/v1/school/academics/subjects"),
    enabled: caps.canViewAcademics,
  });

  const createM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/academics/subjects", {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        shortName: shortName.trim() || name.trim().slice(0, 6).toUpperCase(),
        category,
        hasTheory: true,
        hasPractical,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setCode("");
      setName("");
      setShortName("");
      setHasPractical(false);
      setNotice({ text: "Subject added.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-academics-subjects"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-academics-subjects"] });
    },
    onError: (err) => setNotice({ text: t(toConciseErrorMessage(err, "Could not add subject.")), tone: "error" }),
  });

  const rows = useMemo(() => {
    const raw = q.data?.subjects ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return raw;
    return raw.filter((s) => s.name.toLowerCase().includes(term) || s.code.toLowerCase().includes(term));
  }, [q.data, search]);

  if (!caps.canViewAcademics) {
    return (
      <AppScreen header={<AppHeader title={t("Subjects")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <AppHeader
          title={t("Subjects")}
          showBack
          rightAction={
            canCreateSubject ? (
              <IconButton
                accessibilityLabel={t("Add Subject")}
                onPress={() => setCreateOpen(true)}
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search subjects by name or code" />

      {q.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No subjects found" />
      ) : (
        <SurfaceGroup>
          {rows.map((s, idx) => (
            <ListRow
              key={s.id}
              title={s.name}
              subtitle={`${s.code} • ${s.category ?? "CORE"}${s.has_practical ? " • Lab" : ""}`}
              leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={<StatusIndicator label={s.is_active === false ? "INACTIVE" : "ACTIVE"} tone={s.is_active === false ? "neutral" : "success"} />}
              showDivider={idx < rows.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet visible={createOpen} title={t("Add Subject")} onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Subject Code *" value={code} onChangeText={setCode} placeholder="e.g. MATH" />
          <TextInputField label="Subject Name *" value={name} onChangeText={setName} placeholder="e.g. Mathematics" />
          <TextInputField label="Short Name" value={shortName} onChangeText={setShortName} placeholder="e.g. Maths" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {CATEGORIES.map((c) => (
              <FilterChip key={c} label={c.replace(/_/g, " ")} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </View>
          <FilterChip label="Includes Practical / Lab" selected={hasPractical} onPress={() => setHasPractical((v) => !v)} />
          <AppButton
            label={t("Add Subject")}
            loading={createM.isPending}
            disabled={createM.isPending || code.trim().length < 2 || name.trim().length < 2}
            onPress={() => createM.mutate()}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
