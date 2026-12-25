import React, { useMemo, useState } from "react";
import { Linking, Share, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { QrCode, Users } from "lucide-react-native";
import {
  hostelLeaveCategories,
  isParentConsentStaleAfterEdit,
  validateGuardianHandover,
} from "@arclivo/operations/hostel";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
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
  useHostelEndpointMutation,
  useHostelMutation,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { HostelShell } from "../HostelShell";

export type RequestsScreenMode = "all" | "visitors";

export function HostelRequestsModuleScreen({ mode = "all" }: { mode?: RequestsScreenMode }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ focus?: string }>();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;

  const [hostelId, setHostelId] = useState("");
  const [segment, setSegment] = useState<string>(
    mode === "visitors" ? "visitors" : params.focus ?? "leaves",
  );
  const [leaveFilter, setLeaveFilter] = useState("ALL");
  const [visitorFilter, setVisitorFilter] = useState("ALL");

  const [sheet, setSheet] = useState<
    null | "createLeave" | "reviseLeave" | "issuePass" | "handover" | "visitor" | "outpassPreview"
  >(null);
  const [selectedLeaveId, setSelectedLeaveId] = useState("");
  const [selectedPassId, setSelectedPassId] = useState("");
  const [allocationId, setAllocationId] = useState("");
  const [leaveGuardianId, setLeaveGuardianId] = useState("");
  const [leaveCategory, setLeaveCategory] = useState<string>("HOME_LEAVE");
  const [destination, setDestination] = useState("");
  const [reason, setReason] = useState("");
  const [departureDate, setDepartureDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [returnDate, setReturnDate] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const [decisionNote, setDecisionNote] = useState("");
  const [confirmDecision, setConfirmDecision] = useState<{
    action: "APPROVE" | "REJECT";
    leaveId: string;
    studentName: string;
  } | null>(null);

  const [pickupName, setPickupName] = useState("");
  const [pickupRelationshipId, setPickupRelationshipId] = useState("");
  const [verificationMethod, setVerificationMethod] = useState("GUARDIAN_ID");

  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [visitorPurpose, setVisitorPurpose] = useState("");
  const [visitorCategory, setVisitorCategory] = useState("PARENT");
  const [visitorStudentId, setVisitorStudentId] = useState("");
  const [visitorCheckoutDate, setVisitorCheckoutDate] = useState(() =>
    new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 16),
  );

  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);
  const caps = derived.capabilities;

  const consentMut = useHostelMutation("/api/v1/school/hostel/workspace/consent-request");
  const endpointMut = useHostelEndpointMutation();
  const issuePassMut = useHostelMutation("/api/v1/school/hostel/gate-passes");
  const recordCreateMut = useHostelMutation("/api/v1/school/hostel/workspace");
  const recordDecisionMut = useHostelMutation("/api/v1/school/hostel/workspace", "PATCH");

  const selectedCreateResident = useMemo(
    () => derived.residents.find((r) => r.allocation.id === allocationId) ?? derived.residents[0],
    [derived.residents, allocationId],
  );

  const filteredLeaves = useMemo(() => {
    const list = data?.leaves ?? [];
    if (leaveFilter === "PARENT_PENDING") return list.filter((l) => !l.guardianAuthorizedAt && l.status === "PENDING");
    if (leaveFilter === "WARDEN_PENDING") return list.filter((l) => Boolean(l.guardianAuthorizedAt) && l.status === "PENDING");
    if (leaveFilter === "APPROVED") return list.filter((l) => l.status === "APPROVED");
    if (leaveFilter === "REJECTED") return list.filter((l) => l.status === "REJECTED");
    return list;
  }, [data?.leaves, leaveFilter]);

  const visitorRecords = useMemo(() => {
    const list = (data?.records ?? []).filter((r) => r.kind === "VISITOR");
    const now = new Date();
    if (visitorFilter === "OVERDUE") {
      return list.filter((r) => r.status === "CHECKED_IN" && r.dueAt && new Date(r.dueAt) < now);
    }
    if (visitorFilter !== "ALL") return list.filter((r) => r.status === visitorFilter);
    return list;
  }, [data?.records, visitorFilter]);

  const selectedPass = useMemo(
    () => (data?.passes ?? []).find((p) => p.id === selectedPassId) ?? null,
    [data?.passes, selectedPassId],
  );

  const selectedLeave = useMemo(
    () => (data?.leaves ?? []).find((l) => l.id === selectedLeaveId) ?? null,
    [data?.leaves, selectedLeaveId],
  );

  return (
    <HostelShell
      activeTab="requests"
      title={mode === "visitors" ? strings.modules.visitors : strings.tabs.requests}
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      showBack={mode === "visitors"}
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
          {mode !== "visitors" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {[
                { key: "leaves", label: `${strings.tr("Leaves & Consent", "छुट्टी व सहमति")} (${data.leaves.length})` },
                { key: "outpasses", label: `${strings.tr("Outpasses & Handover", "आउटपास व हैंडओवर")} (${data.passes.length})` },
                { key: "visitors", label: strings.modules.visitors },
                { key: "other", label: strings.tr("Maintenance / Complaints", "रखरखाव / शिकायत") },
              ].map((s) => (
                <FilterChip
                  key={s.key}
                  label={s.label}
                  selected={segment === s.key}
                  onPress={() => {
                    if (s.key === "other") {
                      router.push("/(roles)/hostel-maintenance" as never);
                    } else {
                      setSegment(s.key);
                    }
                  }}
                />
              ))}
            </View>
          ) : null}

          {segment === "leaves" ? (
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {[
                  { key: "ALL", label: strings.tr("All", "सभी") },
                  { key: "PARENT_PENDING", label: strings.tr("Parent pending", "अभिभावक बाकी") },
                  { key: "WARDEN_PENDING", label: strings.tr("Warden review", "वार्डन समीक्षा") },
                  { key: "APPROVED", label: strings.tr("Approved", "स्वीकृत") },
                  { key: "REJECTED", label: strings.tr("Rejected", "अस्वीकृत") },
                ].map((f) => (
                  <FilterChip
                    key={f.key}
                    label={f.label}
                    selected={leaveFilter === f.key}
                    onPress={() => setLeaveFilter(f.key)}
                  />
                ))}
              </View>

              <SectionHeader
                title={strings.tr("Hostel Leave Requests", "छुट्टी के आवेदन")}
                actionLabel={
                  caps.canApproveLeave
                    ? `+ ${strings.tr("Request Consent", "सहमति अनुरोध")}`
                    : undefined
                }
                onActionPress={() => {
                  const firstRes = derived.residents[0];
                  setAllocationId(firstRes?.allocation.id ?? "");
                  setLeaveGuardianId(
                    firstRes?.guardians.find((g) => g.isAuthorizedPickup)?.relationshipId ??
                      (data?.guardians ?? []).find((g) => g.studentId === firstRes?.allocation.studentId)?.id ??
                      "",
                  );
                  setDestination("");
                  setReason("");
                  setSheet("createLeave");
                }}
              />

              {filteredLeaves.length === 0 ? (
                <EmptyState title={strings.tr("No leave requests in queue", "कोई छुट्टी आवेदन नहीं")} />
              ) : (
                filteredLeaves.map((lv) => {
                  const res = derived.residents.find((r) => r.allocation.id === lv.allocationId);
                  const guardian = res?.guardians.find((g) => g.phone);
                  const passAlreadyIssued = data.passes.some((p) => p.leaveRequestId === lv.id);
                  return (
                    <SurfaceGroup key={lv.id}>
                      <View style={{ padding: spacing.md, gap: spacing.xs }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <AppText variant="bodyMedium">{res?.fullName ?? lv.studentId}</AppText>
                            <AppText variant="micro" tone="secondary">
                              {lv.destination} · {lv.departureAt.slice(0, 10)} → {lv.returnBy.slice(0, 10)}
                            </AppText>
                          </View>
                          <StatusIndicator
                            label={lv.status}
                            tone={lv.status === "APPROVED" ? "success" : lv.status === "REJECTED" ? "error" : "warning"}
                            showIcon={false}
                          />
                        </View>
                        <AppText variant="meta">{lv.reason}</AppText>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                          <StatusIndicator
                            label={
                              lv.guardianAuthorizedAt
                                ? strings.tr("Parent approved", "अभिभावक स्वीकृत")
                                : strings.tr("Parent consent pending", "अभिभावक अनुमति बाकी")
                            }
                            tone={lv.guardianAuthorizedAt ? "success" : "warning"}
                          />
                        </View>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, paddingTop: 4 }}>
                          {lv.status === "PENDING" && caps.canApproveLeave ? (
                            <>
                              <AppButton
                                compact
                                label={strings.tr("Approve", "स्वीकृत करें")}
                                disabled={!lv.guardianAuthorizedAt || !isOnline}
                                onPress={() =>
                                  setConfirmDecision({
                                    action: "APPROVE",
                                    leaveId: lv.id,
                                    studentName: res?.fullName ?? "Student",
                                  })
                                }
                              />
                              <AppButton
                                compact
                                variant="outline"
                                label={strings.tr("Reject", "अस्वीकार")}
                                disabled={!isOnline}
                                onPress={() =>
                                  setConfirmDecision({
                                    action: "REJECT",
                                    leaveId: lv.id,
                                    studentName: res?.fullName ?? "Student",
                                  })
                                }
                              />
                            </>
                          ) : null}
                          {lv.status === "APPROVED" && !passAlreadyIssued && caps.canIssueOutpass ? (
                            <AppButton
                              compact
                              variant="secondary"
                              label={strings.tr("Issue Outpass", "आउटपास जारी करें")}
                              onPress={() => {
                                setSelectedLeaveId(lv.id);
                                setPickupName(
                                  guardian?.fullName ??
                                    (data?.guardians ?? []).find((g) => g.id === lv.guardianRelationshipId)?.name ??
                                    "Guardian",
                                );
                                setPickupRelationshipId(lv.guardianRelationshipId);
                                setSheet("issuePass");
                              }}
                            />
                          ) : null}
                          {lv.status === "PENDING" && caps.canApproveLeave ? (
                            <AppButton
                              compact
                              variant="ghost"
                              label={strings.tr("Revise Dates", "तिथि बदलें")}
                              onPress={() => {
                                setSelectedLeaveId(lv.id);
                                setDestination(lv.destination);
                                setReason(lv.reason);
                                setDepartureDate(lv.departureAt.slice(0, 10));
                                setReturnDate(lv.returnBy.slice(0, 10));
                                setSheet("reviseLeave");
                              }}
                            />
                          ) : null}
                          {guardian?.phone ? (
                            <AppButton
                              compact
                              variant="ghost"
                              label={strings.tr("Call Parent", "कॉल अभिभावक")}
                              onPress={() => void Linking.openURL(`tel:${guardian.phone}`)}
                            />
                          ) : null}
                        </View>
                      </View>
                    </SurfaceGroup>
                  );
                })
              )}
            </View>
          ) : null}

          {segment === "outpasses" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={`${strings.tr("Digital Outpasses & Handover", "डिजिटल आउटपास व हैंडओवर")} (${data.passes.length})`} />
              {data.passes.length === 0 ? (
                <EmptyState title={strings.tr("No outpasses issued yet", "अभी कोई आउटपास जारी नहीं")} />
              ) : (
                data.passes.map((pass) => {
                  const lv = data.leaves.find((l) => l.id === pass.leaveRequestId);
                  const res = derived.residents.find((r) => r.allocation.studentId === lv?.studentId);
                  const isOverdue =
                    pass.status === "RELEASED" && new Date(pass.validUntil) < new Date();
                  return (
                    <SurfaceGroup key={pass.id}>
                      <View style={{ padding: spacing.md, gap: spacing.xs }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <AppText variant="bodyMedium">
                              #{pass.passNumber} · {res?.fullName ?? pass.pickupPersonName}
                            </AppText>
                            <AppText variant="micro" tone="secondary">
                              {pass.purpose} · Valid until {pass.validUntil.slice(0, 16).replace("T", " ")}
                            </AppText>
                          </View>
                          <StatusIndicator
                            label={isOverdue ? strings.tr("OVERDUE", "विलंबित") : pass.status}
                            tone={
                              isOverdue
                                ? "error"
                                : pass.status === "RETURNED"
                                  ? "success"
                                  : pass.status === "RELEASED"
                                    ? "warning"
                                    : "info"
                            }
                            showIcon={false}
                          />
                        </View>

                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, paddingTop: 4 }}>
                          <AppButton
                            compact
                            variant="secondary"
                            label={strings.tr("Digital QR Pass", "QR पास देखें")}
                            onPress={() => {
                              setSelectedPassId(pass.id);
                              setSheet("outpassPreview");
                            }}
                          />
                          {pass.status === "APPROVED" && caps.canIssueOutpass ? (
                            <AppButton
                              compact
                              label={strings.tr("Verify & Handover", "सत्यापन व प्रस्थान")}
                              onPress={() => {
                                setSelectedPassId(pass.id);
                                setPickupName(pass.pickupPersonName);
                                setVerificationMethod("GUARDIAN_ID");
                                setSheet("handover");
                              }}
                            />
                          ) : null}
                          {pass.status === "RELEASED" && caps.canIssueOutpass ? (
                            <AppButton
                              compact
                              label={strings.tr("Confirm Return", "वापसी दर्ज करें")}
                              loading={endpointMut.isPending}
                              onPress={() =>
                                endpointMut.mutate(
                                  {
                                    path: `/api/v1/school/hostel/gate-passes/${pass.id}/return`,
                                    skipIdempotencyKey: true,
                                  },
                                  {
                                    onSuccess: () =>
                                      setToast({ msg: strings.tr("Student return confirmed.", "वापसी दर्ज की गई।"), tone: "success" }),
                                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                                  },
                                )
                              }
                            />
                          ) : null}
                        </View>
                      </View>
                    </SurfaceGroup>
                  );
                })
              )}
            </View>
          ) : null}

          {segment === "visitors" ? (
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {["ALL", "SUBMITTED", "APPROVED", "CHECKED_IN", "CHECKED_OUT", "OVERDUE"].map((f) => (
                  <FilterChip
                    key={f}
                    label={f.replace(/_/g, " ")}
                    selected={visitorFilter === f}
                    onPress={() => setVisitorFilter(f)}
                  />
                ))}
              </View>
              <SectionHeader
                title={`${strings.modules.visitors} (${visitorRecords.length})`}
                actionLabel={caps.canManageVisitors ? `+ ${strings.tr("Register Visitor", "आगंतुक जोड़ें")}` : undefined}
                onActionPress={
                  caps.canManageVisitors
                    ? () => {
                        setVisitorName("");
                        setVisitorPhone("");
                        setVisitorPurpose("");
                        setVisitorStudentId("");
                        setSheet("visitor");
                      }
                    : undefined
                }
              />
              {visitorRecords.length === 0 ? (
                <EmptyState
                  icon={<Users size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={strings.tr("No visitor entries", "कोई आगंतुक प्रविष्टि नहीं")}
                />
              ) : (
                visitorRecords.map((vis) => (
                  <SurfaceGroup key={vis.id}>
                    <View style={{ padding: spacing.md, gap: spacing.xs }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <AppText variant="bodyMedium" style={{ flex: 1 }}>
                          {vis.title}
                        </AppText>
                        <StatusIndicator
                          label={vis.status}
                          tone={vis.status === "CHECKED_IN" ? "warning" : vis.status === "CHECKED_OUT" ? "success" : "info"}
                          showIcon={false}
                        />
                      </View>
                      {vis.dueAt ? (
                        <AppText variant="micro" tone="secondary">
                          {strings.tr("Expected checkout", "अपेक्षित निकासी")}: {vis.dueAt.slice(0, 16).replace("T", " ")} · VISITOR:{vis.id.slice(0, 8)}
                        </AppText>
                      ) : null}
                      {caps.canManageVisitors &&
                      (vis.status === "SUBMITTED" || vis.status === "APPROVED" || vis.status === "CHECKED_IN") ? (
                        <AppButton
                          compact
                          variant="secondary"
                          label={
                            vis.status === "SUBMITTED"
                              ? strings.tr("Approve Visitor", "आगंतुक स्वीकृत करें")
                              : vis.status === "APPROVED"
                                ? strings.tr("Verify ID & Check In", "पहचान सत्यापन व प्रवेश")
                                : strings.tr("Check Out Visitor", "आगंतुक निकासी")
                          }
                          onPress={() => {
                            const action =
                              vis.status === "SUBMITTED"
                                ? "APPROVE"
                                : vis.status === "APPROVED"
                                  ? "CHECK_IN"
                                  : "CHECK_OUT";
                            recordDecisionMut.mutate(
                              {
                                id: vis.id,
                                expectedVersion: vis.version,
                                action,
                                ...(action === "CHECK_IN" ? { identityVerified: true } : {}),
                                remarks:
                                  action === "APPROVE"
                                    ? "Visitor visit approved by warden"
                                    : action === "CHECK_IN"
                                      ? "Visitor identity verified at gate"
                                      : "Visitor checked out cleanly",
                              },
                              {
                                onSuccess: () =>
                                  setToast({ msg: strings.tr("Visitor updated.", "आगंतुक स्थिति अपडेट हुई।"), tone: "success" }),
                                onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                              },
                            );
                          }}
                        />
                      ) : null}
                    </View>
                  </SurfaceGroup>
                ))
              )}
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={Boolean(sheet)}
        title={
          sheet === "createLeave"
            ? strings.tr("Request Guardian Leave Consent", "छुट्टी व अभिभावक सहमति अनुरोध")
            : sheet === "reviseLeave"
              ? strings.tr("Revise Request (Resets Parent Consent)", "आवेदन संशोधन")
              : sheet === "issuePass"
                ? strings.tr("Generate Digital Outpass", "डिजिटल आउटपास जारी करें")
                : sheet === "handover"
                  ? strings.tr("Guardian Identity Verification & Handover", "अभिभावक पहचान सत्यापन व हैंडओवर")
                  : sheet === "visitor"
                    ? strings.tr("Register Hostel Visitor", "आगंतुक पंजीकरण")
                    : strings.tr("Digital Outpass Preview", "डिजिटल आउटपास पूर्वावलोकन")
        }
        onClose={() => setSheet(null)}
      >
        {sheet === "createLeave" ? (
          <>
            <SelectInput
              label={strings.tr("Resident", "निवासी")}
              value={allocationId}
              options={derived.residents.map((r) => ({ label: `${r.fullName} (Room ${r.room?.roomNumber ?? "-"})`, value: r.allocation.id }))}
              onSelect={(allocId) => {
                setAllocationId(allocId);
                const r = derived.residents.find((x) => x.allocation.id === allocId);
                const firstPickup =
                  r?.guardians.find((g) => g.isAuthorizedPickup)?.relationshipId ??
                  (data?.guardians ?? []).find((g) => g.studentId === r?.allocation.studentId)?.id ??
                  "";
                setLeaveGuardianId(firstPickup);
              }}
            />
            <SelectInput
              label={strings.tr("Verified pickup guardian", "सत्यापित अभिभावक")}
              value={leaveGuardianId}
              options={(selectedCreateResident?.guardians ?? []).map((g) => ({
                label: `${g.fullName} (${g.relationshipType})`,
                value: g.relationshipId,
              }))}
              onSelect={setLeaveGuardianId}
            />
            <SelectInput
              label={strings.tr("Leave category", "छुट्टी प्रकार")}
              value={leaveCategory}
              options={hostelLeaveCategories.map((c) => ({ label: c.replace(/_/g, " "), value: c }))}
              onSelect={setLeaveCategory}
            />
            <TextInputField label={strings.tr("Destination", "गंतव्य")} required value={destination} onChangeText={setDestination} />
            <TextInputField label={strings.tr("Reason", "कारण")} required value={reason} onChangeText={setReason} />
            <TextInputField label={strings.tr("Departure date (YYYY-MM-DD)", "प्रस्थान तिथि")} value={departureDate} onChangeText={setDepartureDate} />
            <TextInputField label={strings.tr("Return date (YYYY-MM-DD)", "वापसी तिथि")} value={returnDate} onChangeText={setReturnDate} />
            <AppButton
              label={strings.actions.submit}
              loading={consentMut.isPending}
              disabled={!allocationId || !leaveGuardianId || !destination.trim() || !reason.trim()}
              onPress={() => {
                consentMut.mutate(
                  {
                    allocationId,
                    guardianRelationshipId: leaveGuardianId,
                    destination: destination.trim(),
                    reason: `${leaveCategory}: ${reason.trim()}`,
                    departureAt: `${departureDate}T09:00:00.000Z`,
                    returnBy: `${returnDate}T18:00:00.000Z`,
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setToast({ msg: strings.tr("Leave submitted for parent consent.", "अभिभावक अनुमति के लिए भेजा गया।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {sheet === "reviseLeave" && selectedLeave ? (
          <>
            {isParentConsentStaleAfterEdit({
              originalDepartureIso: selectedLeave.departureAt,
              originalReturnIso: selectedLeave.returnBy,
              originalDestination: selectedLeave.destination,
              updatedDepartureIso: `${departureDate}T09:00:00.000Z`,
              updatedReturnIso: `${returnDate}T18:00:00.000Z`,
              updatedDestination: destination,
            }) ? (
              <AppText variant="micro" color={colors.warningText}>
                {strings.tr(
                  "Changing dates or destination clears any earlier parent consent and notifies linked guardians to re-approve.",
                  "तिथि या स्थान बदलने पर पुरानी अभिभावक अनुमति निरस्त हो जाएगी और पुनः सहमति आवश्यक होगी।",
                )}
              </AppText>
            ) : null}
            <TextInputField label={strings.tr("Destination", "गंतव्य")} required value={destination} onChangeText={setDestination} />
            <TextInputField label={strings.tr("Reason", "कारण")} required value={reason} onChangeText={setReason} />
            <TextInputField label={strings.tr("Departure date", "प्रस्थान तिथि")} value={departureDate} onChangeText={setDepartureDate} />
            <TextInputField label={strings.tr("Return date", "वापसी तिथि")} value={returnDate} onChangeText={setReturnDate} />
            <AppButton
              label={strings.actions.save}
              loading={endpointMut.isPending}
              onPress={() => {
                endpointMut.mutate(
                  {
                    path: "/api/v1/school/hostel/workspace/leave-revise",
                    skipIdempotencyKey: true,
                    payload: {
                      requestId: selectedLeave.id,
                      destination: destination.trim(),
                      reason: reason.trim(),
                      departureAt: `${departureDate}T09:00:00.000Z`,
                      returnBy: `${returnDate}T18:00:00.000Z`,
                    },
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setToast({ msg: strings.tr("Request updated. Fresh parent consent required if dates changed.", "आवेदन संशोधित।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {sheet === "issuePass" && selectedLeave ? (
          <>
            <TextInputField label={strings.tr("Authorized pickup person", "अधिकृत लेने वाला व्यक्ति")} required value={pickupName} onChangeText={setPickupName} />
            <TextInputField label={strings.tr("Purpose", "उद्देश्य")} value={reason || selectedLeave.reason} onChangeText={setReason} />
            <AppButton
              label={strings.tr("Issue Digital Outpass", "आउटपास जारी करें")}
              loading={issuePassMut.isPending}
              onPress={() => {
                issuePassMut.mutate(
                  {
                    studentId: selectedLeave.studentId,
                    leaveRequestId: selectedLeave.id,
                    guardianAuthorizationId: selectedLeave.guardianRelationshipId,
                    pickupGuardianRelationshipId: pickupRelationshipId || selectedLeave.guardianRelationshipId,
                    pickupPersonName: pickupName.trim(),
                    purpose: (reason || selectedLeave.reason).trim(),
                    expectedReturnAt: selectedLeave.returnBy,
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setSegment("outpasses");
                      setToast({ msg: strings.tr("Digital outpass issued.", "डिजिटल आउटपास जारी किया गया।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {sheet === "handover" && selectedPass ? (
          <>
            <AppText variant="bodyMedium">
              #{selectedPass.passNumber} · {selectedPass.pickupPersonName}
            </AppText>
            <TextInputField
              label={strings.tr("Verified pickup person name", "सत्यापित लेने वाले का नाम")}
              required
              value={pickupName}
              onChangeText={setPickupName}
            />
            <SelectInput
              label={strings.tr("Approved verification method", "सत्यापन माध्यम")}
              value={verificationMethod}
              options={[
                { label: strings.tr("Authorized Guardian ID Proof", "अभिभावक पहचान पत्र"), value: "GUARDIAN_ID" },
                { label: strings.tr("Verified OTP Code", "सत्यापित OTP"), value: "OTP_VERIFIED" },
                { label: strings.tr("Assigned Pickup PIN", "पिकअप पिन"), value: "PICKUP_PIN" },
                { label: strings.tr("Guardian Identity QR", "अभिभावक QR"), value: "GUARDIAN_QR" },
                { label: strings.tr("Phone number only (Blocked)", "केवल फोन नंबर (अमान्य)"), value: "PHONE_ONLY" },
              ]}
              onSelect={setVerificationMethod}
            />
            <AppButton
              label={strings.tr("Confirm Identity & Release Student", "पहचान सत्यापित कर प्रस्थान दर्ज करें")}
              loading={endpointMut.isPending}
              onPress={() => {
                const check = validateGuardianHandover({
                  passStatus: selectedPass.status,
                  validUntilIso: selectedPass.validUntil,
                  expectedPickupPersonName: selectedPass.pickupPersonName,
                  verifiedPickupPersonName: pickupName,
                  verificationMethod,
                  identityConfirmed: true,
                });
                if (!check.valid) {
                  setToast({ msg: check.reason ?? "Handover blocked.", tone: "error" });
                  return;
                }
                endpointMut.mutate(
                  {
                    path: `/api/v1/school/hostel/gate-passes/${selectedPass.id}/release`,
                    skipIdempotencyKey: true,
                    payload: {
                      verifiedPickupPersonName: pickupName.trim(),
                      pickupIdentityConfirmed: true,
                    },
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setToast({ msg: strings.tr("Physical handover confirmed.", "प्रस्थान दर्ज हो गया।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {sheet === "outpassPreview" && selectedPass ? (
          <View style={{ gap: spacing.sm }}>
            <SurfaceGroup>
              <View style={{ padding: spacing.md, gap: spacing.xs, alignItems: "center" }}>
                <QrCode size={48} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="sectionTitle" tabular>
                  GATEPASS:{selectedPass.passNumber}
                </AppText>
                <AppText variant="meta" tone="secondary">
                  {strings.tr("Opaque QR verification token (zero resident PII)", "सुरक्षित सत्यापन टोकन")}
                </AppText>
                <AppText variant="bodyMedium">{selectedPass.pickupPersonName}</AppText>
                <AppText variant="micro" tone="secondary">
                  {selectedPass.purpose} · Valid until {selectedPass.validUntil.slice(0, 16).replace("T", " ")}
                </AppText>
              </View>
            </SurfaceGroup>
            <AppButton
              variant="secondary"
              label={strings.actions.printSummary}
              onPress={() =>
                void Share.share({
                  message: `Hostel Outpass #${selectedPass.passNumber}\nToken: GATEPASS:${selectedPass.passNumber}\nStatus: ${selectedPass.status}\nPickup: ${selectedPass.pickupPersonName}\nValid Until: ${selectedPass.validUntil}`,
                })
              }
            />
          </View>
        ) : null}

        {sheet === "visitor" ? (
          <>
            <SelectInput
              label={strings.tr("Visitor category", "आगंतुक श्रेणी")}
              value={visitorCategory}
              options={[
                { label: strings.tr("Parent", "अभिभावक"), value: "PARENT" },
                { label: strings.tr("Authorized Relative", "रिश्तेदार"), value: "RELATIVE" },
                { label: strings.tr("Maintenance Worker", "तकनीकी कर्मी"), value: "MAINTENANCE" },
                { label: strings.tr("Vendor", "आपूर्तिकर्ता"), value: "VENDOR" },
                { label: strings.tr("School Staff", "स्टाफ"), value: "STAFF" },
              ]}
              onSelect={setVisitorCategory}
            />
            <TextInputField label={strings.tr("Visitor full name", "आगंतुक नाम")} required value={visitorName} onChangeText={setVisitorName} />
            <TextInputField label={strings.tr("Visit purpose / details", "मुलाकात उद्देश्य")} required value={visitorPurpose} onChangeText={setVisitorPurpose} />
            <TextInputField label={strings.tr("Phone / ID reference", "संपर्क / पहचान संदर्भ")} value={visitorPhone} onChangeText={setVisitorPhone} />
            <SelectInput
              label={strings.tr("Related student (optional)", "संबंधित विद्यार्थी")}
              value={visitorStudentId}
              options={[
                { label: strings.tr("None / General Hostel", "कोई नहीं"), value: "" },
                ...derived.residents.map((r) => ({ label: r.fullName, value: r.allocation.studentId })),
              ]}
              onSelect={setVisitorStudentId}
            />
            <TextInputField
              label={strings.tr("Expected checkout (YYYY-MM-DDTHH:mm)", "अपेक्षित निकासी समय")}
              value={visitorCheckoutDate}
              onChangeText={setVisitorCheckoutDate}
            />
            <AppButton
              label={strings.actions.submit}
              loading={recordCreateMut.isPending}
              disabled={visitorName.trim().length < 2}
              onPress={() => {
                const dueIso = new Date(
                  visitorCheckoutDate.length === 16 ? `${visitorCheckoutDate}:00.000Z` : visitorCheckoutDate,
                ).toISOString();
                recordCreateMut.mutate(
                  {
                    hostelId: derived.activeHostelId,
                    studentId: visitorStudentId || null,
                    kind: "VISITOR",
                    title: `${visitorCategory}: ${visitorName.trim()}`,
                    description:
                      visitorPurpose.trim().length >= 3
                        ? visitorPurpose.trim()
                        : `${visitorCategory} visit for ${visitorName.trim()}`,
                    dueAt: dueIso,
                    data: {
                      visitorCategory,
                      contact: visitorPhone.trim() || undefined,
                      meetingLocation: "Hostel Reception / Visitor Lounge",
                    },
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setToast({ msg: strings.tr("Visitor registered.", "आगंतुक दर्ज किया गया।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmDecision)}
        title={
          confirmDecision?.action === "APPROVE"
            ? strings.tr("Approve Hostel Leave", "छुट्टी स्वीकृत करें")
            : strings.tr("Reject Hostel Leave", "छुट्टी अस्वीकार करें")
        }
        message={`${confirmDecision?.studentName ?? ""} — ${confirmDecision?.action ?? ""}`}
        destructive={confirmDecision?.action === "REJECT"}
        busy={endpointMut.isPending}
        onCancel={() => setConfirmDecision(null)}
        onConfirm={() => {
          if (!confirmDecision) return;
          endpointMut.mutate(
            {
              path: `/api/v1/school/hostel/leave-requests/${confirmDecision.leaveId}/decision`,
              method: "PATCH",
              skipIdempotencyKey: true,
              payload: {
                decision: confirmDecision.action === "APPROVE" ? "APPROVED" : "REJECTED",
                ...(confirmDecision.action === "REJECT"
                  ? { reason: decisionNote.trim() || "Rejected by Hostel Warden" }
                  : {}),
              },
            },
            {
              onSuccess: () => {
                setConfirmDecision(null);
                setDecisionNote("");
                setToast({ msg: strings.tr("Leave decision recorded.", "निर्णय दर्ज किया गया।"), tone: "success" });
              },
              onError: (err) => {
                setConfirmDecision(null);
                setToast({ msg: toConciseErrorMessage(err), tone: "error" });
              },
            },
          );
        }}
      />
    </HostelShell>
  );
}
