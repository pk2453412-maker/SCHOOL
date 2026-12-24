import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Network, Plus, Tag } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  TextInputField,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalPillTabs,
  PrincipalScreen,
  PrincipalSectionCard,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface DepartmentRow {
  id: string;
  code: string;
  name: string;
  parent_name?: string | null;
  head_name?: string | null;
  member_count?: number;
}

interface DesignationRow {
  id: string;
  code: string;
  name: string;
  grade_level?: string | null;
  is_teaching?: boolean;
}

interface OrgNode {
  id: string;
  employeeId?: string;
  displayName?: string;
  display_name?: string;
  designationName?: string;
  designation_name?: string;
  departmentName?: string;
  department_name?: string;
  managerName?: string | null;
  manager_name?: string | null;
}

export default function PrincipalHrOrgScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"DEPARTMENTS" | "DESIGNATIONS" | "ORG_CHART">("DEPARTMENTS");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const deptsQ = useQuery({
    queryKey: ["principal-departments", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewHrOrg || caps.canViewEmployees) && tab === "DEPARTMENTS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: DepartmentRow[]; departments?: DepartmentRow[] } | DepartmentRow[]>(
        "/api/v1/school/departments",
        { signal },
      ),
  });

  const desigQ = useQuery({
    queryKey: ["principal-designations", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewHrOrg || caps.canViewEmployees) && tab === "DESIGNATIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: DesignationRow[]; designations?: DesignationRow[] } | DesignationRow[]>(
        "/api/v1/school/designations",
        { signal },
      ),
  });

  const orgQ = useQuery({
    queryKey: ["principal-org-chart", schoolId, epoch],
    enabled: Boolean(schoolId) && (caps.canViewHrOrg || caps.canViewEmployees) && tab === "ORG_CHART",
    queryFn: ({ signal }) =>
      mobileApi.get<{ nodes?: OrgNode[]; items?: OrgNode[] } | OrgNode[]>(
        "/api/v1/school/hr/organization-chart",
        { signal },
      ),
  });

  const canManageDepts = caps.permissions.has("hr.departments.manage");

  const createM = useMutation({
    mutationFn: () => {
      if (!code.trim() || !name.trim()) throw new Error("Enter code and name.");
      if (tab === "DEPARTMENTS") {
        return mobileApi.post("/api/v1/school/departments", {
          code: code.trim().toUpperCase(),
          name: name.trim(),
        });
      }
      return mobileApi.post("/api/v1/school/designations", {
        code: code.trim().toUpperCase(),
        name: name.trim(),
      });
    },
    onSuccess: () => {
      setCreateOpen(false);
      setCode("");
      setName("");
      setToast({ text: `${tab === "DEPARTMENTS" ? "Department" : "Designation"} created.`, tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-departments"] });
      void queryClient.invalidateQueries({ queryKey: ["principal-designations"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const depts = useMemo(() => {
    const raw = Array.isArray(deptsQ.data)
      ? deptsQ.data
      : deptsQ.data?.items ?? deptsQ.data?.departments ?? [];
    const term = search.trim().toLowerCase();
    return term ? raw.filter((d) => `${d.name} ${d.code}`.toLowerCase().includes(term)) : raw;
  }, [deptsQ.data, search]);

  const designations = useMemo(() => {
    const raw = Array.isArray(desigQ.data)
      ? desigQ.data
      : desigQ.data?.items ?? desigQ.data?.designations ?? [];
    const term = search.trim().toLowerCase();
    return term ? raw.filter((d) => `${d.name} ${d.code}`.toLowerCase().includes(term)) : raw;
  }, [desigQ.data, search]);

  const orgNodes = useMemo(() => {
    const raw = Array.isArray(orgQ.data)
      ? orgQ.data
      : orgQ.data?.nodes ?? orgQ.data?.items ?? [];
    const term = search.trim().toLowerCase();
    return term
      ? raw.filter((n) =>
          `${n.displayName ?? n.display_name ?? ""} ${n.departmentName ?? n.department_name ?? ""}`
            .toLowerCase()
            .includes(term),
        )
      : raw;
  }, [orgQ.data, search]);

  if (!caps.canViewHrOrg && !caps.canViewEmployees) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("HR & Staff")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  return (
    <PrincipalScreen
      refreshing={deptsQ.isRefetching || desigQ.isRefetching || orgQ.isRefetching}
      onRefresh={() => {
        if (tab === "DEPARTMENTS") void deptsQ.refetch();
        if (tab === "DESIGNATIONS") void desigQ.refetch();
        if (tab === "ORG_CHART") void orgQ.refetch();
      }}
      header={<PrincipalHeader title="HR Structure" subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <PrincipalPillTabs
        selected={tab}
        onSelect={setTab}
        tabs={[
          { key: "DEPARTMENTS", label: t("Departments") },
          { key: "DESIGNATIONS", label: t("Designations") },
          { key: "ORG_CHART", label: t("Organization Chart") },
        ]}
      />

      <PrincipalCard>
        <SearchInput value={search} onChangeText={setSearch} placeholder="Search..." />
      </PrincipalCard>

      {canManageDepts && tab !== "ORG_CHART" ? (
        <AppButton
          label={tab === "DEPARTMENTS" ? "Add Department" : "Add Designation"}
          onPress={() => setCreateOpen(true)}
          icon={<Plus size={16} color={colors.primaryForeground} strokeWidth={ICON_STROKE_WIDTH} />}
        />
      ) : null}

      {tab === "DEPARTMENTS" ? (
        deptsQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : deptsQ.isError ? (
          <ApiQueryErrorState
            error={deptsQ.error}
            onRetry={() => void deptsQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : depts.length === 0 ? (
          <EmptyState title="No departments configured" />
        ) : (
          <PrincipalSectionCard>
            {depts.map((d, idx, arr) => (
              <ListRow
                key={d.id}
                title={d.name}
                subtitle={[d.code, d.head_name ? `Head: ${d.head_name}` : null].filter(Boolean).join(" • ")}
                leading={<Building2 size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={d.member_count !== undefined ? `${d.member_count} staff` : undefined}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </PrincipalSectionCard>
        )
      ) : tab === "DESIGNATIONS" ? (
        desigQ.isLoading ? (
          <ListSkeleton rows={5} />
        ) : desigQ.isError ? (
          <ApiQueryErrorState error={desigQ.error} onRetry={() => void desigQ.refetch()} />
        ) : designations.length === 0 ? (
          <EmptyState title="No designations configured" />
        ) : (
          <PrincipalSectionCard>
            {designations.map((d, idx, arr) => (
              <ListRow
                key={d.id}
                title={d.name}
                subtitle={[d.code, d.grade_level].filter(Boolean).join(" • ")}
                leading={<Tag size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </PrincipalSectionCard>
        )
      ) : orgQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : orgQ.isError ? (
        <ApiQueryErrorState error={orgQ.error} onRetry={() => void orgQ.refetch()} />
      ) : orgNodes.length === 0 ? (
        <EmptyState title="No reporting hierarchy records yet" />
      ) : (
        <PrincipalSectionCard>
          {orgNodes.map((n, idx, arr) => {
            const empId = n.employeeId ?? n.id;
            const title = n.displayName ?? n.display_name ?? "Employee";
            const sub = [
              n.designationName ?? n.designation_name,
              n.departmentName ?? n.department_name,
              (n.managerName ?? n.manager_name)
                ? `Reports to: ${n.managerName ?? n.manager_name}`
                : "Top Leadership",
            ]
              .filter(Boolean)
              .join(" • ");
            return (
              <ListRow
                key={`${empId}-${idx}`}
                title={title}
                subtitle={sub}
                leading={<Network size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() =>
                  router.push({ pathname: "/(leadership)/employees/[id]", params: { id: empId } } as never)
                }
              />
            );
          })}
        </PrincipalSectionCard>
      )}

      <BottomSheet
        visible={createOpen}
        title={tab === "DEPARTMENTS" ? "New Department" : "New Designation"}
        onClose={() => setCreateOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          <TextInputField label="Code" required value={code} onChangeText={setCode} placeholder="SCI / PGT" />
          <TextInputField label="Name" required value={name} onChangeText={setName} placeholder="Science Department" />
          <AppButton label={t("Create")} loading={createM.isPending} onPress={() => createM.mutate()} />
        </View>
      </BottomSheet>
    </PrincipalScreen>
  );
}
