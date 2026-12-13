import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { HomeworkCard } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface StudentAssignmentRow {
  id: string;
  title: string;
  subjectName?: string | null;
  dueAt?: string | null;
  maxMarks?: number | null;
  submissions?: Array<{
    status: string;
    score?: number | null;
  }>;
}

export default function StudentHomeworkListScreen() {
  const router = useRouter();
  const { colors, radius } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "COMPLETED">("ALL");

  const query = useQuery({
    queryKey: ["student-homework-list", epoch],
    queryFn: () =>
      mobileApi.get<{ assignments?: StudentAssignmentRow[]; items?: StudentAssignmentRow[] }>(
        "/api/v1/school/self-service/student/homework",
      ),
  });

  const rows = query.data?.assignments ?? query.data?.items ?? [];
  const filtered = rows.filter((r) => {
    const status = r.submissions?.[0]?.status ?? "PENDING";
    const done = status === "SUBMITTED" || status === "GRADED";
    if (filter === "PENDING") return !done;
    if (filter === "COMPLETED") return done;
    return true;
  });

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Homework & Assignments" showBack />}
    >
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["ALL", "PENDING", "COMPLETED"] as const).map((tab) => {
          const active = tab === filter;
          return (
            <Pressable
              key={tab}
              onPress={() => setFilter(tab)}
              style={{
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accentSoft : colors.card,
                borderRadius: radius.pill,
                paddingHorizontal: 14,
                paddingVertical: 7,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.accent : colors.text }}>
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {query.isLoading ? (
        <AppSkeleton lines={5} height={52} />
      ) : query.isError ? (
        <AppErrorState message="Failed to load homework list." onRetry={() => void query.refetch()} />
      ) : filtered.length === 0 ? (
        <AppEmptyState
          title="No homework in this view"
          description="Published classwork and pending homework submissions will show here."
        />
      ) : (
        filtered.map((item) => {
          const sub = item.submissions?.[0];
          const marksLabel =
            typeof sub?.score === "number" && item.maxMarks
              ? `Published Grade: ${sub.score}/${item.maxMarks}`
              : null;
          return (
            <HomeworkCard
              key={item.id}
              title={item.title}
              subjectName={item.subjectName}
              dueDate={item.dueAt ? item.dueAt.slice(0, 10) : null}
              status={sub?.status ?? "PENDING"}
              marksLabel={marksLabel}
              onPress={() => router.push(`/(student)/homework/${item.id}` as never)}
            />
          );
        })
      )}
    </AppScreen>
  );
}
