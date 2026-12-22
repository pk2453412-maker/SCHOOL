import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath, createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  computeSingleInvoiceAllocationMinor,
  formatMinorMoney,
  invalidateAccountant,
  minorToDecimalString,
  parseDecimalToMinorBigInt,
} from "@/features/accountant/accountant-api";
import {
  AppButton,
  AppHeader,
  TextInputField,
  AppScreen,
  ConfirmationDialog,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  PermissionDeniedState,
  SearchInput,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface StudentOption {
  id: string;
  admissionNumber?: string;
  displayName?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  currentBranchId?: string | null;
}

interface PaymentResult {
  payment: { id: string; status: string; amountMinor: string };
  receipt?: { id: string; receiptNumber: string } | null;
}

export default function CollectFeeScreen() {
  const params = useLocalSearchParams<{ studentId?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t, formatCurrency, language } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const defaultBranchId =
    bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches[0]?.id ?? "";
  const caps = useMobileCapabilities();

  const [search, setSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(params.studentId ?? null);
  const [amountDecimal, setAmountDecimal] = useState("");
  const [method, setMethod] = useState<"CASH" | "UPI" | "BANK_TRANSFER" | "CARD">("CASH");
  const [reference, setReference] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [receiptInfo, setReceiptInfo] = useState<PaymentResult | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const idempotencyKeyRef = useRef<string>(createIdempotencyKey("fee"));

  useEffect(() => {
    idempotencyKeyRef.current = createIdempotencyKey("fee");
  }, [selectedStudentId, amountDecimal, method]);

  const studentsQ = useQuery({
    queryKey: ["collect-fee-students", schoolId, search.trim()],
    queryFn: () =>
      mobileApi.get<{ items?: StudentOption[]; students?: StudentOption[] }>(
        buildQueryPath("/api/v1/school/students", {
          search: search.trim() || undefined,
          page: 1,
          pageSize: 15,
        }),
      ),
    enabled: caps.canCollectFees && !selectedStudentId,
  });

  const ledgerQ = useQuery({
    queryKey: ["collect-fee-ledger", schoolId, selectedStudentId],
    queryFn: () =>
      mobileApi.get<{
        currency: string;
        student: { id: string; name: string; admissionNumber: string };
        totals: { totalOutstandingMinor: string };
        invoices: Array<{ id: string; invoiceNumber: string; outstandingMinor: string; derivedStatus: string }>;
      }>(`/api/v1/school/fees/students/${selectedStudentId}/ledger`),
    enabled: caps.canCollectFees && Boolean(selectedStudentId),
  });

  const collectM = useMutation({
    mutationFn: () => {
      const amountMinor = parseDecimalToMinorBigInt(amountDecimal);
      if (amountMinor === null || amountMinor <= 0n) {
        throw new Error("Enter a valid positive payment amount.");
      }
      const exactDecimal = minorToDecimalString(amountMinor);
      const pendingInvoice = ledgerQ.data?.invoices.find((i) => {
        try {
          return BigInt(i.outstandingMinor || "0") > 0n;
        } catch {
          return false;
        }
      });
      const pendingOutMinor = pendingInvoice ? BigInt(pendingInvoice.outstandingMinor || "0") : 0n;
      const allocMinor = pendingInvoice
        ? computeSingleInvoiceAllocationMinor(amountMinor, pendingOutMinor)
        : 0n;
      return mobileApi.post<PaymentResult>("/api/v1/school/fees/payments", {
        studentId: selectedStudentId,
        branchId: defaultBranchId,
        amountDecimal: exactDecimal,
        method,
        externalReference: reference.trim() || undefined,
        idempotencyKey: idempotencyKeyRef.current,
        verifyImmediately: method === "CASH",
        ...(pendingInvoice && allocMinor > 0n
          ? {
              allocations: [
                {
                  invoiceId: pendingInvoice.id,
                  amountDecimal: minorToDecimalString(allocMinor),
                },
              ],
            }
          : {}),
      });
    },
    onSuccess: (res) => {
      setConfirmOpen(false);
      setReceiptInfo(res);
      setNotice({
        text: res.receipt?.receiptNumber
          ? `Payment verified. Receipt ${res.receipt.receiptNumber} generated.`
          : "Payment recorded cleanly.",
        tone: "success",
      });
      idempotencyKeyRef.current = createIdempotencyKey("fee");
      void queryClient.invalidateQueries({ queryKey: ["collect-fee-ledger"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      invalidateAccountant(queryClient);
    },
    onError: (err) => {
      setConfirmOpen(false);
      setNotice({ text: t(toConciseErrorMessage(err, "Payment could not be recorded.")), tone: "error" });
    },
  });

  if (!caps.canCollectFees) {
    return (
      <AppScreen header={<AppHeader title={t("Fee Collection")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const studentRows = studentsQ.data?.items ?? studentsQ.data?.students ?? [];
  const ledger = ledgerQ.data;
  const currency = ledger?.currency ?? "INR";

  return (
    <AppScreen header={<AppHeader title={t("Fee Collection")} showBack />}>
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {!selectedStudentId ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Select Student" />
          <SearchInput value={search} onChangeText={setSearch} placeholder="Search name or admission #" />
          {studentsQ.isLoading ? (
            <DirectorySkeleton rows={5} />
          ) : studentRows.length === 0 ? (
            <EmptyState title={t("No students found.")} />
          ) : (
            <SurfaceGroup>
              {studentRows.map((s, idx, arr) => {
                const name = s.displayName ?? s.fullName ?? ([s.firstName, s.lastName].filter(Boolean).join(" ") || "Student");
                return (
                  <ListRow
                    key={s.id}
                    title={name}
                    subtitle={s.admissionNumber}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => setSelectedStudentId(s.id)}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <SurfaceGroup>
            <ListRow
              title={ledger?.student.name ?? "Loading student..."}
              subtitle={
                ledger
                  ? `${ledger.student.admissionNumber} • Due: ${
                      formatMinorMoney(ledger.totals.totalOutstandingMinor, currency, language) ||
                      formatCurrency(0, currency)
                    }`
                  : undefined
              }
              trailing={
                <AppButton
                  label={t("Change")}
                  variant="ghost"
                  compact
                  onPress={() => {
                    setSelectedStudentId(null);
                    setReceiptInfo(null);
                  }}
                />
              }
              showDivider={false}
            />
          </SurfaceGroup>

          <TextInputField
            label="Amount *"
            value={amountDecimal}
            onChangeText={setAmountDecimal}
            placeholder="1500.00"
            keyboardType="decimal-pad"
          />

          <SectionHeader title="Payment Mode" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(["CASH", "UPI", "BANK_TRANSFER", "CARD"] as const).map((m) => (
              <FilterChip key={m} label={m.replace("_", " ")} selected={method === m} onPress={() => setMethod(m)} />
            ))}
          </View>

          <TextInputField
            label="Reference / Transaction Note"
            value={reference}
            onChangeText={setReference}
            placeholder="Optional UPI ref / counter receipt note"
          />

          <AppButton
            label="Review & Record Payment"
            disabled={!amountDecimal.trim() || collectM.isPending || !defaultBranchId}
            onPress={() => setConfirmOpen(true)}
          />

          {receiptInfo ? (
            <SurfaceGroup>
              <ListRow
                title={receiptInfo.receipt ? `Receipt #${receiptInfo.receipt.receiptNumber}` : "Payment Recorded"}
                subtitle={`Status: ${receiptInfo.payment.status}`}
                showChevron
                showDivider={false}
                onPress={() =>
                  router.push({ pathname: "/(leadership)/finance/ledger/[studentId]", params: { studentId: selectedStudentId } } as never)
                }
              />
            </SurfaceGroup>
          ) : null}
        </View>
      )}

      <ConfirmationDialog
        visible={confirmOpen}
        title="Confirm Fee Collection"
        message={`Record ${amountDecimal || "0"} (${method.replace("_", " ")}) for ${ledger?.student.name ?? "student"}?`}
        confirmLabel="Confirm Payment"
        cancelLabel={t("Cancel")}
        busy={collectM.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (!collectM.isPending) collectM.mutate();
        }}
      />
    </AppScreen>
  );
}
