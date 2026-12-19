import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherClasses, useTeacherStudents } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherStudentsDirectoryScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [searchText, setSearchText] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  const classesQ = useTeacherClasses();
  const studentsQ = useTeacherStudents({
    q: searchText.trim(),
    classId: selectedClassId || undefined,
  });

  const classes = classesQ.data?.classes ?? [];
  const students = studentsQ.data?.students ?? [];

  return (
    <AppScreen
      refreshing={studentsQ.isRefetching}
      onRefresh={() => void studentsQ.refetch()}
      header={<ScreenHeader title={t("Student Directory")} showBack />}
    >
      <SearchInput
        value={searchText}
        onChangeText={setSearchText}
        placeholder={t("Search by name or admission number")}
      />

      {classes.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <FilterChip label={t("All")} selected={!selectedClassId} onPress={() => setSelectedClassId("")} />
          {classes.map((c) => (
            <FilterChip
              key={`${c.academicClassId}:${c.sectionId ?? "all"}`}
              label={`${c.className}${c.sectionName ? ` ${c.sectionName}` : ""}`}
              selected={selectedClassId === c.academicClassId}
              onPress={() => setSelectedClassId(c.academicClassId)}
            />
          ))}
        </ScrollView>
      ) : null}

      {studentsQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : studentsQ.isError ? (
        <ApiQueryErrorState error={studentsQ.error} onRetry={() => void studentsQ.refetch()} />
      ) : students.length === 0 ? (
        <EmptyState title={t("No matching students")} />
      ) : (
        <View>
          <SurfaceGroup>
            {students.map((st, idx, arr) => (
              <ListRow
                key={st.id}
                title={st.name}
                subtitle={[
                  st.className,
                  st.sectionName,
                  st.rollNumber ? `${t("Roll")} ${st.rollNumber}` : null,
                  st.admissionNumber,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  st.attendancePercentage !== null ? (
                    <StatusIndicator
                      label={`${st.attendancePercentage}%`}
                      tone={st.attendancePercentage >= 75 ? "success" : "warning"}
                      showIcon={false}
                    />
                  ) : undefined
                }
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/students/[id]",
                    params: { id: st.id },
                  })
                }
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
