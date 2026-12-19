import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useTeacherClasses } from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  DocumentRow,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SelectInput,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface MaterialItem {
  id: string;
  title: string;
  category: string;
  chapterLabel?: string | null;
  mimeType?: string | null;
  externalUrl?: string | null;
  fileAssetId?: string | null;
  subject?: { name: string } | null;
}

export default function TeacherMaterialsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const classesQ = useTeacherClasses();
  const matQ = useQuery({
    queryKey: ["teacher-lms-materials", epoch],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ materials?: MaterialItem[] }>("/api/v1/school/lms/materials", { signal })
        .then((r) => r.materials ?? []),
  });

  const subjectOptions = React.useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    for (const c of classesQ.data?.classes ?? []) {
      for (const s of c.subjects) {
        if (!map.has(s.subjectId)) {
          map.set(s.subjectId, { value: s.subjectId, label: `${s.subjectName} (${s.subjectCode})` });
        }
      }
    }
    return Array.from(map.values());
  }, [classesQ.data]);

  const [createOpen, setCreateOpen] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<"NOTE" | "WORKSHEET" | "VIDEO" | "EXTERNAL_LINK">("NOTE");
  const [chapterLabel, setChapterLabel] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [description, setDescription] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/lms/materials", {
        subjectId: subjectId || subjectOptions[0]?.value,
        category,
        title: title.trim(),
        description: description.trim() || undefined,
        chapterLabel: chapterLabel.trim() || undefined,
        externalUrl: externalUrl.trim() || null,
        storageSubcategory: category === "WORKSHEET" ? "worksheets" : "notes",
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setTitle("");
      setChapterLabel("");
      setExternalUrl("");
      setDescription("");
      setFormErr(null);
      setToast({ text: t("Learning material published."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-lms-materials"] });
    },
    onError: (err) => setFormErr(toConciseErrorMessage(err)),
  });

  const materials = matQ.data ?? [];

  return (
    <AppScreen
      refreshing={matQ.isRefetching}
      onRefresh={() => void matQ.refetch()}
      header={
        <ScreenHeader
          title={t("Learning Materials")}
          showBack
          rightAction={
            subjectOptions.length > 0 ? (
              <PrimaryButton
                label={t("Add")}
                compact
                onPress={() => {
                  setSubjectId(subjectOptions[0]?.value ?? "");
                  setCreateOpen(true);
                }}
                icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      {matQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : matQ.isError ? (
        <ApiQueryErrorState error={matQ.error} onRetry={() => void matQ.refetch()} />
      ) : materials.length === 0 ? (
        <EmptyState title={t("No learning materials uploaded yet")} />
      ) : (
        <SurfaceGroup>
          {materials.map((m, idx, arr) => (
            <DocumentRow
              key={m.id}
              title={m.title}
              subtitle={[m.subject?.name, m.category, m.chapterLabel].filter(Boolean).join(" · ")}
              actionLabel={t("Open")}
              showDivider={idx < arr.length - 1}
              onPress={() =>
                router.push({
                  pathname: "/(shared)/document-viewer",
                  params: {
                    title: m.title,
                    path: `/api/v1/school/lms/materials/${encodeURIComponent(m.id)}/stream`,
                    mimeType: m.mimeType ?? "application/pdf",
                    sensitive: "0",
                  },
                })
              }
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet visible={createOpen} title={t("Add Learning Material")} onClose={() => setCreateOpen(false)}>
        <SelectInput
          label={t("Subject")}
          value={subjectId || subjectOptions[0]?.value || ""}
          options={subjectOptions}
          onSelect={setSubjectId}
        />
        <SelectInput
          label={t("Category")}
          value={category}
          options={[
            { label: t("Study Notes"), value: "NOTE" },
            { label: t("Worksheet"), value: "WORKSHEET" },
            { label: t("Video Resource"), value: "VIDEO" },
            { label: t("Approved External Link"), value: "EXTERNAL_LINK" },
          ]}
          onSelect={(v) => setCategory(v as "NOTE" | "WORKSHEET" | "VIDEO" | "EXTERNAL_LINK")}
        />
        <TextInputField label={t("Title")} required value={title} onChangeText={setTitle} />
        <TextInputField label={t("Chapter Label")} value={chapterLabel} onChangeText={setChapterLabel} />
        <TextInputField
          label={t("Resource URL (optional)")}
          value={externalUrl}
          onChangeText={setExternalUrl}
          autoCapitalize="none"
          placeholder="https://..."
        />
        <TextInputField
          label={t("Description")}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={2}
        />
        {formErr ? (
          <AppText variant="micro" color={colors.error}>
            {formErr}
          </AppText>
        ) : null}
        <PrimaryButton
          label={createMutation.isPending ? t("Saving...") : t("Save Material")}
          loading={createMutation.isPending}
          disabled={title.trim().length < 2 || createMutation.isPending}
          onPress={() => createMutation.mutate()}
        />
      </BottomSheet>
    </AppScreen>
  );
}
