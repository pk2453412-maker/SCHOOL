import React, { useEffect, useState } from "react";
import { View } from "react-native";
import NetInfo, { useNetInfo } from "@react-native-community/netinfo";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  ConfirmationDialog,
  ListRow,
  SectionHeader,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import {
  clearDriverReportDraft,
  readDriverReportDraft,
  saveDriverReportDraft,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { isDriverTripLocationActive } from "./driver-location-state";

type Command = { kind: string; [key: string]: string | number | boolean };
type OperationRecord = {
  id: string;
  recordKey: string;
  kind: string;
  recordedAt: string;
  payload: {
    vehicleId?: string;
    reason?: string;
    odometer?: number;
    litres?: number;
    amountMinor?: number;
    vehicle?: string;
    documents?: string;
    equipment?: string;
    fuel?: string;
    note?: string;
  };
};
type Progress = {
  departureCleared: boolean;
  records: OperationRecord[];
  manifest: { stopIds: string[] } | null;
  passengers: { id: string; preferredDisplayName: string; admissionNumber: string }[];
  guardians: { id: string; studentId: string; guardian: { fullName: string } }[];
  verifiedRecipients: { studentId: string; name: string }[];
  reconciled: {
    reconciled: boolean;
    stopsPending: string[];
    passengers: {
      studentId: string;
      stopId: string;
      boarded: boolean;
      absent: boolean;
      onboard: boolean;
      received: boolean;
      resolved: boolean;
    }[];
  } | null;
};

const inspectionItems = [
  { key: "vehicle", en: "Assigned vehicle checked", hi: "निर्धारित वाहन की जाँच" },
  { key: "documents", en: "Required documents checked", hi: "आवश्यक दस्तावेज़ों की जाँच" },
  { key: "equipment", en: "Onboard equipment checked", hi: "वाहन उपकरणों की जाँच" },
  { key: "fuel", en: "Fuel checked", hi: "ईंधन की जाँच" },
] as const;

export function useDriverOperations(tripId?: string, manager = false) {
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const path = "/api/v1/school/transport/driver/trips/" + tripId + "/operations";
  return useQuery({
    queryKey: ["driver-operations", epoch, tripId, manager],
    enabled: Boolean(tripId),
    queryFn: ({ signal }) =>
      mobileApi.get<Progress>(path + (manager ? "?view=manager" : ""), { signal }),
    refetchInterval: 20_000,
  });
}

export function DriverTripOperations({
  tripId,
  direction,
  status,
  actualDepartAt,
  vehicleId,
  stops,
  manager = false,
  section,
}: {
  tripId: string;
  direction: "PICKUP" | "DROP";
  status: string;
  actualDepartAt?: string | null;
  vehicleId: string;
  stops: { id: string; name: string }[];
  manager?: boolean;
  section?: "trip" | "route" | "students" | "more";
}) {
  const dataQ = useDriverOperations(tripId, manager);
  const { language } = useAppLocale();
  const { spacing } = useAppTheme();
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  const [pending, setPending] = useState<{ label: string; command: Command } | null>(null);
  const [retry, setRetry] = useState<Command | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [checks, setChecks] = useState<Record<string, string>>({});
  const [report, setReport] = useState<"ISSUE" | "BREAKDOWN" | "EXPENSE" | "FUEL" | null>(null);
  const [odometer, setOdometer] = useState("");
  const [amount, setAmount] = useState("");
  const [vendor, setVendor] = useState("");
  const [fullTank, setFullTank] = useState(false);
  const [litres, setLitres] = useState("");
  const [notes, setNotes] = useState("");
  const [handoverNotes, setHandoverNotes] = useState<Record<string, string>>({});

  const [draft, setDraft] = useState<Command | null>(null);
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const offlineAllowed =
    !manager && section === "more" && bootstrap?.capabilities.mobilePolicy.offlineDraftsEnabled;
  const userId = bootstrap?.user.id;
  const schoolId = bootstrap?.school.id;
  const offline = useNetInfo().isConnected === false;
  useEffect(() => {
    if (!offlineAllowed || !userId || !schoolId) return;
    let current = true;
    void readDriverReportDraft().then((value) => {
      if (
        current &&
        value?.userId === userId &&
        value.schoolId === schoolId &&
        value.tripId === tripId
      )
        setDraft(value.operation);
    });
    return () => {
      current = false;
    };
  }, [offlineAllowed, userId, schoolId, tripId]);

  async function sendOrDraft(command: Command) {
    if (
      offline &&
      offlineAllowed &&
      userId &&
      schoolId &&
      ["FUEL", "ISSUE", "EXPENSE"].includes(command.kind)
    ) {
      try {
        const previous = await readDriverReportDraft();
        if (
          previous?.operation.operationId &&
          previous.operation.operationId !== command.operationId &&
          previous.userId === userId &&
          previous.schoolId === schoolId
        ) {
          throw new Error(
            tr("Sync or discard the existing draft first.", "पहले मौजूदा ड्राफ्ट भेजें या हटाएँ।"),
          );
        }
        await saveDriverReportDraft({
          userId,
          schoolId,
          tripId,
          savedAt: Date.now(),
          operation: command,
        });
        setDraft(command);
        setSuccess(tr("Saved locally. Waiting for sync.", "स्थानीय रूप से सहेजा। सिंक बाकी।"));
      } catch (cause) {
        setError(toConciseErrorMessage(cause));
      }
      return;
    }
    mutation.mutate(command);
  }

  const mutation = useMutation({
    // An offline report must never be queued or reported as accepted by this mutation.
    networkMode: "always",
    mutationFn: async (command: Command) => {
      const network = await NetInfo.fetch();
      if (network.isConnected === false || network.isInternetReachable === false) {
        throw new Error(tr("Offline. This action was not sent.", "ऑफ़लाइन। यह कार्रवाई भेजी नहीं गई।"));
      }
      return mobileApi.post(
        "/api/v1/school/transport/driver/trips/" + tripId + "/operations",
        command,
      );
    },
    onSuccess: (_result, command) => {
      if (draft?.operationId === command.operationId && draft) {
        setDraft(null);
        void clearDriverReportDraft();
      }
      setRetry(null);
      setError("");
      setSuccess(
        command.kind === "SOS"
          ? tr(
              "Recorded for dispatch. Call for immediate help.",
              "डिस्पैच के लिए दर्ज हुआ। तत्काल मदद के लिए फ़ोन करें।",
            )
          : tr("Saved to the trip record.", "यात्रा रिकॉर्ड में सहेजा गया।"),
      );
      setNotes("");
      setReport(null);
      void dataQ.refetch();
    },
    onError: (cause, command) => {
      setError(toConciseErrorMessage(cause));
      setRetry(command);
    },
  });

  const ask = (label: string, command: Command) => {
    setError("");
    setSuccess("");
    setPending({
      label,
      command: {
        ...command,
        ...([
          "PRECHECK",
          "HANDOVER_APPROVED",
          "HANDOVER_HOLD",
          "ISSUE",
          "BREAKDOWN",
          "SOS",
          "FUEL",
          "EXPENSE",
        ].includes(command.kind)
          ? { operationId: createIdempotencyKey("driver") }
          : {}),
      },
    });
  };
  const action = (label: string, command: Command, disabled = false) => (
    <AppButton
      label={label}
      disabled={disabled}
      loading={mutation.isPending}
      onPress={() => ask(label, command)}
    />
  );

  const data = dataQ.data;
  if (dataQ.isError)
    return <ApiQueryErrorState error={dataQ.error} onRetry={() => void dataQ.refetch()} />;
  if (!data)
    return <AppText>{tr("Loading trip operations…", "यात्रा की जानकारी लोड हो रही है…")}</AppText>;
  const operations = data.records;
  const has = (key: string) => operations.some((record) => record.recordKey === key);
  const precheck = [...operations].reverse().find((record) => record.kind === "PRECHECK");
  const approval = data.departureCleared;
  const precheckReady = inspectionItems.every(
    ({ key }) => precheck?.payload[key] === "PASS" && precheck.payload.vehicleId === vehicleId,
  );
  const active = isDriverTripLocationActive(status, actualDepartAt) && Boolean(data.manifest);
  const preDeparture = !data.manifest && ["SCHEDULED", "READY", "DELAYED"].includes(status);
  const nextStopId = data.reconciled?.stopsPending[0];
  const numericOdometer = /^\d{1,8}$/.test(odometer) ? Number(odometer) : null;
  const rupeesInPaise = /^\d{1,5}(\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : 0;
  const passengers = data.reconciled?.passengers ?? [];
  const stopName = (id?: string) => stops.find((stop) => stop.id === id)?.name ?? "—";
  const name = (id: string) =>
    data.passengers.find((student) => student.id === id)?.preferredDisplayName ??
    tr("Student", "विद्यार्थी");

  return (
    <View style={{ gap: spacing.sm }}>
      <ConfirmationDialog
        visible={!!pending}
        title={pending?.label ?? ""}
        message={
          pending?.command.kind === "SOS"
            ? tr("Record an urgent incident for dispatch?", "डिस्पैच के लिए आपात सूचना दर्ज करें?")
            : manager
              ? tr(
                  "Confirm this action with your staff authorization.",
                  "अपनी कर्मचारी अनुमति से इस कार्रवाई की पुष्टि करें।",
                )
              : tr(
                  "Confirm this action while safely stopped.",
                  "वाहन सुरक्षित रूप से रोककर कार्रवाई की पुष्टि करें।",
                )
        }
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) void sendOrDraft(pending.command);
          setPending(null);
        }}
      />
      {error ? (
        <AppText accessibilityRole="alert" tone="secondary">
          {error}
        </AppText>
      ) : null}
      {success ? <AppText accessibilityLiveRegion="polite">{success}</AppText> : null}
      {offline ? <AppText accessibilityRole="alert">{tr("Offline", "ऑफ़लाइन")}</AppText> : null}
      {draft ? (
        <>
          <AppText>
            {tr(
              "One report saved locally and awaiting sync.",
              "एक रिपोर्ट स्थानीय रूप से सहेजी गई है। सिंक बाकी।",
            )}
          </AppText>
          <AppButton
            label={tr("Sync saved report", "सहेजी रिपोर्ट सिंक करें")}
            loading={mutation.isPending}
            disabled={offline}
            onPress={() => mutation.mutate(draft)}
          />
          <AppButton
            label={tr("Discard saved report", "सहेजी रिपोर्ट हटाएँ")}
            variant="secondary"
            onPress={() => {
              setDraft(null);
              setRetry(null);
              void clearDriverReportDraft();
            }}
          />
        </>
      ) : null}
      {retry ? (
        <AppButton
          label={tr("Retry submission", "फिर से भेजें")}
          loading={mutation.isPending}
          onPress={() => mutation.mutate(retry)}
        />
      ) : null}

      {manager || section === "trip" ? (
        <>
          {preDeparture ? (
            <>
              <SectionHeader title={tr("Vehicle inspection", "वाहन की जाँच")} />
              {precheck ? (
                <AppText>
                  {approval
                    ? tr("Cleared by dispatch", "डिस्पैच की मंज़ूरी मिली")
                    : precheckReady
                      ? tr("Awaiting dispatch clearance", "डिस्पैच की मंज़ूरी बाकी")
                      : tr("Inspection has pending items or issues", "जाँच में अधूरे बिंदु या समस्याएँ हैं")}
                </AppText>
              ) : null}
              {precheck?.payload.note ? <AppText>{precheck.payload.note}</AppText> : null}
              {manager ? (
                precheckReady && !approval ? (
                  action(tr("Approve inspected vehicle", "जाँचे गए वाहन को मंज़ूरी दें"), {
                    kind: "PRECHECK_APPROVED",
                    inspected: true,
                  })
                ) : null
              ) : (
                <>
                  {has("DUTY_ACK")
                    ? null
                    : action(tr("Acknowledge assigned duty", "निर्धारित ड्यूटी स्वीकार करें"), {
                        kind: "DUTY_ACK",
                      })}
                  {inspectionItems.map(({ key, en, hi }) => (
                    <SurfaceGroup key={key}>
                      <ListRow title={tr(en, hi)} subtitle={checks[key] ?? tr("Pending", "लंबित")} />
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                        {(
                          [
                            ["PASS", tr("Pass", "ठीक")],
                            ["ISSUE", tr("Issue", "समस्या")],
                            ["PENDING", tr("Pending", "लंबित")],
                          ] as const
                        ).map(([id, label]) => (
                          <AppButton
                            key={id}
                            label={label}
                            compact
                            variant={checks[key] === id ? "primary" : "outline"}
                            onPress={() => setChecks({ ...checks, [key]: id })}
                          />
                        ))}
                      </View>
                    </SurfaceGroup>
                  ))}
                  <TextInputField
                    label={tr("Starting odometer (km)", "प्रारंभिक ओडोमीटर (किमी)")}
                    value={odometer}
                    onChangeText={setOdometer}
                    keyboardType="number-pad"
                  />
                  <TextInputField
                    label={tr("Inspection remarks", "जाँच टिप्पणी")}
                    value={notes}
                    onChangeText={setNotes}
                    maxLength={300}
                  />
                  {action(
                    tr("Submit inspection", "जाँच जमा करें"),
                    {
                      kind: "PRECHECK",
                      stopped: true,
                      odometer: numericOdometer ?? 0,
                      vehicleId,
                      vehicle: checks.vehicle ?? "PENDING",
                      documents: checks.documents ?? "PENDING",
                      equipment: checks.equipment ?? "PENDING",
                      fuel: checks.fuel ?? "PENDING",
                      ...(notes.trim().length >= 3 ? { note: notes.trim() } : {}),
                    },
                    numericOdometer === null || Object.keys(checks).length < inspectionItems.length,
                  )}
                </>
              )}
            </>
          ) : null}
          {data.reconciled ? (
            <>
              <SectionHeader title={tr("Passenger reconciliation", "यात्री मिलान")} />
              <SurfaceGroup>
                <ListRow
                  title={tr("Onboard", "सवार")}
                  subtitle={String(passengers.filter((row) => row.onboard).length)}
                />
                <ListRow
                  title={tr("Absent", "अनुपस्थित")}
                  subtitle={String(passengers.filter((row) => row.absent).length)}
                />
                <ListRow
                  title={tr("Unresolved", "लंबित")}
                  subtitle={String(passengers.filter((row) => !row.resolved).length)}
                />
                <ListRow
                  title={tr("Remaining stops", "शेष स्टॉप")}
                  subtitle={String(data.reconciled.stopsPending.length)}
                />
              </SurfaceGroup>
              {active && direction === "PICKUP" && !nextStopId && !has("SCHOOL_ARRIVAL") && !manager
                ? action(tr("Confirm school arrival", "स्कूल पहुँचने की पुष्टि करें"), {
                    kind: "SCHOOL_ARRIVAL",
                    stopped: true,
                  })
                : null}
              {active && data.reconciled.reconciled ? (
                <>
                  <SectionHeader title={tr("Final vehicle inspection", "अंतिम वाहन जाँच")} />
                  {!manager && !has("FINAL_CHECK") ? (
                    <>
                      <TextInputField
                        label={tr("Ending odometer (km)", "अंतिम ओडोमीटर (किमी)")}
                        value={odometer}
                        onChangeText={setOdometer}
                        keyboardType="number-pad"
                      />
                      {action(
                        tr("Confirm empty vehicle inspection", "खाली वाहन की जाँच की पुष्टि करें"),
                        {
                          kind: "FINAL_CHECK",
                          stopped: true,
                          emptyVehicleChecked: true,
                          odometer: numericOdometer ?? 0,
                        },
                        numericOdometer === null,
                      )}
                    </>
                  ) : null}
                  {has("FINAL_CHECK") ? (
                    <AppText>
                      {has("FINAL_APPROVED")
                        ? tr("Final clearance approved", "अंतिम मंज़ूरी मिली")
                        : tr("Waiting for final clearance", "अंतिम मंज़ूरी बाकी")}
                    </AppText>
                  ) : null}
                  {manager && has("FINAL_CHECK") && !has("FINAL_APPROVED")
                    ? action(tr("Approve final clearance", "अंतिम मंज़ूरी दें"), {
                        kind: "FINAL_APPROVED",
                        inspected: true,
                      })
                    : null}
                </>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {active && nextStopId && section === "route" ? (
        <>
          <SectionHeader title={stopName(nextStopId)} />
          {has("STOP_ARRIVED:" + nextStopId)
            ? action(tr("Complete this stop", "यह स्टॉप पूरा करें"), {
                kind: "STOP_COMPLETED",
                stopId: nextStopId,
                stopped: true,
              })
            : action(tr("Confirm safe arrival", "सुरक्षित आगमन की पुष्टि करें"), {
                kind: "STOP_ARRIVED",
                stopId: nextStopId,
                stopped: true,
              })}
        </>
      ) : null}

      {active && (section === "students" || manager) ? (
        <>
          <SectionHeader
            title={
              direction === "DROP" && !operations.some((record) => record.kind === "STOP_ARRIVED")
                ? tr("School boarding", "स्कूल से सवार")
                : tr("Passenger status", "यात्री स्थिति")
            }
          />
          {passengers.map((row) => {
            const handoverNote = handoverNotes[row.studentId] ?? "";
            const stopOpen = nextStopId === row.stopId && has("STOP_ARRIVED:" + row.stopId);
            const verified = data.verifiedRecipients.find(
              (recipient) => recipient.studentId === row.studentId,
            );
            const atSchool =
              direction === "DROP" && !operations.some((record) => record.kind === "STOP_ARRIVED");
            return (
              <View key={row.studentId} style={{ gap: spacing.xs }}>
                <ListRow
                  title={name(row.studentId)}
                  subtitle={
                    row.received
                      ? tr("Received", "सुपुर्द")
                      : row.absent
                        ? tr("Absent", "अनुपस्थित")
                        : row.onboard
                          ? tr("Onboard", "सवार")
                          : stopName(row.stopId)
                  }
                />
                {!manager && atSchool && !row.boarded && !row.absent ? (
                  <>
                    {action(tr("Boarded at school", "स्कूल से सवार"), {
                      kind: "CAMPUS_BOARDED",
                      stopped: true,
                      studentId: row.studentId,
                    })}
                    {action(tr("Absent at school", "स्कूल में अनुपस्थित"), {
                      kind: "CAMPUS_ABSENT",
                      stopped: true,
                      studentId: row.studentId,
                    })}
                  </>
                ) : null}
                {!manager && direction === "PICKUP" && has("SCHOOL_ARRIVAL") && row.onboard
                  ? action(tr("Received by school staff", "स्कूल कर्मचारी ने लिया"), {
                      kind: "SCHOOL_RECEIVED",
                      stopped: true,
                      studentId: row.studentId,
                    })
                  : null}
                {direction === "DROP" && stopOpen && row.onboard ? (
                  manager ? (
                    <>
                      {data.guardians
                        .filter((guardian) => guardian.studentId === row.studentId)
                        .map((guardian) => (
                          <View key={guardian.id}>
                            {action(
                              tr("Verify recipient ", "अभिभावक सत्यापित करें ") +
                                guardian.guardian.fullName,
                              {
                                kind: "HANDOVER_APPROVED",
                                studentId: row.studentId,
                                guardianRelationshipId: guardian.id,
                                identityChecked: true,
                              },
                            )}
                          </View>
                        ))}
                    </>
                  ) : (
                    <>
                      {verified ? (
                        <AppText>{verified.name}</AppText>
                      ) : (
                        <AppText>
                          {tr("Awaiting verified recipient", "सत्यापित अभिभावक की प्रतीक्षा")}
                        </AppText>
                      )}
                      {verified
                        ? action(tr("Confirm physical handover", "सुपुर्दगी की पुष्टि करें"), {
                            kind: "HANDOVER",
                            stopped: true,
                            identityMatched: true,
                            studentId: row.studentId,
                          })
                        : null}
                      <TextInputField
                        label={tr("Handover exception", "सुपुर्दगी समस्या")}
                        value={handoverNote}
                        onChangeText={(note) =>
                          setHandoverNotes({ ...handoverNotes, [row.studentId]: note })
                        }
                        maxLength={300}
                      />
                      {action(
                        tr("Report unresolved handover", "लंबित सुपुर्दगी दर्ज करें"),
                        {
                          kind: "HANDOVER_HOLD",
                          stopped: true,
                          studentId: row.studentId,
                          reason: handoverNote.trim(),
                        },
                        handoverNote.trim().length < 3,
                      )}
                    </>
                  )
                ) : null}
              </View>
            );
          })}
        </>
      ) : null}

      {section === "more" && ["READY", "IN_PROGRESS", "DELAYED"].includes(status) ? (
        <>
          <SectionHeader title={tr("Operational reports", "वाहन रिपोर्ट")} />
          {action(tr("Record SOS for dispatch", "डिस्पैच के लिए SOS दर्ज करें"), { kind: "SOS" })}
          <View style={{ flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" }}>
            {(
              [
                ["ISSUE", tr("Vehicle issue", "वाहन समस्या")],
                ["BREAKDOWN", tr("Breakdown", "वाहन खराब")],
                ["FUEL", tr("Fuel", "ईंधन")],
                ["EXPENSE", tr("Expense", "खर्च")],
              ] as const
            ).map(([id, label]) => (
              <AppButton
                key={id}
                label={label}
                compact
                variant={report === id ? "primary" : "outline"}
                onPress={() => {
                  setNotes("");
                  setReport(id);
                }}
              />
            ))}
          </View>
          {report ? (
            <>
              {report !== "FUEL" ? (
                <TextInputField
                  label={tr("Details", "विवरण")}
                  value={notes}
                  onChangeText={setNotes}
                  maxLength={300}
                />
              ) : null}
              {report === "FUEL" || report === "EXPENSE" ? (
                <TextInputField
                  label={tr("Vendor", "विक्रेता")}
                  value={vendor}
                  onChangeText={setVendor}
                  maxLength={160}
                />
              ) : null}
              {report === "FUEL" || report === "EXPENSE" ? (
                <TextInputField
                  label={tr("Amount (₹)", "राशि (₹)")}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                />
              ) : null}
              {report === "FUEL" ? (
                <>
                  <AppButton
                    label={fullTank ? tr("Full tank", "पूरी टंकी") : tr("Partial refuel", "आंशिक ईंधन")}
                    variant="outline"
                    onPress={() => setFullTank(!fullTank)}
                  />
                  <TextInputField
                    label={tr("Litres", "लीटर")}
                    value={litres}
                    onChangeText={setLitres}
                    keyboardType="decimal-pad"
                  />
                  <TextInputField
                    label={tr("Odometer (km)", "ओडोमीटर (किमी)")}
                    value={odometer}
                    onChangeText={setOdometer}
                    keyboardType="number-pad"
                  />
                </>
              ) : null}
              {action(
                tr("Submit report", "रिपोर्ट जमा करें"),
                {
                  kind: report,
                  stopped: true,
                  ...(report === "FUEL"
                    ? {
                        litres: Number(litres),
                        fullTank,
                        vendor: vendor.trim(),
                        odometer: numericOdometer ?? 0,
                        amountMinor: rupeesInPaise,
                      }
                    : { reason: notes.trim() }),
                  ...(report === "EXPENSE"
                    ? { vendor: vendor.trim(), amountMinor: rupeesInPaise }
                    : {}),
                },
                report === "FUEL"
                  ? !(
                      Number(litres) >= 0.01 &&
                      Number(litres) <= 1000 &&
                      vendor.trim().length >= 2 &&
                      numericOdometer !== null &&
                      rupeesInPaise > 0
                    )
                  : notes.trim().length < 3 ||
                      (report === "EXPENSE" && (rupeesInPaise <= 0 || vendor.trim().length < 2)),
              )}
            </>
          ) : null}
        </>
      ) : null}

      {manager || section === "more"
        ? operations
            .filter((record) =>
              ["ISSUE", "BREAKDOWN", "SOS", "FUEL", "EXPENSE", "HANDOVER_HOLD"].includes(
                record.kind,
              ),
            )
            .map((record) => (
              <ListRow
                key={record.recordKey}
                title={record.kind.replaceAll("_", " ")}
                subtitle={[
                  record.payload.reason,
                  record.payload.litres ? String(record.payload.litres) + " L" : "",
                  record.payload.amountMinor
                    ? "₹" + (record.payload.amountMinor / 100).toFixed(2)
                    : "",
                  new Date(record.recordedAt).toLocaleTimeString(),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))
        : null}
    </View>
  );
}
