import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  DatePickerField,
  FilterChip,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { validateMarkInput } from "@/features/academics/marks-validation";
import type { TeacherDashboardPayload } from "./index";

export default function TeacherHomeworkCreateScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const dash = useQuery({
    queryKey: ["teacher-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TeacherDashboardPayload>(MOBILE_ENDPOINTS.dashboard("teacher")),
  });

  const classes = dash.data?.assignedClasses ?? [];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 86400_000).toISOString().slice(0, 10));
  const [maxMarks, setMaxMarks] = useState("20");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = classes[selectedIdx] ?? null;

  const handleSave = async (publishNow: boolean) => {
    setError(null);
    if (!selected) {
      setError("Select an assigned class.");
      return;
    }
    if (title.trim().length < 3 || instructions.trim().length < 5) {
      setError("Enter a title and instructions.");
      return;
    }
    const markValidation = validateMarkInput(maxMarks, 1000, "Maximum marks");
    if (!markValidation.valid || markValidation.value <= 0) {
      setError(
        markValidation.valid
          ? "Maximum marks must be between 1 and 1000."
          : markValidation.message,
      );
      return;
    }
    const parsedMarks = markValidation.value;

    setBusy(true);
    try {
      const res = await mobileApi.post<{ assignment: { id: string } }>(
        "/api/v1/school/lms/assignments",
        {
          branchId: selected.branchId,
          academicClassId: selected.academicClassId,
          sectionId: selected.sectionId,
          subjectId: selected.subjectId,
          assignmentType: "HOMEWORK",
          title: title.trim(),
          instructions: instructions.trim(),
          dueAt: `${dueDate}T23:59:00.000Z`,
          maxMarks: parsedMarks,
        },
      );
      if (publishNow && res.assignment?.id) {
        await mobileApi.post(`/api/v1/school/lms/assignments/${res.assignment.id}/publish`, {});
      }
      await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      router.back();
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "Could not save homework.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen header={<ScreenHeader title="Create homework" showBack />}>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Class & subject" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {classes.map((cls, idx) => (
            <FilterChip
              key={cls.id}
              label={`${cls.className}${cls.sectionName ? ` ${cls.sectionName}` : ""} · ${cls.subjectName}`}
              selected={idx === selectedIdx}
              onPress={() => setSelectedIdx(idx)}
            />
          ))}
        </ScrollView>
      </View>

      <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
        <TextInputField
          label="Title"
          required
          value={title}
          onChangeText={setTitle}
          placeholder="Algebra Worksheet 4"
        />
        <TextInputField
          label="Instructions"
          required
          value={instructions}
          onChangeText={setInstructions}
          placeholder="Clear instructions for students"
          multiline
          numberOfLines={4}
        />
        <DatePickerField label="Due date" value={dueDate} onChange={setDueDate} />
        <TextInputField
          label="Max marks"
          required
          value={maxMarks}
          onChangeText={setMaxMarks}
          keyboardType="numeric"
        />
        {error ? (
          <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label="Save draft"
              disabled={busy}
              onPress={() => void handleSave(false)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label="Publish"
              loading={busy}
              onPress={() => void handleSave(true)}
            />
          </View>
        </View>
      </SurfaceGroup>
    </AppScreen>
  );
}
