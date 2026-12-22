import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { CheckCircle2, ShieldCheck, UserCheck, AlertCircle } from "lucide-react-native";
import {
  AppButton,
  TextInputField,
  AppText,
  BottomSheet,
  FilterChip,
  MetricTile,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { reconcileFullTripPassengers } from "@arclivo/operations/transport";
import { useTransportLocale } from "./transport-locale";
import { TransportStatusBadge } from "./TransportStatusBadges";

export interface ReconciliationPassengerRow {
  studentId: string;
  studentName: string;
  admissionNumber?: string | null;
  classLabel?: string | null;
  stopId: string;
  stopName?: string | null;
  earlyDepartureReleased?: boolean;
  authorizedGuardians?: Array<{
    relationshipId: string;
    fullName: string;
    relation: string;
  }>;
  latestEventType: string | null;
}

export interface ReconciliationEventRecord {
  studentId: string;
  eventType: string;
  occurredAt: string;
  reason?: string | null;
}

export function TransportReconciliationSheet({
  visible,
  tripId,
  direction,
  tripLabel,
  checklistCleared,
  passengers,
  events,
  onClose,
  onRecordPassengerAction,
  onCloseTripReconciled,
}: {
  visible: boolean;
  tripId: string;
  direction: "PICKUP" | "DROP";
  tripLabel: string;
  checklistCleared: boolean;
  passengers: ReconciliationPassengerRow[];
  events: ReconciliationEventRecord[];
  onClose: () => void;
  onRecordPassengerAction: (input: {
    tripId: string;
    studentId: string;
    stopId: string;
    eventType: string;
    reason?: string | null;
    recipientName?: string | null;
    recipientRelation?: string | null;
    verificationMethod?: "GUARDIAN_ID" | "OTP" | "DOORSTEP_AUTH" | "SCHOOL_OFFICE" | null;
  }) => Promise<void>;
  onCloseTripReconciled: (tripId: string, remarks?: string) => Promise<void>;
}) {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const [finalChecked, setFinalChecked] = useState(false);
  const [closingRemarks, setClosingRemarks] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<ReconciliationPassengerRow | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [recipientRelation, setRecipientRelation] = useState("Parent / Authorized Guardian");
  const [verificationMethod, setVerificationMethod] = useState<
    "GUARDIAN_ID" | "OTP" | "DOORSTEP_AUTH" | "SCHOOL_OFFICE"
  >("GUARDIAN_ID");
  const [actionReason, setActionReason] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const summary = reconcileFullTripPassengers(
    direction,
    passengers.map((p) => ({ studentId: p.studentId, studentName: p.studentName })),
    events,
    checklistCleared,
  );

  const triggerEvent = async (
    row: ReconciliationPassengerRow,
    eventType: string,
    extra?: { recipientName?: string; recipientRelation?: string; verificationMethod?: "GUARDIAN_ID" | "OTP" | "DOORSTEP_AUTH" | "SCHOOL_OFFICE"; reason?: string },
  ) => {
    setBusyKey(`${row.studentId}:${eventType}`);
    setError(null);
    try {
      await onRecordPassengerAction({
        tripId,
        studentId: row.studentId,
        stopId: row.stopId,
        eventType,
        recipientName: extra?.recipientName ?? null,
        recipientRelation: extra?.recipientRelation ?? null,
        verificationMethod: extra?.verificationMethod ?? null,
        reason: extra?.reason ?? null,
      });
      setSelectedStudent(null);
      setActionReason("");
      setRecipientName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record passenger status");
    } finally {
      setBusyKey(null);
    }
  };

  const handleCloseTrip = async () => {
    if (!finalChecked) {
      setError("Confirm final empty-bus & student safety inspection before closing this trip.");
      return;
    }
    if (!summary.canCloseTrip) {
      setError("Every passenger exception and mandatory pre-trip clearance must be resolved individually first.");
      return;
    }
    setBusyKey("CLOSE_TRIP");
    setError(null);
    try {
      await onCloseTripReconciled(tripId, closingRemarks.trim() || undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trip closure rejected");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <BottomSheet visible={visible} title={`${t("Trip Reconciliation")} • ${tripLabel}`} onClose={onClose}>
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 96 }}>
            <MetricTile label="Expected" value={summary.totalExpected} tone="primary" />
          </View>
          <View style={{ flex: 1, minWidth: 96 }}>
            <MetricTile label="Reconciled" value={summary.reconciledCount} tone="success" />
          </View>
          <View style={{ flex: 1, minWidth: 96 }}>
            <MetricTile
              label="Unresolved"
              value={summary.unresolvedCount}
              tone={summary.unresolvedCount > 0 ? "error" : "success"}
            />
          </View>
        </View>

        <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.warningText, backgroundColor: colors.warningSoft, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <ShieldCheck size={16} color={colors.warningText} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>
              Individual Student Verification Required
            </AppText>
          </View>
          <AppText variant="micro" tone="secondary">
            Headcount matching is never accepted as closure proof. Confirm each student and authorized guardian handover individually.
          </AppText>
        </SurfaceGroup>

        {!checklistCleared ? (
          <AppText variant="micro" color={colors.error}>
            Pre-trip checklist clearance is missing — complete and clear inspection before finalizing.
          </AppText>
        ) : null}

        {passengers.map((p) => {
          const item = summary.items.find((it) => it.studentId === p.studentId);
          return (
            <SurfaceGroup key={p.studentId} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {p.studentName}
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {[p.admissionNumber, p.classLabel, p.stopName].filter(Boolean).join(" • ")}
                  </AppText>
                </View>
                <TransportStatusBadge
                  label={item?.latestEventType ? t(item.latestEventType) : "PENDING"}
                  status={item?.status === "RECONCILED" ? "COMPLETED" : item?.status === "MISSING_ATTENDANCE" ? "PENDING" : "CRITICAL"}
                  isDark={isDark}
                />
              </View>

              {p.earlyDepartureReleased ? (
                <TransportStatusBadge label={t("Early Departure Released")} tone="orange" isDark={isDark} />
              ) : null}

              {item?.blockingReason ? (
                <AppText variant="micro" color={colors.error}>
                  {item.blockingReason}
                </AppText>
              ) : null}

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {direction === "PICKUP" ? (
                  <>
                    <AppButton
                      compact
                      variant="outline"
                      loading={busyKey === `${p.studentId}:BOARDED`}
                      label={t("Boarded")}
                      onPress={() => void triggerEvent(p, "BOARDED")}
                    />
                    <AppButton
                      compact
                      variant="primary"
                      loading={busyKey === `${p.studentId}:ARRIVED_AT_SCHOOL`}
                      label={t("Arrived at School")}
                      onPress={() => void triggerEvent(p, "ARRIVED_AT_SCHOOL")}
                    />
                    <AppButton
                      compact
                      variant="secondary"
                      loading={busyKey === `${p.studentId}:PICKUP_ABSENT`}
                      label={t("Pickup Absent")}
                      onPress={() => void triggerEvent(p, "PICKUP_ABSENT")}
                    />
                  </>
                ) : (
                  <>
                    {!p.earlyDepartureReleased ? (
                      <AppButton
                        compact
                        variant="outline"
                        loading={busyKey === `${p.studentId}:SCHOOL_BOARDED`}
                        label={t("School Boarded")}
                        onPress={() => void triggerEvent(p, "SCHOOL_BOARDED")}
                      />
                    ) : null}
                    <AppButton
                      compact
                      variant="primary"
                      label={t("Guardian Verification")}
                      icon={<UserCheck size={14} color="#FFFFFF" />}
                      onPress={() => {
                        const firstG = p.authorizedGuardians?.[0];
                        setRecipientName(firstG?.fullName ?? "");
                        setRecipientRelation(firstG?.relation ?? "Parent / Authorized Guardian");
                        setSelectedStudent(p);
                      }}
                    />
                    <AppButton
                      compact
                      variant="danger"
                      loading={busyKey === `${p.studentId}:GUARDIAN_UNAVAILABLE`}
                      label={t("Guardian Unavailable")}
                      onPress={() =>
                        void triggerEvent(p, "GUARDIAN_UNAVAILABLE", {
                          reason: "No authorized recipient at stop — escalation active",
                        })
                      }
                    />
                    <AppButton
                      compact
                      variant="secondary"
                      loading={busyKey === `${p.studentId}:RETURNED_TO_SCHOOL`}
                      label={t("Returned to School")}
                      onPress={() =>
                        void triggerEvent(p, "RETURNED_TO_SCHOOL", {
                          reason: "Returned safely to school custody following guardian unavailability",
                        })
                      }
                    />
                  </>
                )}
                <AppButton
                  compact
                  variant="ghost"
                  loading={busyKey === `${p.studentId}:NOT_TRAVELLING`}
                  label={t("Not Travelling")}
                  onPress={() => void triggerEvent(p, "NOT_TRAVELLING", { reason: "Approved non-travelling status" })}
                />
              </View>
            </SurfaceGroup>
          );
        })}

        {/* Guardian Verification Drawer */}
        {selectedStudent ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.accent, gap: 10 }}>
            <AppText variant="bodyMedium" color={colors.accent}>
              Authorized Handover Verification • {selectedStudent.studentName}
            </AppText>
            {selectedStudent.authorizedGuardians && selectedStudent.authorizedGuardians.length > 0 ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {selectedStudent.authorizedGuardians.map((g) => (
                  <FilterChip
                    key={g.relationshipId}
                    label={`${g.fullName} (${g.relation})`}
                    selected={recipientName === g.fullName}
                    onPress={() => {
                      setRecipientName(g.fullName);
                      setRecipientRelation(g.relation);
                    }}
                  />
                ))}
              </View>
            ) : null}
            <TextInputField
              label="Verified Recipient Name"
              value={recipientName}
              onChangeText={setRecipientName}
              placeholder="Guardian name receiving student"
            />
            <TextInputField
              label="Relation"
              value={recipientRelation}
              onChangeText={setRecipientRelation}
              placeholder="Father / Mother / Verified Guardian"
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {(["GUARDIAN_ID", "OTP", "DOORSTEP_AUTH", "SCHOOL_OFFICE"] as const).map((m) => (
                <FilterChip
                  key={m}
                  label={m}
                  selected={verificationMethod === m}
                  onPress={() => setVerificationMethod(m)}
                />
              ))}
            </View>
            <TextInputField
              label="Handover Remarks (Optional)"
              value={actionReason}
              onChangeText={setActionReason}
              placeholder="Handover verification confirmation note"
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <AppButton
                compact
                variant="primary"
                disabled={!recipientName.trim()}
                loading={busyKey === `${selectedStudent.studentId}:HANDED_OVER`}
                label={t("Handed Over")}
                onPress={() =>
                  void triggerEvent(selectedStudent, "HANDED_OVER", {
                    recipientName: recipientName.trim(),
                    recipientRelation: recipientRelation.trim(),
                    verificationMethod,
                    reason: actionReason.trim() || "Verified authorized guardian handover",
                  })
                }
              />
              <AppButton compact variant="ghost" label={t("Cancel")} onPress={() => setSelectedStudent(null)} />
            </View>
          </SurfaceGroup>
        ) : null}

        {/* Final Vehicle Clearance & Trip Closure */}
        <SurfaceGroup style={{ padding: spacing.md, gap: 10 }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: finalChecked }}
            onPress={() => setFinalChecked((prev) => !prev)}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}
          >
            {finalChecked ? (
              <CheckCircle2 size={20} color={colors.success} />
            ) : (
              <AlertCircle size={20} color={colors.textSecondary} />
            )}
            <AppText variant="bodyMedium" color={colors.textPrimary} style={{ flex: 1 }}>
              {t("Final Vehicle Clearance")}: Vehicle swept, zero students left onboard
            </AppText>
          </Pressable>
          <TextInputField
            label="Final Reconciliation Remarks"
            value={closingRemarks}
            onChangeText={setClosingRemarks}
            placeholder="All students accounted for at completion"
          />
          {error ? (
            <AppText variant="micro" color={colors.error}>
              {error}
            </AppText>
          ) : null}
          <AppButton
            variant="primary"
            disabled={!summary.canCloseTrip || !finalChecked}
            loading={busyKey === "CLOSE_TRIP"}
            label={t("Close Trip")}
            onPress={() => void handleCloseTrip()}
          />
        </SurfaceGroup>
      </View>
    </BottomSheet>
  );
}
