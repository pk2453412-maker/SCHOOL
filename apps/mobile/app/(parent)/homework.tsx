import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  FilterChip,
  TextInputField,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentHomeworkList, useSwitchParentChild } from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

import {
  studentAssignmentList,
  studentSchoolDate,
  studentWorkFilters,
  type StudentWorkFilter,
  parentWorkBadge,
  schoolDateTime,
} from "@arclivo/portal-core";

export default function ParentHomeworkListScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);

  const [filter, setFilter] = useState<StudentWorkFilter>("pending");
  const hwQ = useParentHomeworkList(activeChild?.id, canAccess);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("ALL");
  const [sort, setSort] = useState<"due" | "title">("due");
  const timezone = bootstrap?.school.timezone ?? "Asia/Kolkata";
  const rows = hwQ.data ?? [];
  const subjects = new Map(
    rows.flatMap((row) =>
      row.subject ? [[row.subject.id || row.subject.name, row.subject.name] as const] : [],
    ),
  );
  const { visible: items, counts } = studentAssignmentList(
    rows.map((row) => ({ ...row, schoolTimezone: timezone })),
    {
      todayIso: studentSchoolDate(new Date(), timezone),
      tab: filter,
      query,
      subject: subjects.has(subject) ? subject : "ALL",
      sortBy: sort,
    },
  );

  return (
    <AppScreen
      refreshing={hwQ.isRefetching}
      onRefresh={canAccess ? () => void hwQ.refetch() : undefined}
      header={<ScreenHeader title={t("Homework")} subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccess ? (
        <PermissionDeniedState message={t("Academic access is disabled for this child.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <TextInputField
              accessibilityLabel={t("Search homework")}
              placeholder={t("Search homework…")}
              value={query}
              onChangeText={setQuery}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm }}
            >
              {studentWorkFilters.map(([key, label]) => (
                <FilterChip
                  key={key}
                  label={t(label) + " " + counts[key]}
                  selected={filter === key}
                  onPress={() => setFilter(key)}
                />
              ))}
            </ScrollView>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm }}
            >
              <FilterChip
                label={sort === "due" ? t("Due date ↑") : t("Title A–Z")}
                selected
                onPress={() => setSort(sort === "due" ? "title" : "due")}
              />
              <FilterChip
                label={t("All subjects")}
                selected={!subjects.has(subject)}
                onPress={() => setSubject("ALL")}
              />
              {[...subjects].map(([key, name]) => (
                <FilterChip
                  key={key}
                  label={name}
                  selected={subject === key}
                  onPress={() => setSubject(key)}
                />
              ))}
            </ScrollView>
          </SurfaceGroup>

          {hwQ.isLoading ? (
            <ListSkeleton rows={5} />
          ) : hwQ.isError ? (
            <ApiQueryErrorState error={hwQ.error} onRetry={() => void hwQ.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title={t("No matching homework")}
              description={t("Try selecting another filter.")}
            />
          ) : (
            <SurfaceGroup>
              {items.map(({ item, state, urgency }, idx, arr) => {
                const badge = parentWorkBadge(state, urgency);
                const dueDate = item.dueAt ? schoolDateTime(item.dueAt, timezone) : "—";
                const publishedScore = item.submissions?.[0]?.grade?.obtainedMarks;
                return (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={[
                      item.subject?.name,
                      item.createdByEmployee?.displayName,
                      `${t("Due")}: ${dueDate}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={
                          publishedScore != null ? String(publishedScore) + " pts" : t(badge.label)
                        }
                        tone={badge.tone}
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(parent)/homework/[id]",
                        params: { id: item.id },
                      })
                    }
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      )}
    </AppScreen>
  );
}
