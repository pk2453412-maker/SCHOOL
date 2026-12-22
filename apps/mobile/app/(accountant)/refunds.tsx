import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ConfirmationDialog,
  FilterChip,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  parseDecimalToMinorBigInt,
  useCreateFeeRefund,
  useReverseFeePayment,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";

const REASONS = [
  "EXCESS_PAYMENT",
  "DUPLICATE_PAYMENT",
  "CANCELLED_ADMISSION",
  "SECURITY_DEPOSIT_RETURN",
  "OTHER_AUTHORIZED",
] as const;

const METHODS = ["BANK_TRANSFER", "CASH", "UPI", "CHEQUE", "CARD", "OTHER"] as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function AccountantRefundsScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAccountantLocale();
  const refundM = useCreateFeeRefund();
  const reverseM = useReverseFeePayment();

  const params = useLocalSearchParams<{ paymentId?: string }>();
  const [mode, setMode] = useState<"REFUND" | "REVERSAL">("REFUND");
  const [paymentId, setPaymentId] = useState(params.paymentId ?? "");
  const [amountDecimal, setAmountDecimal] = useState("");
  const [reason, setReason] = useState<(typeof REASONS)[number]>("EXCESS_PAYMENT");
  const [method, setMethod] = useState<(typeof METHODS)[number]>("BANK_TRANSFER");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const validateAndOpen = () => {
    if (!UUID_RE.test(paymentId.trim())) {
      setNotice({ text: "Enter a valid Payment UUID from student ledger.", tone: "error" });
      return;
    }
    if (notes.trim().length < 5) {
      setNotice({ text: "Provide an audit reason of at least 5 characters.", tone: "error" });
      return;
    }
    if (mode === "REFUND") {
      const minor = parseDecimalToMinorBigInt(amountDecimal);
      if (minor === null || minor <= 0n) {
        setNotice({ text: "Enter a valid positive refund amount.", tone: "error" });
        return;
      }
    }
    setConfirmOpen(true);
  };

  const execute = () => {
    if (mode === "REFUND") {
      const minor = parseDecimalToMinorBigInt(amountDecimal);
      if (minor === null) return;
      refundM.mutate(
        {
          paymentId: paymentId.trim(),
          amountDecimal: `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`,
          refundReason: reason,
          reasonNotes: notes.trim(),
          method,
        },
        {
          onSuccess: () => {
            setConfirmOpen(false);
            setNotice({ text: "Refund request submitted cleanly.", tone: "success" });
            setAmountDecimal("");
            setNotes("");
          },
          onError: (err) => {
            setConfirmOpen(false);
            setNotice({ text: toConciseErrorMessage(err, "Refund failed."), tone: "error" });
          },
        },
      );
    } else {
      reverseM.mutate(
        { paymentId: paymentId.trim(), reason: notes.trim() },
        {
          onSuccess: () => {
            setConfirmOpen(false);
            setNotice({ text: "Payment reversal recorded with audit trail.", tone: "success" });
            setNotes("");
          },
          onError: (err) => {
            setConfirmOpen(false);
            setNotice({ text: toConciseErrorMessage(err, "Reversal failed."), tone: "error" });
          },
        },
      );
    }
  };

  return (
    <AppScreen header={<AppHeader title={t("Refunds & Reversals")} showBack />}>
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip
            label={t("Fee Refund")}
            selected={mode === "REFUND"}
            onPress={() => setMode("REFUND")}
          />
          <FilterChip
            label={t("Payment Reversal")}
            selected={mode === "REVERSAL"}
            onPress={() => setMode("REVERSAL")}
          />
        </View>

        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
          <AppText variant="micro" tone="secondary">
            Posted financial entries are never deleted. Refunds and reversals create audited counter-entries.
          </AppText>

          <TextInputField
            label={t("Original Payment ID (UUID)")}
            value={paymentId}
            onChangeText={setPaymentId}
            placeholder="Paste payment UUID from Student Ledger"
            autoCapitalize="none"
          />

          {mode === "REFUND" ? (
            <>
              <TextInputField
                label={t("Refund Amount")}
                keyboardType="decimal-pad"
                value={amountDecimal}
                onChangeText={setAmountDecimal}
                placeholder="0.00"
              />
              <View style={{ gap: spacing.xs }}>
                <AppText variant="micro" tone="secondary">
                  {t("Refund Reason")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {REASONS.map((r) => (
                    <FilterChip
                      key={r}
                      label={r.replace(/_/g, " ")}
                      selected={reason === r}
                      onPress={() => setReason(r)}
                    />
                  ))}
                </View>
              </View>
              <View style={{ gap: spacing.xs }}>
                <AppText variant="micro" tone="secondary">
                  {t("Refund Mode")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {METHODS.map((m) => (
                    <FilterChip
                      key={m}
                      label={m.replace(/_/g, " ")}
                      selected={method === m}
                      onPress={() => setMethod(m)}
                    />
                  ))}
                </View>
              </View>
            </>
          ) : null}

          <TextInputField
            label={t("Audit Reason / Notes")}
            value={notes}
            onChangeText={setNotes}
            placeholder="Detailed reason required for audit trail"
          />

          <AppButton
            label={mode === "REFUND" ? t("Review & Submit Refund") : t("Review & Reverse Payment")}
            onPress={validateAndOpen}
            loading={refundM.isPending || reverseM.isPending}
          />
        </SurfaceGroup>
      </View>

      <ConfirmationDialog
        visible={confirmOpen}
        title={mode === "REFUND" ? t("Confirm Refund Request") : t("Confirm Payment Reversal")}
        message={
          mode === "REFUND"
            ? `Submit refund of ${amountDecimal} against payment ${paymentId.slice(0, 8)}…?`
            : `Reverse posted payment ${paymentId.slice(0, 8)}…? This writes an audited reversal journal.`
        }
        confirmLabel={mode === "REFUND" ? t("Submit Refund") : t("Reverse Payment")}
        destructive={mode === "REVERSAL"}
        busy={refundM.isPending || reverseM.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={execute}
      />
    </AppScreen>
  );
}
