import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  StatusIndicator,
  TextInputField,
  Toast,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalCard,
  PrincipalHeader,
  PrincipalScreen,
  PrincipalSectionCard,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface TransferRow {
  id: string;
  student_id: string;
  preferred_display_name: string;
  admission_number: string;
  transfer_type: string;
  from_branch_name?: string | null;
  to_branch_name?: string | null;
  destination_school_name?: string | null;
  effective_date: string;
  reason: string;
  status: string;
}

interface StudentPick {
  id: string;
  displayName?: string;
  fullName?: string;
  admissionNumber?: string;
}

export default function PrincipalTransfersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [sheetMode, setSheetMode] = useState<"NONE" | "TRANSFER" | "WITHDRAW">("NONE");
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [reason, setReason] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const q = useQuery({
    queryKey: ["principal-student-transfers", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewStudents,
    queryFn: ({ signal }) =>
      mobileApi.get<{ transfers?: TransferRow[] }>("/api/v1/school/students/transfers?limit=60", {
        signal,
      }),
  });

  const studentsQ = useQuery({
    queryKey: ["principal-students-picker", schoolId, studentQuery, epoch],
    enabled: Boolean(schoolId) && sheetMode !== "NONE",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: StudentPick[] }>(
        `/api/v1/school/students?page=0&pageSize=12&search=${encodeURIComponent(studentQuery)}`,
        { signal },
      ),
  });

  const canTransfer = caps.permissions.has("students.transfer");
  const canWithdraw = caps.permissions.has("students.withdraw");
  const branches = bootstrap?.branch.authorizedBranches ?? [];

  const submitM = useMutation({
    mutationFn: () => {
      if (!selectedStudentId) throw new Error("Select a student.");
      if (!reason.trim()) throw new Error("Enter a reason.");
      if (sheetMode === "TRANSFER") {
        if (!selectedBranchId) throw new Error("Select destination branch.");
        return mobileApi.post(`/api/v1/school/students/${selectedStudentId}/transfer`, {
          transferType: "INTERNAL_BRANCH",
          toBranchId: selectedBranchId,
          effectiveDate,
          reason: reason.trim(),
        });
      }
      return mobileApi.post(`/api/v1/school/students/${selectedStudentId}/withdraw`, {
        effectiveDate,
        reason: reason.trim(),
      });
    },
    onSuccess: () => {
      setConfirmOpen(false);
      setSheetMode("NONE");
      setReason("");
      setSelectedStudentId("");
      setToast({ text: "Student lifecycle update saved.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["principal-student-transfers"] });
    },
    onError: (err) => {
      setConfirmOpen(false);
      setToast({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const filtered = useMemo(() => {
    const raw = q.data?.transfers ?? [];
    const term = search.trim().toLowerCase();
    return raw.filter((item) => {
      if (typeFilter !== "ALL" && item.transfer_type !== typeFilter) return false;
      if (term) {
        const hay = `${item.preferred_display_name} ${item.admission_number} ${item.reason}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [q.data?.transfers, typeFilter, search]);

  if (!caps.canViewStudents) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("Transfers & Withdrawals")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  return (
    <PrincipalScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <PrincipalHeader
          title={t("Transfers & Withdrawals")}
          subtitle={t("Principal")}
          badgeText={filtered.length > 0 ? String(filtered.length) : undefined}
          showBack
        />
      }
    >
      <LeadershipContextBar />
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        {canTransfer ? (
          <View style={{ flex: 1 }}>
            <AppButton label="New Transfer" variant="secondary" compact onPress={() => setSheetMode("TRANSFER")} />
          </View>
        ) : null}
        {canWithdraw ? (
          <View style={{ flex: 1 }}>
            <AppButton label="Record Withdrawal" variant="outline" compact onPress={() => setSheetMode("WITHDRAW")} />
          </View>
        ) : null}
      </View>

      <PrincipalCard>
        <SearchInput value={search} onChangeText={setSearch} placeholder="Search student or admission #" />
      </PrincipalCard>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {["ALL", "INTERNAL_BRANCH", "SCHOOL_LEAVING", "WITHDRAWAL"].map((st) => (
          <FilterChip
            key={st}
            label={st === "ALL" ? "All" : st.replace(/_/g, " ")}
            selected={typeFilter === st}
            onPress={() => setTypeFilter(st)}
          />
        ))}
      </ScrollView>

      {q.isLoading ? (
        <ListSkeleton rows={5} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No transfer or withdrawal records" />
      ) : (
        <PrincipalSectionCard>
          {filtered.map((row, idx, arr) => (
            <ListRow
              key={row.id}
              title={`${row.preferred_display_name} (${row.admission_number})`}
              subtitle={[
                row.transfer_type.replace(/_/g, " "),
                row.from_branch_name && row.to_branch_name
                  ? `${row.from_branch_name} → ${row.to_branch_name}`
                  : row.destination_school_name,
                String(row.effective_date).slice(0, 10),
                row.reason,
              ]
                .filter(Boolean)
                .join(" • ")}
              leading={<ArrowRightLeft size={16} color={colors.primary} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={
                <StatusIndicator
                  label={row.status}
                  tone={row.status === "COMPLETED" ? "success" : "warning"}
                  showIcon={false}
                />
              }
              showChevron
              showDivider={idx < arr.length - 1}
              onPress={() =>
                router.push({ pathname: "/(leadership)/students/[id]", params: { id: row.student_id } } as never)
              }
            />
          ))}
        </PrincipalSectionCard>
      )}

      <BottomSheet
        visible={sheetMode !== "NONE"}
        title={sheetMode === "TRANSFER" ? "Initiate Student Transfer" : "Record Withdrawal"}
        onClose={() => setSheetMode("NONE")}
      >
        <View style={{ gap: spacing.md }}>
          <SearchInput value={studentQuery} onChangeText={setStudentQuery} placeholder="Search student" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(studentsQ.data?.items ?? []).map((st) => (
              <FilterChip
                key={st.id}
                label={`${st.displayName ?? st.fullName ?? "Student"} (${st.admissionNumber ?? ""})`}
                selected={selectedStudentId === st.id}
                onPress={() => setSelectedStudentId(st.id)}
              />
            ))}
          </View>
          {sheetMode === "TRANSFER" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {branches.map((b) => (
                <FilterChip
                  key={b.id}
                  label={b.name}
                  selected={selectedBranchId === b.id}
                  onPress={() => setSelectedBranchId(b.id)}
                />
              ))}
            </View>
          ) : null}
          <TextInputField
            label="Effective Date (YYYY-MM-DD)"
            required
            value={effectiveDate}
            onChangeText={setEffectiveDate}
          />
          <TextInputField
            label="Reason"
            required
            value={reason}
            onChangeText={setReason}
            placeholder="Reason for transfer or withdrawal"
          />
          <AppButton label="Continue" onPress={() => setConfirmOpen(true)} />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={confirmOpen}
        title={sheetMode === "TRANSFER" ? "Confirm Transfer" : "Confirm Withdrawal"}
        message="This updates the student's active branch/enrollment audit ledger. Proceed?"
        destructive={sheetMode === "WITHDRAW"}
        busy={submitM.isPending}
        onConfirm={() => submitM.mutate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </PrincipalScreen>
  );
}
