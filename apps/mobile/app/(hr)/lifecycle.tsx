import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  FilterChip,
  SegmentedControl,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  getIsoCalendarDateInTimeZone,
  useHrMetadata,
  useInitiateEmployeeSeparation,
  useTransferEmployee,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { useAuthStore } from "@/stores/auth.store";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TRANSFER_KINDS = ["DEPARTMENT_TRANSFER", "PROMOTION", "BRANCH_TRANSFER"] as const;
const SEP_TYPES = ["RESIGNATION", "RETIREMENT", "CONTRACT_ENDED", "OTHER"] as const;

export default function HrLifecycleScreen() {
  const params = useLocalSearchParams<{ employeeId?: string }>();
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const metaQ = useHrMetadata(true);
  const transferM = useTransferEmployee();
  const separationM = useInitiateEmployeeSeparation();

  const timezone = bootstrap?.school.timezone;
  const authorizedBranches = bootstrap?.branch.authorizedBranches ?? [];
  const todayIso = getIsoCalendarDateInTimeZone(new Date(), timezone);
  const [mode, setMode] = useState<"TRANSFER" | "SEPARATION">("TRANSFER");
  const [employeeId, setEmployeeId] = useState(params.employeeId ?? "");
  const [actionKind, setActionKind] = useState<(typeof TRANSFER_KINDS)[number]>("DEPARTMENT_TRANSFER");
  const [toBranchId, setToBranchId] = useState("");
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [toDesignationId, setToDesignationId] = useState("");
  const [sepType, setSepType] = useState<(typeof SEP_TYPES)[number]>("RESIGNATION");
  const [effectiveDate, setEffectiveDate] = useState(todayIso);
  const [lastWorkingDate, setLastWorkingDate] = useState(todayIso);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const departments = metaQ.data?.departments ?? [];
  const designations = metaQ.data?.designations ?? [];

  const submit = () => {
    if (!UUID_RE.test(employeeId.trim())) {
      setNotice({ text: "Enter a valid Employee UUID.", tone: "error" });
      return;
    }
    if (reason.trim().length < 5) {
      setNotice({ text: "Provide an audit reason of at least 5 characters.", tone: "error" });
      return;
    }
    if (mode === "TRANSFER") {
      if (actionKind === "BRANCH_TRANSFER" && !toBranchId) {
        setNotice({ text: "Select a target branch.", tone: "error" });
        return;
      }
      transferM.mutate(
        {
          employeeId: employeeId.trim(),
          actionKind,
          toBranchId: actionKind === "BRANCH_TRANSFER" ? toBranchId : null,
          toDepartmentId: toDepartmentId || null,
          toDesignationId: toDesignationId || null,
          effectiveDate: effectiveDate.trim(),
          reason: reason.trim(),
        },
        {
          onSuccess: () => {
            setNotice({ text: "Transfer / promotion recorded.", tone: "success" });
            setTimeout(() => router.back(), 450);
          },
          onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
        },
      );
    } else {
      separationM.mutate(
        {
          employeeId: employeeId.trim(),
          separationType: sepType,
          noticeDate: effectiveDate.trim(),
          lastWorkingDate: lastWorkingDate.trim(),
          reason: reason.trim(),
        },
        {
          onSuccess: () => {
            setNotice({ text: "Separation checklist initiated (account not immediately revoked).", tone: "success" });
            setTimeout(() => router.back(), 450);
          },
          onError: (err) => setNotice({ text: toConciseErrorMessage(err), tone: "error" }),
        },
      );
    }
  };

  return (
    <AppScreen header={<AppHeader title={t("Transfer & Separation")} showBack />}>
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          options={[
            { value: "TRANSFER", label: "Transfer / Promotion" },
            { value: "SEPARATION", label: "Separation" },
          ]}
          value={mode}
          onChange={(v) => setMode(v as "TRANSFER" | "SEPARATION")}
        />

        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
          <TextInputField
            label="Employee ID (UUID)"
            value={employeeId}
            onChangeText={setEmployeeId}
            autoCapitalize="none"
            placeholder="Paste UUID or open from Staff Profile"
          />

          {mode === "TRANSFER" ? (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {TRANSFER_KINDS.map((k) => (
                  <FilterChip
                    key={k}
                    label={k.replace(/_/g, " ")}
                    selected={actionKind === k}
                    onPress={() => {
                      setActionKind(k);
                      setNotice(null);
                    }}
                  />
                ))}
              </View>

              {actionKind === "BRANCH_TRANSFER" ? (
                <View style={{ gap: spacing.xs }}>
                  <AppText variant="micro" tone="secondary">
                    {t("Target Branch")}
                  </AppText>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    {authorizedBranches.map((branch) => (
                      <FilterChip
                        key={branch.id}
                        label={branch.name}
                        selected={toBranchId === branch.id}
                        onPress={() => setToBranchId(branch.id)}
                      />
                    ))}
                  </View>
                  {authorizedBranches.length === 0 ? (
                    <AppText variant="micro" tone="secondary">
                      No authorized target branches are available.
                    </AppText>
                  ) : null}
                </View>
              ) : null}

              {departments.length > 0 ? (
                <View style={{ gap: spacing.xs }}>
                  <AppText variant="micro" tone="secondary">
                    {t("Department")}
                  </AppText>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    {departments.slice(0, 8).map((d) => (
                      <FilterChip
                        key={d.id}
                        label={d.name}
                        selected={toDepartmentId === d.id}
                        onPress={() => setToDepartmentId(d.id)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}

              {designations.length > 0 ? (
                <View style={{ gap: spacing.xs }}>
                  <AppText variant="micro" tone="secondary">
                    {t("Designation")}
                  </AppText>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    {designations.slice(0, 8).map((g) => (
                      <FilterChip
                        key={g.id}
                        label={g.name}
                        selected={toDesignationId === g.id}
                        onPress={() => setToDesignationId(g.id)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}

              <TextInputField
                label={t("Effective Date (YYYY-MM-DD)")}
                value={effectiveDate}
                onChangeText={setEffectiveDate}
              />
            </>
          ) : (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {SEP_TYPES.map((s) => (
                  <FilterChip
                    key={s}
                    label={s.replace(/_/g, " ")}
                    selected={sepType === s}
                    onPress={() => setSepType(s)}
                  />
                ))}
              </View>
              <TextInputField
                label="Notice Date (YYYY-MM-DD)"
                value={effectiveDate}
                onChangeText={setEffectiveDate}
              />
              <TextInputField
                label="Last Working Date (YYYY-MM-DD)"
                value={lastWorkingDate}
                onChangeText={setLastWorkingDate}
              />
              <AppText variant="micro" tone="secondary">
                Historical attendance, leave, payslip, and employment records are always preserved. Immediate access revocation stays off on mobile for safety.
              </AppText>
            </>
          )}

          <TextInputField
            label={t("Audit Reason")}
            value={reason}
            onChangeText={setReason}
            placeholder="Detailed HR reason for audit history"
          />

          <AppButton
            label={mode === "TRANSFER" ? t("Submit Transfer") : t("Initiate Separation")}
            loading={transferM.isPending || separationM.isPending}
            onPress={submit}
          />
        </SurfaceGroup>
      </View>
    </AppScreen>
  );
}
