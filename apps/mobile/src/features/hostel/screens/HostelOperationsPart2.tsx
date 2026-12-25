import React, { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Activity, AlertTriangle, HeartPulse, Megaphone, Phone, ShieldAlert, Users } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  BottomSheet,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useNetInfo } from "@react-native-community/netinfo";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  useHostelDerived,
  useHostelMutation,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { HostelShell } from "../HostelShell";

export type OpsPart2Mode = "safety" | "staff" | "community";

export function HostelOperationsPart2({ mode = "safety" }: { mode?: OpsPart2Mode }) {
  const params = useLocalSearchParams<{ focus?: string }>();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;

  const [hostelId, setHostelId] = useState("");
  const [focus, setFocus] = useState<string>(
    mode === "safety"
      ? params.focus ?? "complaints"
      : mode === "staff"
        ? "duties"
        : params.focus ?? "notices",
  );
  const [sheet, setSheet] = useState<null | "complaint" | "discipline" | "welfare" | "emergency" | "duty" | "handover" | "activity" | "notice">(null);

  const [studentId, setStudentId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("HIGH");
  const [concernsWarden, setConcernsWarden] = useState(false);
  const [welfareKind, setWelfareKind] = useState<"WELFARE" | "MEDICAL">("WELFARE");
  const [audience, setAudience] = useState<"HOSTEL" | "BUILDING" | "FLOOR" | "ROOM" | "STAFF" | "PARENTS">("HOSTEL");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);
  const caps = derived.capabilities;

  const createMut = useHostelMutation("/api/v1/school/hostel/workspace");
  const decideMut = useHostelMutation("/api/v1/school/hostel/workspace", "PATCH");

  const recordsByKind = (k: string) =>
    (data?.records ?? []).filter(
      (r) => r.kind === k && (caps.canManageSensitive || !r.confidential),
    );

  return (
    <HostelShell
      activeTab="more"
      title={
        mode === "staff"
          ? strings.modules.staff
          : mode === "community"
            ? strings.modules.notices
            : strings.tr("Safety, Welfare & Complaints", "सुरक्षा, कल्याण व शिकायतें")
      }
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      showBack
      isOffline={!isOnline}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      {query.isLoading && !data ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? null : (
        <View style={{ gap: spacing.md }}>
          {mode === "safety" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {[
                { key: "complaints", label: strings.modules.complaints, show: true },
                { key: "discipline", label: strings.modules.discipline, show: caps.canManageDiscipline },
                { key: "welfare", label: strings.modules.welfare, show: caps.canManageSensitive },
                { key: "emergency", label: strings.modules.emergency, show: true },
              ]
                .filter((t) => t.show)
                .map((t) => (
                  <FilterChip
                    key={t.key}
                    label={t.label}
                    selected={focus === t.key}
                    onPress={() => setFocus(t.key)}
                  />
                ))}
            </View>
          ) : mode === "staff" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {[
                { key: "duties", label: strings.tr("Staff Directory & Duties", "स्टाफ व ड्यूटी") },
                { key: "handover", label: strings.tr("Night Shift Handover", "शिफ्ट हैंडओवर") },
              ].map((t) => (
                <FilterChip key={t.key} label={t.label} selected={focus === t.key} onPress={() => setFocus(t.key)} />
              ))}
            </View>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {[
                { key: "notices", label: strings.modules.notices },
                { key: "activities", label: strings.modules.activities },
              ].map((t) => (
                <FilterChip key={t.key} label={t.label} selected={focus === t.key} onPress={() => setFocus(t.key)} />
              ))}
            </View>
          )}

          {/* SAFETY: COMPLAINTS */}
          {mode === "safety" && focus === "complaints" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={strings.modules.complaints}
                actionLabel={`+ ${strings.tr("Register Complaint", "शिकायत दर्ज")}`}
                onActionPress={() => setSheet("complaint")}
              />
              {recordsByKind("COMPLAINT").map((rec) => (
                <SurfaceGroup key={rec.id}>
                  <View style={{ padding: spacing.md, gap: spacing.xs }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <AppText variant="bodyMedium" style={{ flex: 1 }}>{rec.title}</AppText>
                      <StatusIndicator label={rec.independentReview ? "ESCALATED" : rec.status} tone={rec.independentReview ? "error" : "info"} showIcon={false} />
                    </View>
                    {!rec.independentReview && rec.status !== "RESOLVED" ? (
                      <View style={{ flexDirection: "row", gap: 6 }}>
                        <AppButton
                          compact
                          variant="secondary"
                          label={strings.tr("Resolve", "सुलझाएँ")}
                          onPress={() =>
                            decideMut.mutate({ id: rec.id, expectedVersion: rec.version, action: "RESOLVE", remarks: "Complaint resolved by hostel warden" }, {
                              onSuccess: () => setToast({ msg: strings.tr("Complaint resolved.", "शिकायत सुलझाई गई।"), tone: "success" }),
                              onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                            })
                          }
                        />
                        <AppButton
                          compact
                          variant="outline"
                          label={strings.tr("Escalate", "उच्चाधिकारी को भेजें")}
                          onPress={() =>
                            decideMut.mutate({ id: rec.id, expectedVersion: rec.version, action: "ESCALATE", remarks: "Escalated to school administration" }, {
                              onSuccess: () => setToast({ msg: strings.tr("Escalated to leadership.", "प्रबंधन को भेजा गया।"), tone: "success" }),
                              onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                            })
                          }
                        />
                      </View>
                    ) : null}
                  </View>
                </SurfaceGroup>
              ))}
            </View>
          ) : null}

          {/* SAFETY: DISCIPLINE */}
          {mode === "safety" && focus === "discipline" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={strings.modules.discipline}
                actionLabel={`+ ${strings.tr("Log Incident", "घटना दर्ज")}`}
                onActionPress={() => {
                  setStudentId(derived.residents[0]?.allocation.studentId ?? "");
                  setSheet("discipline");
                }}
              />
              {recordsByKind("DISCIPLINE").map((rec) => (
                <SurfaceGroup key={rec.id}>
                  <ListRow
                    title={rec.title}
                    subtitle={rec.createdAt.slice(0, 10)}
                    trailing={<StatusIndicator label={rec.status} tone="warning" showIcon={false} />}
                    showDivider={false}
                  />
                </SurfaceGroup>
              ))}
            </View>
          ) : null}

          {/* SAFETY: WELFARE & MEDICAL (RESTRICTED) */}
          {mode === "safety" && focus === "welfare" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={strings.modules.welfare}
                actionLabel={caps.canManageSensitive ? `+ ${strings.tr("Welfare Referral", "स्वास्थ्य / कल्याण रेफरल")}` : undefined}
                onActionPress={() => {
                  setStudentId(derived.residents[0]?.allocation.studentId ?? "");
                  setSheet("welfare");
                }}
              />
              {[...recordsByKind("WELFARE"), ...recordsByKind("MEDICAL")].map((rec) => (
                <SurfaceGroup key={rec.id}>
                  <ListRow
                    title={rec.title}
                    subtitle={strings.tr("Confidential school health/welfare record", "गोपनीय विद्यार्थी कल्याण रिकॉर्ड")}
                    leading={<HeartPulse size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={rec.status} tone="info" showIcon={false} />}
                    showDivider={false}
                  />
                </SurfaceGroup>
              ))}
            </View>
          ) : null}

          {/* SAFETY: EMERGENCY CENTER */}
          {mode === "safety" && focus === "emergency" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={strings.modules.emergency}
                actionLabel={`+ ${strings.tr("Emergency Alert", "आपातकाल अलर्ट")}`}
                onActionPress={() => setSheet("emergency")}
              />
              <AppText variant="micro" tone="secondary">
                {strings.tr(
                  "Status distinguishes Submitted, Acknowledged, and Resolved honestly. External dispatch is never faked.",
                  "अलर्ट स्थिति स्पष्ट रूप से दर्ज, स्वीकृत और हल दर्शाती है।",
                )}
              </AppText>
              {(data.staffDirectory ?? []).filter((s) => s.phone).slice(0, 4).length > 0 ? (
                <SurfaceGroup>
                  {data.staffDirectory!.filter((s) => s.phone).slice(0, 4).map((st, idx, arr) => (
                    <ListRow
                      key={st.userId}
                      title={`${st.displayName}${st.designation ? ` (${st.designation})` : ""}`}
                      subtitle={st.phone ?? ""}
                      trailing={
                        <AppButton compact variant="secondary" label={strings.tr("Call", "कॉल")} onPress={() => void Linking.openURL(`tel:${st.phone}`)} />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              ) : null}
              {recordsByKind("EMERGENCY").map((rec) => (
                <SurfaceGroup key={rec.id}>
                  <View style={{ padding: spacing.md, gap: spacing.xs }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <AppText variant="bodyMedium" color={colors.error} style={{ flex: 1 }}>{rec.title}</AppText>
                      <StatusIndicator label={rec.status} tone={rec.status === "RESOLVED" ? "success" : "error"} showIcon={false} />
                    </View>
                    {rec.status !== "RESOLVED" ? (
                      <View style={{ flexDirection: "row", gap: 6 }}>
                        {rec.status === "SUBMITTED" ? (
                          <AppButton
                            compact
                            variant="secondary"
                            label={strings.tr("Acknowledge", "स्वीकारें")}
                            onPress={() => decideMut.mutate({ id: rec.id, expectedVersion: rec.version, action: "ACKNOWLEDGE", remarks: "Emergency acknowledged by warden" })}
                          />
                        ) : null}
                        <AppButton
                          compact
                          label={strings.tr("Resolve", "समाप्त करें")}
                          onPress={() => decideMut.mutate({ id: rec.id, expectedVersion: rec.version, action: "RESOLVE", remarks: "Emergency situation resolved" })}
                        />
                      </View>
                    ) : null}
                  </View>
                </SurfaceGroup>
              ))}
            </View>
          ) : null}

          {/* STAFF & HANDOVER */}
          {mode === "staff" && focus === "duties" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={strings.tr("Staff Directory & Duty Roster", "स्टाफ व ड्यूटी रोस्टर")}
                actionLabel={caps.canManageStaff ? `+ ${strings.tr("Assign Duty", "ड्यूटी सौंपें")}` : undefined}
                onActionPress={() => {
                  setAssigneeId(data.staffDirectory?.[0]?.userId ?? "");
                  setSheet("duty");
                }}
              />
              <SurfaceGroup>
                {(data.staffDirectory ?? []).map((st, idx, arr) => {
                  const statusLabel = st.attendanceToday ?? (st.onApprovedLeave ? "ON_LEAVE" : "ASSIGNED");
                  return (
                    <ListRow
                      key={st.userId}
                      title={`${st.displayName}${st.designation ? ` · ${st.designation}` : ""}`}
                      subtitle={st.employeeCode ?? "Hostel Staff"}
                      trailing={<StatusIndicator label={statusLabel} tone={statusLabel === "PRESENT" ? "success" : "warning"} showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : null}

          {mode === "staff" && focus === "handover" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={strings.tr("Night Shift Handover", "रात्रि शिफ्ट हैंडओवर")}
                actionLabel={`+ ${strings.tr("Submit Handover", "हैंडओवर दर्ज करें")}`}
                onActionPress={() => {
                  setAssigneeId(data.staffDirectory?.[0]?.userId ?? "");
                  setSheet("handover");
                }}
              />
              {recordsByKind("HANDOVER").map((rec) => (
                <SurfaceGroup key={rec.id}>
                  <ListRow
                    title={rec.title}
                    subtitle={rec.createdAt.slice(0, 16).replace("T", " ")}
                    trailing={
                      rec.status === "SUBMITTED" ? (
                        <AppButton compact variant="secondary" label={strings.tr("Acknowledge", "स्वीकारें")} onPress={() => decideMut.mutate({ id: rec.id, expectedVersion: rec.version, action: "ACKNOWLEDGE", remarks: "Shift handover acknowledged" })} />
                      ) : (
                        <StatusIndicator label={rec.status} tone="success" showIcon={false} />
                      )
                    }
                    showDivider={false}
                  />
                </SurfaceGroup>
              ))}
            </View>
          ) : null}

          {/* COMMUNITY: ACTIVITIES & NOTICES */}
          {mode === "community" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={focus === "activities" ? strings.modules.activities : strings.modules.notices}
                actionLabel={`+ ${focus === "activities" ? strings.tr("Schedule Activity", "गतिविधि जोड़ें") : strings.tr("Post Notice", "सूचना भेजें")}`}
                onActionPress={() => setSheet(focus === "activities" ? "activity" : "notice")}
              />
              {recordsByKind(focus === "activities" ? "ACTIVITY" : "NOTICE").map((rec) => (
                <SurfaceGroup key={rec.id}>
                  <ListRow
                    title={rec.title}
                    subtitle={`${rec.priority} · ${rec.createdAt.slice(0, 16).replace("T", " ")}`}
                    leading={focus === "activities" ? <Activity size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} /> : <Megaphone size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={<StatusIndicator label={rec.status} tone="info" showIcon={false} />}
                    showDivider={false}
                  />
                </SurfaceGroup>
              ))}
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={Boolean(sheet)}
        title={strings.tr("Submit Record", "नया रिकॉर्ड दर्ज करें")}
        onClose={() => setSheet(null)}
      >
        {(sheet === "discipline" || sheet === "welfare") ? (
          <SelectInput
            label={strings.tr("Student resident", "निवासी विद्यार्थी")}
            value={studentId}
            options={derived.residents.map((r) => ({ label: r.fullName, value: r.allocation.studentId }))}
            onSelect={setStudentId}
          />
        ) : null}
        {sheet === "welfare" ? (
          <SelectInput
            label={strings.tr("Record category", "रिकॉर्ड प्रकार")}
            value={welfareKind}
            options={[
              { label: strings.modules.welfare, value: "WELFARE" },
              { label: strings.tr("Medical Assistance", "चिकित्सा सहायता"), value: "MEDICAL" },
            ]}
            onSelect={(v) => setWelfareKind(v as "WELFARE" | "MEDICAL")}
          />
        ) : null}
        {(sheet === "duty" || sheet === "handover") ? (
          <SelectInput
            label={strings.tr("Assigned hostel employee", "नियत कर्मचारी")}
            value={assigneeId}
            options={(data?.staffDirectory ?? []).map((s) => ({ label: `${s.displayName}${s.designation ? ` (${s.designation})` : ""}`, value: s.userId }))}
            onSelect={setAssigneeId}
          />
        ) : null}
        {sheet === "notice" ? (
          <SelectInput
            label={strings.tr("Recipient audience", "प्राप्तकर्ता समूह")}
            value={audience}
            options={[
              { label: strings.tr("Hostel residents & wardens", "सभी निवासी व वार्डन"), value: "HOSTEL" },
              { label: strings.tr("Parents & guardians", "अभिभावक"), value: "PARENTS" },
              { label: strings.tr("Specific building", "विशिष्ट भवन"), value: "BUILDING" },
              { label: strings.tr("Hostel staff only", "केवल स्टाफ"), value: "STAFF" },
            ]}
            onSelect={(v) => setAudience(v as typeof audience)}
          />
        ) : null}
        <TextInputField label={strings.tr("Title", "शीर्षक")} required value={title} onChangeText={setTitle} />
        <TextInputField label={strings.tr("Details / Description", "विवरण")} value={description} onChangeText={setDescription} />
        {sheet === "complaint" ? (
          <FilterChip
            label={concernsWarden ? strings.tr("Concerns assigned staff (Independent Escalation)", "स्टाफ के विरुद्ध शिकायत") : strings.tr("Standard complaint", "सामान्य शिकायत")}
            selected={concernsWarden}
            onPress={() => setConcernsWarden((v) => !v)}
          />
        ) : null}
        <AppButton
          label={strings.actions.submit}
          loading={createMut.isPending}
          disabled={title.trim().length < 3}
          onPress={() => {
            const kindMap: Record<string, string> = {
              complaint: "COMPLAINT",
              discipline: "DISCIPLINE",
              welfare: welfareKind,
              emergency: "EMERGENCY",
              duty: "DUTY",
              handover: "HANDOVER",
              activity: "ACTIVITY",
              notice: "NOTICE",
            };
            const kind = kindMap[sheet!] ?? "NOTICE";
            createMut.mutate(
              {
                hostelId: derived.activeHostelId,
                studentId: studentId || null,
                assignedUserId: assigneeId || null,
                kind,
                title: title.trim(),
                description: description.trim().length >= 3 ? description.trim() : title.trim(),
                priority: sheet === "emergency" ? "URGENT" : priority,
                confidential: sheet === "welfare" || concernsWarden,
                concernsAssignedWarden: concernsWarden,
                ...(sheet === "notice" ? { data: { audience } } : {}),
              },
              {
                onSuccess: () => {
                  setSheet(null);
                  setTitle("");
                  setDescription("");
                  setConcernsWarden(false);
                  setToast({ msg: strings.tr("Submitted successfully.", "सफलतापूर्वक दर्ज हुआ।"), tone: "success" });
                },
                onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
              },
            );
          }}
        />
      </BottomSheet>
    </HostelShell>
  );
}
