import React, { useState } from "react";
import { View } from "react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  SegmentedControl,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  useCreateDepartment,
  useCreateDesignation,
  useHrMetadata,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function HrDepartmentsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? null);

  const [tab, setTab] = useState<"DEPT" | "DESIG">("DEPT");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [isTeaching, setIsTeaching] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const metaQ = useHrMetadata(true);
  const deptM = useCreateDepartment();
  const desigM = useCreateDesignation();

  const submit = () => {
    if (!code.trim() || name.trim().length < 2) {
      setNotice({ text: "Enter a valid code and name.", tone: "error" });
      return;
    }
    if (tab === "DEPT") {
      deptM.mutate(
        {
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: desc.trim() || null,
          branchId,
        },
        {
          onSuccess: () => {
            setSheetOpen(false);
            setCode("");
            setName("");
            setDesc("");
            setNotice({ text: "Department saved.", tone: "success" });
          },
          onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
        },
      );
    } else {
      desigM.mutate(
        {
          code: code.trim().toUpperCase(),
          name: name.trim(),
          categoryKey: isTeaching ? "TEACHING" : "NON_TEACHING",
          hierarchyLevel: isTeaching ? 4 : 5,
          isTeachingRole: isTeaching,
        },
        {
          onSuccess: () => {
            setSheetOpen(false);
            setCode("");
            setName("");
            setNotice({ text: "Designation saved.", tone: "success" });
          },
          onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
        },
      );
    }
  };

  const departments = metaQ.data?.departments ?? [];
  const designations = metaQ.data?.designations ?? [];

  return (
    <AppScreen
      refreshing={metaQ.isRefetching}
      onRefresh={() => void metaQ.refetch()}
      header={
        <AppHeader
          title={t("Departments & Designations")}
          showBack
          rightAction={
            <AppButton
              label={tab === "DEPT" ? t("Add Department") : t("Add Designation")}
              compact
              onPress={() => setSheetOpen(true)}
            />
          }
        />
      }
    >
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          options={[
            { value: "DEPT", label: t("Departments") },
            { value: "DESIG", label: t("Designations") },
          ]}
          value={tab}
          onChange={(v) => setTab(v as "DEPT" | "DESIG")}
        />

        {metaQ.isLoading ? (
          <DirectorySkeleton rows={5} />
        ) : metaQ.isError ? (
          <ApiQueryErrorState error={metaQ.error} onRetry={() => void metaQ.refetch()} />
        ) : tab === "DEPT" ? (
          departments.length === 0 ? (
            <EmptyState title={t("No departments configured")} />
          ) : (
            <SurfaceGroup>
              {departments.map((d, idx, arr) => (
                <ListRow
                  key={d.id}
                  title={d.name}
                  subtitle={[d.code, d.description].filter(Boolean).join(" · ")}
                  trailing={
                    <AppText variant="bodyMedium" tabular>
                      {d.employee_count ?? 0}
                    </AppText>
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )
        ) : designations.length === 0 ? (
          <EmptyState title={t("No designations configured")} />
        ) : (
          <SurfaceGroup>
            {designations.map((g, idx, arr) => (
              <ListRow
                key={g.id}
                title={g.name}
                subtitle={[g.code, g.is_teaching_role ? t("Teaching") : t("Non-Teaching")]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <AppText variant="bodyMedium" tabular>
                    {g.employee_count ?? 0}
                  </AppText>
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>

      <BottomSheet
        visible={sheetOpen}
        title={tab === "DEPT" ? t("Add Department") : t("Add Designation")}
        onClose={() => setSheetOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label={t("Code")}
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            placeholder={tab === "DEPT" ? "e.g. SCI" : "e.g. PGT"}
          />
          <TextInputField
            label={t("Name")}
            value={name}
            onChangeText={setName}
            placeholder={tab === "DEPT" ? "Science Department" : "Senior Teacher"}
          />
          {tab === "DEPT" ? (
            <TextInputField
              label={t("Description")}
              value={desc}
              onChangeText={setDesc}
            />
          ) : (
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <FilterChip
                label={t("Teaching")}
                selected={isTeaching}
                onPress={() => setIsTeaching(true)}
              />
              <FilterChip
                label={t("Non-Teaching")}
                selected={!isTeaching}
                onPress={() => setIsTeaching(false)}
              />
            </View>
          )}
          <AppButton
            label={tab === "DEPT" ? t("Add Department") : t("Add Designation")}
            loading={deptM.isPending || desigM.isPending}
            onPress={submit}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
