import React, { useState } from "react";
import { View } from "react-native";
import { Plus } from "lucide-react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  usePublishTeacherAnnouncement,
  useTeacherAnnouncements,
  useTeacherClasses,
} from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherAnnouncementsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const annQ = useTeacherAnnouncements();
  const classesQ = useTeacherClasses();
  const publishMutation = usePublishTeacherAnnouncement();

  const classes = classesQ.data?.classes ?? [];
  const [createOpen, setCreateOpen] = useState(false);
  const [classKey, setClassKey] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "IMPORTANT" | "EMERGENCY">("NORMAL");
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const selectedClass =
    classes.find((c) => `${c.academicClassId}:${c.sectionId ?? "all"}` === classKey) ?? classes[0];

  const handleSave = (publishNow: boolean) => {
    setErrMsg(null);
    if (!selectedClass) {
      setErrMsg(t("Select an assigned class."));
      return;
    }
    publishMutation.mutate(
      {
        academicClassId: selectedClass.academicClassId,
        sectionId: selectedClass.sectionId,
        title: title.trim(),
        content: content.trim(),
        priority,
        publishNow,
      },
      {
        onSuccess: () => {
          setCreateOpen(false);
          setTitle("");
          setContent("");
          setToast(publishNow ? t("Announcement published to class.") : t("Announcement draft saved."));
        },
        onError: (err) => setErrMsg(toConciseErrorMessage(err)),
      },
    );
  };

  const announcements = annQ.data?.announcements ?? [];

  return (
    <AppScreen
      refreshing={annQ.isRefetching}
      onRefresh={() => void annQ.refetch()}
      header={
        <ScreenHeader
          title={t("Class Announcements")}
          showBack
          rightAction={
            classes.length > 0 ? (
              <PrimaryButton
                label={t("New")}
                compact
                onPress={() => {
                  setClassKey(`${classes[0].academicClassId}:${classes[0].sectionId ?? "all"}`);
                  setCreateOpen(true);
                }}
                icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast} tone="success" /> : null}

      {annQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : annQ.isError ? (
        <ApiQueryErrorState error={annQ.error} onRetry={() => void annQ.refetch()} />
      ) : announcements.length === 0 ? (
        <EmptyState title={t("No class announcements published yet")} />
      ) : (
        <SurfaceGroup>
          {announcements.map((a, idx, arr) => (
            <ListRow
              key={a.id}
              title={a.title}
              subtitle={a.content}
              trailing={
                <StatusIndicator
                  label={a.status}
                  tone={a.status === "PUBLISHED" ? "success" : "warning"}
                  showIcon={false}
                />
              }
              showDivider={idx < arr.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet visible={createOpen} title={t("New Class Announcement")} onClose={() => setCreateOpen(false)}>
        <SelectInput
          label={t("Assigned Class")}
          value={classKey}
          options={classes.map((c) => ({
            label: `${c.className}${c.sectionName ? ` · ${c.sectionName}` : ""}`,
            value: `${c.academicClassId}:${c.sectionId ?? "all"}`,
          }))}
          onSelect={setClassKey}
        />
        <SelectInput
          label={t("Priority")}
          value={priority}
          options={[
            { label: t("Normal"), value: "NORMAL" },
            { label: t("Important"), value: "IMPORTANT" },
            { label: t("Emergency"), value: "EMERGENCY" },
          ]}
          onSelect={(v) => setPriority(v as "NORMAL" | "IMPORTANT" | "EMERGENCY")}
        />
        <TextInputField label={t("Title")} required value={title} onChangeText={setTitle} />
        <TextInputField
          label={t("Message")}
          required
          value={content}
          onChangeText={setContent}
          multiline
          numberOfLines={4}
        />
        {errMsg ? (
          <AppText variant="micro" color={colors.error}>
            {errMsg}
          </AppText>
        ) : null}
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label={t("Save Draft")}
              disabled={publishMutation.isPending || title.trim().length < 3 || content.trim().length < 5}
              onPress={() => handleSave(false)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={t("Publish")}
              loading={publishMutation.isPending}
              disabled={publishMutation.isPending || title.trim().length < 3 || content.trim().length < 5}
              onPress={() => handleSave(true)}
            />
          </View>
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
