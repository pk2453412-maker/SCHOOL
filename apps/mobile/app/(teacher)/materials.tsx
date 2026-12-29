import React, { useEffect, useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { MOBILE_ENDPOINTS, createIdempotencyKey } from "@arclivo/api-client";
import { formatZonedDateTimeLabel } from "@arclivo/portal-core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ExternalLink, Eye, FolderOpen, Plus } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AssignmentUpload } from "@/components/forms/media-security-widgets";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useInvalidateTeacherLms,
  useTeacherClasses,
  useTeacherLmsClassrooms,
  useTeacherMaterials,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

const MATERIAL_KINDS = ["NOTE", "WORKSHEET", "VIDEO", "AUDIO", "EXTERNAL_LINK"] as const;

export default function TeacherMaterialsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{ subjectId?: string }>();
  const schoolTz = useAuthStore((s) => s.bootstrap?.school.timezone ?? "Asia/Kolkata");

  const materialsQ = useTeacherMaterials();
  const classesQ = useTeacherClasses({ includeStudents: false });
  const classroomsQ = useTeacherLmsClassrooms();
  const invalidateLms = useInvalidateTeacherLms();

  const materials = materialsQ.data ?? [];
  const classrooms = classroomsQ.data ?? [];

  const subjectOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const c of classesQ.data?.classes ?? []) {
      for (const s of c.subjects) {
        map.set(s.subjectId, { id: s.subjectId, name: s.subjectName });
      }
    }
    for (const m of materials) {
      if (m.subject) map.set(m.subject.id, { id: m.subject.id, name: m.subject.name });
    }
    return Array.from(map.values());
  }, [classesQ.data, materials]);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState(() => params.subjectId || "ALL");
  const [kindFilter, setKindFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "ARCHIVED">("ALL");

  const [addOpen, setAddOpen] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [category, setCategory] = useState<(typeof MATERIAL_KINDS)[number]>("NOTE");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [uploadedAsset, setUploadedAsset] = useState<{
    fileAssetId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!subjectId && subjectOptions[0]) setSubjectId(subjectOptions[0].id);
  }, [subjectId, subjectOptions]);

  const uploadBucket =
    category === "WORKSHEET"
      ? "worksheets"
      : category === "VIDEO"
        ? "videos"
        : category === "AUDIO"
          ? "audio"
          : "notes";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (subjectFilter !== "ALL" && m.subjectId !== subjectFilter) return false;
      if (kindFilter !== "ALL" && m.materialKind !== kindFilter) return false;
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (q) {
        const hay = [m.title, m.description, m.subject?.name, m.fileAsset?.originalFilename]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, subjectFilter, kindFilter, statusFilter, search]);

  async function handleSaveMaterial() {
    if (saving) return;
    setErrorMsg(null);
    setNotice(null);

    if (!subjectId) {
      setErrorMsg("Select a subject first.");
      return;
    }
    if (title.trim().length < 2) {
      setErrorMsg("Enter a material title.");
      return;
    }
    if (!uploadedAsset && !externalUrl.trim()) {
      setErrorMsg("Upload a file or enter an external resource URL.");
      return;
    }

    setSaving(true);
    try {
      await mobileApi.post(
        MOBILE_ENDPOINTS.lmsMaterials,
        {
          subjectId,
          digitalClassroomId: classroomId || null,
          category,
          title: title.trim(),
          description: description.trim() || undefined,
          externalUrl: externalUrl.trim() || null,
          fileAssetId: uploadedAsset?.fileAssetId ?? null,
          storageSubcategory: uploadBucket,
          mimeType: uploadedAsset?.mimeType,
          sizeBytes: uploadedAsset?.sizeBytes ?? 0,
        },
        { idempotencyKey: createIdempotencyKey("mat") },
      );
      setAddOpen(false);
      setTitle("");
      setDescription("");
      setExternalUrl("");
      setUploadedAsset(null);
      setNotice("Study material published to authorized students.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not publish study material.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(id: string, nextStatus: "PUBLISHED" | "ARCHIVED") {
    if (busyId) return;
    setBusyId(id);
    setErrorMsg(null);
    try {
      await mobileApi.patch(MOBILE_ENDPOINTS.lmsMaterialDetail(id), { status: nextStatus });
      setNotice(nextStatus === "ARCHIVED" ? "Material archived." : "Material republished.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update material.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppScreen
      refreshing={materialsQ.isRefetching}
      onRefresh={() => void materialsQ.refetch()}
      header={
        <ScreenHeader
          title={t("Learning Materials")}
          subtitle={`${materials.length} items`}
          showBack
          rightAction={
            subjectOptions.length > 0 ? (
              <PrimaryButton
                label={addOpen ? t("Close") : t("Upload")}
                compact
                icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setAddOpen((v) => !v)}
              />
            ) : undefined
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {notice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success }}>
            <AppText variant="bodyMedium" color={colors.success}>
              {notice}
            </AppText>
          </SurfaceGroup>
        ) : null}

        {errorMsg ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
            <AppText variant="bodyMedium" color={colors.error}>
              {errorMsg}
            </AppText>
          </SurfaceGroup>
        ) : null}

        {addOpen ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <SectionHeader title="Add Study Material" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {subjectOptions.map((s) => (
                <FilterChip
                  key={s.id}
                  label={s.name}
                  selected={subjectId === s.id}
                  onPress={() => {
                    setSubjectId(s.id);
                    setClassroomId("");
                  }}
                />
              ))}
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <FilterChip
                label="All Subject Classes"
                selected={!classroomId}
                onPress={() => setClassroomId("")}
              />
              {classrooms
                .filter((c) => !subjectId || c.subjectId === subjectId)
                .map((c) => (
                  <FilterChip
                    key={c.id}
                    label={`${c.academicClass?.name ?? ""} ${c.classSection?.name ?? ""}`}
                    selected={classroomId === c.id}
                    onPress={() => setClassroomId(c.id)}
                  />
                ))}
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {MATERIAL_KINDS.map((k) => (
                <FilterChip
                  key={k}
                  label={k.replace(/_/g, " ")}
                  selected={category === k}
                  onPress={() => setCategory(k)}
                />
              ))}
            </View>

            <TextInputField
              label="Material Title"
              required
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Chapter 4 Revision Notes PDF"
            />
            <TextInputField
              label="Description"
              value={description}
              onChangeText={setDescription}
              placeholder="Short summary for students"
              multiline
              numberOfLines={2}
            />

            {category === "EXTERNAL_LINK" ? (
              <TextInputField
                label="External URL"
                value={externalUrl}
                onChangeText={setExternalUrl}
                placeholder="https://..."
              />
            ) : (
              <>
                <AssignmentUpload
                  uploadPath={`${MOBILE_ENDPOINTS.lmsFilesUpload}?bucket=${uploadBucket}`}
                  onUploaded={(res) => setUploadedAsset(res)}
                />
                {uploadedAsset ? (
                  <AppText variant="micro" color={colors.success}>
                    Uploaded: {uploadedAsset.originalName} (
                    {Math.max(1, Math.round(uploadedAsset.sizeBytes / 1024))} KB)
                  </AppText>
                ) : null}
                <TextInputField
                  label="Or External Reference URL (optional)"
                  value={externalUrl}
                  onChangeText={setExternalUrl}
                  placeholder="https://..."
                />
              </>
            )}

            <PrimaryButton
              label="Publish Material"
              loading={saving}
              onPress={() => void handleSaveMaterial()}
            />
          </SurfaceGroup>
        ) : null}

        <TextInputField
          value={search}
          onChangeText={setSearch}
          placeholder="Search study materials..."
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <FilterChip
            label={t("All Subjects")}
            selected={subjectFilter === "ALL"}
            onPress={() => setSubjectFilter("ALL")}
          />
          {subjectOptions.map((s) => (
            <FilterChip
              key={s.id}
              label={s.name}
              selected={subjectFilter === s.id}
              onPress={() => setSubjectFilter(s.id)}
            />
          ))}
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {(["ALL", "PUBLISHED", "ARCHIVED"] as const).map((st) => (
            <FilterChip
              key={st}
              label={st === "ALL" ? t("All") : st}
              selected={statusFilter === st}
              onPress={() => setStatusFilter(st)}
            />
          ))}
          {MATERIAL_KINDS.map((k) => (
            <FilterChip
              key={k}
              label={k.replace(/_/g, " ")}
              selected={kindFilter === k}
              onPress={() => setKindFilter((cur) => (cur === k ? "ALL" : k))}
            />
          ))}
        </View>

        {materialsQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : materialsQ.isError ? (
          <ErrorState
            message={materialsQ.error?.message}
            onRetry={() => void materialsQ.refetch()}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<FolderOpen size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            title="No study materials found"
            description="Upload notes, worksheets, or external study resources."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {filtered.map((m) => (
              <SurfaceGroup key={m.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: spacing.sm,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="rowTitle">{m.title}</AppText>
                    <AppText variant="micro" tone="secondary">
                      {[
                        m.subject?.name,
                        m.materialKind.replace(/_/g, " "),
                        m.fileAsset?.originalFilename,
                        m.publishedAt
                          ? formatZonedDateTimeLabel(
                              m.publishedAt,
                              schoolTz,
                              deviceLocaleTag,
                            )
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </AppText>
                  </View>
                  <StatusIndicator
                    label={m.status}
                    tone={m.status === "PUBLISHED" ? "success" : "neutral"}
                  />
                </View>

                {m.description ? <AppText variant="body">{m.description}</AppText> : null}

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {m.fileAssetId ? (
                    <SecondaryButton
                      label={t("Preview")}
                      compact
                      icon={<Eye size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                      onPress={() =>
                        router.push({
                          pathname: "/(shared)/document-viewer",
                          params: {
                            title: m.title,
                            path: MOBILE_ENDPOINTS.lmsFileStream(m.fileAssetId!),
                            mimeType: m.fileAsset?.mimeType ?? "application/pdf",
                            sensitive: "0",
                          },
                        })
                      }
                    />
                  ) : null}
                  {m.externalUrl ? (
                    <SecondaryButton
                      label="Open Link"
                      compact
                      icon={<ExternalLink size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                      onPress={() => void Linking.openURL(m.externalUrl!)}
                    />
                  ) : null}
                  <SecondaryButton
                    label={m.status === "ARCHIVED" ? "Republish" : "Archive"}
                    compact
                    loading={busyId === m.id}
                    onPress={() =>
                      void toggleStatus(m.id, m.status === "ARCHIVED" ? "PUBLISHED" : "ARCHIVED")
                    }
                  />
                </View>
              </SurfaceGroup>
            ))}
          </View>
        )}
      </View>
    </AppScreen>
  );
}
