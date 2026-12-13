import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";
import type { TeacherDashboardPayload } from "./index";

export default function TeacherHomeworkCreateScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, radius } = useAppTheme();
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
      setError("Select one of your assigned classes.");
      return;
    }
    if (title.trim().length < 3 || instructions.trim().length < 5) {
      setError("Enter a clear homework title and instructions.");
      return;
    }
    const parsedMarks = Number.parseFloat(maxMarks);
    if (!Number.isFinite(parsedMarks) || parsedMarks <= 0 || parsedMarks > 1000) {
      setError("Maximum marks must be between 1 and 1000.");
      return;
    }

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
    <AppScreen header={<AppHeader title="Create Class Homework" showBack />}>
      <AppCard title="Target Assigned Class & Subject">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {classes.map((cls, idx) => {
            const active = idx === selectedIdx;
            return (
              <Pressable
                key={cls.id}
                onPress={() => setSelectedIdx(idx)}
                style={{
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? colors.accentSoft : colors.surfaceMuted,
                  borderRadius: radius.pill,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: "600", color: active ? colors.accent : colors.text }}>
                  {cls.className} {cls.sectionName ?? ""} • {cls.subjectName}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </AppCard>

      <AppCard title="Homework Details">
        <AppInput label="Title" value={title} onChangeText={setTitle} placeholder="e.g., Algebra Worksheet 4" />
        <AppInput
          label="Instructions"
          value={instructions}
          onChangeText={setInstructions}
          placeholder="Step-by-step instructions for students"
          multiline
          numberOfLines={4}
        />
        <AppInput
          label="Due Date (YYYY-MM-DD)"
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="2026-12-22"
        />
        <AppInput
          label="Maximum Marks"
          value={maxMarks}
          onChangeText={setMaxMarks}
          keyboardType="numeric"
        />
        {error ? <Text style={{ color: colors.danger, fontSize: 12 }}>{error}</Text> : null}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Save Draft"
              variant="secondary"
              disabled={busy}
              onPress={() => void handleSave(false)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton
              label="Publish Homework"
              loading={busy}
              onPress={() => void handleSave(true)}
            />
          </View>
        </View>
      </AppCard>
    </AppScreen>
  );
}
