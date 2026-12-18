import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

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
      header={<ScreenHeader title="Tasks & Homework" showBack />}
    >
      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { value: "ALL", label: "All" },
          { value: "PENDING", label: "Pending" },
          { value: "COMPLETED", label: "Completed" },
        ]}
      />

      {query.isLoading ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No homework in this view" />
      ) : (
        <SurfaceGroup>
          {filtered.map((item, idx) => {
            const sub = item.submissions?.[0];
            const status = sub?.status ?? "PENDING";
            const marksLabel =
              typeof sub?.score === "number" && item.maxMarks
                ? `${sub.score}/${item.maxMarks}`
                : null;
            return (
              <ListRow
                key={item.id}
                title={item.title}
                subtitle={[
                  item.subjectName,
                  item.dueAt ? `Due ${item.dueAt.slice(0, 10)}` : null,
                  marksLabel,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={status}
                    tone={status === "SUBMITTED" || status === "GRADED" ? "success" : "warning"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < filtered.length - 1}
                onPress={() => router.push(`/(student)/homework/${item.id}` as never)}
              />
            );
          })}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
