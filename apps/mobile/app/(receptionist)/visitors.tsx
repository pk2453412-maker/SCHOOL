import React, { useMemo, useRef, useState } from "react";
import { Share, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QrCode, ShieldCheck, UserCheck, UserMinus } from "lucide-react-native";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { VerificationCode } from "@/components/forms/VerificationCode";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SectionHeader,
  SegmentedControl,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  classifyPassValidity,
  findDuplicateActiveVisitor,
  hasReceptionPermission,
  invalidateReceptionist,
  type FrontOfficeVisitorRow,
  type ReceptionistDashboardPayload,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { VisitorQrScanner } from "@/features/receptionist/VisitorQrScanner";
import { useAuthStore } from "@/stores/auth.store";

type VisitorTab = "ACTIVE" | "CHECKIN" | "HISTORY" | "SCAN";

interface QrVerifyRes {
  kind: string;
  verified: boolean;
  requiresStaffIdentityCheck?: boolean;
  notice?: string;
  record?: {
    visitorId?: string;
    visitorName?: string;
    passId?: string;
    passNumber?: string;
    studentName?: string | null;
    pickupPersonName?: string;
    guardianAuthorizationValid?: boolean;
    status?: string;
    purpose?: string;
    expiresAt?: string;
    validUntil?: string;
  } | null;
}

export default function ReceptionistVisitorsScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useReceptionistLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const branchId = bootstrap?.branch.currentBranch?.id ?? "ALL";
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canView = hasReceptionPermission(bootstrap, "visitors.view");
  const canCreate = hasReceptionPermission(bootstrap, "visitors.create");
  const canUpdate = hasReceptionPermission(bootstrap, "visitors.update");

  const initialTab: VisitorTab =
    mode === "CHECKIN" && canCreate ? "CHECKIN" : mode === "SCAN" ? "SCAN" : "ACTIVE";
  const [tabOverride, setTabOverride] = useState<{ forMode?: string; value: VisitorTab } | null>(
    null,
  );
  const tab: VisitorTab =
    tabOverride && tabOverride.forMode === mode ? tabOverride.value : initialTab;
  const setTab = (next: VisitorTab) => setTabOverride({ forMode: mode, value: next });

  const [search, setSearch] = useState("");
  const [visitorName, setVisitorName] = useState("");
  const [organization, setOrganization] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [hostEmployeeId, setHostEmployeeId] = useState<string>("");
  const [purpose, setPurpose] = useState("");
  const [partySize, setPartySize] = useState("1");
  const [allowDuplicateConfirm, setAllowDuplicateConfirm] = useState(false);

  const [activePass, setActivePass] = useState<FrontOfficeVisitorRow | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<{ id: string; visitorName: string } | null>(
    null,
  );
  const [scanResult, setScanResult] = useState<QrVerifyRes | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const lastCheckInKey = useRef<{ signature: string; key: string } | null>(null);

  const dashQ = useQuery({
    queryKey: ["rec-dashboard", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && (canView || canCreate),
    queryFn: ({ signal }) =>
      mobileApi.get<ReceptionistDashboardPayload>(MOBILE_ENDPOINTS.dashboard("receptionist"), {
        signal,
      }),
  });

  const visitors = useMemo(() => dashQ.data?.visitors ?? [], [dashQ.data?.visitors]);
  const hosts = useMemo(() => dashQ.data?.hosts ?? [], [dashQ.data?.hosts]);

  const hostOptions = useMemo(
    () => [
      { label: "General / Front Desk", value: "" },
      ...hosts.map((h) => ({
        label: h.displayName,
        value: h.id,
        subtitle: [h.department, h.designation].filter(Boolean).join(" • ") || undefined,
      })),
    ],
    [hosts],
  );

  const duplicateMatch = useMemo(
    () => findDuplicateActiveVisitor(visitors, visitorName, organization),
    [visitors, visitorName, organization],
  );

  const checkInMut = useMutation({
    mutationFn: (payload: {
      visitorName: string;
      organization?: string;
      contactPhone?: string;
      hostEmployeeId?: string;
      purpose: string;
      visitorCount: number;
      idempotencyKey: string;
    }) => mobileApi.post<{ visitor: FrontOfficeVisitorRow }>("/api/v1/school/front-office/visitors", payload),
    onSuccess: ({ visitor }) => {
      lastCheckInKey.current = null;
      invalidateReceptionist(queryClient);
      setVisitorName("");
      setOrganization("");
      setContactPhone("");
      setHostEmployeeId("");
      setPurpose("");
      setPartySize("1");
      setAllowDuplicateConfirm(false);
      setActivePass(visitor);
      setTab("ACTIVE");
      setNotice({ text: "Visitor checked in and digital pass generated.", tone: "success" });
    },
    onError: (err) => {
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const checkOutMut = useMutation({
    mutationFn: (visitorId: string) =>
      mobileApi.patch(`/api/v1/school/front-office/visitors/${encodeURIComponent(visitorId)}/checkout`, {
        idempotencyKey: createIdempotencyKey("visitor-out"),
      }),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setCheckoutTarget(null);
      setActivePass(null);
      setScanResult(null);
      setNotice({ text: "Visitor checkout recorded.", tone: "success" });
    },
    onError: (err) => {
      setCheckoutTarget(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const scanMut = useMutation({
    mutationFn: (rawContent: string) =>
      mobileApi.post<QrVerifyRes>(MOBILE_ENDPOINTS.verifyQr, {
        rawContent,
        expectedKind: rawContent.trim().toUpperCase().startsWith("GATEPASS:")
          ? "GATE_PASS"
          : "VISITOR_PASS",
      }),
    onSuccess: (res) => {
      setScanResult(res);
    },
    onError: (err) => {
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const filteredActive = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visitors.filter((v) => {
      if (v.status !== "CHECKED_IN") return false;
      if (!q) return true;
      return (
        v.visitorName.toLowerCase().includes(q) ||
        (v.organization ?? "").toLowerCase().includes(q) ||
        (v.hostName ?? "").toLowerCase().includes(q) ||
        v.purpose.toLowerCase().includes(q)
      );
    });
  }, [visitors, search]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visitors.filter((v) => {
      if (v.status === "CHECKED_IN") return false;
      if (!q) return true;
      return (
        v.visitorName.toLowerCase().includes(q) ||
        (v.organization ?? "").toLowerCase().includes(q) ||
        (v.hostName ?? "").toLowerCase().includes(q) ||
        v.purpose.toLowerCase().includes(q)
      );
    });
  }, [visitors, search]);

  if (!canView && !canCreate) {
    return (
      <AppScreen header={<AppHeader title={t("Visitors")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const cleanName = visitorName.trim();
  const cleanPurpose = purpose.trim();
  const parsedCount = Number.parseInt(partySize, 10);
  const formValid =
    cleanName.length >= 2 &&
    cleanPurpose.length >= 3 &&
    Number.isFinite(parsedCount) &&
    parsedCount >= 1 &&
    parsedCount <= 20 &&
    (!duplicateMatch || allowDuplicateConfirm);

  const handleCheckIn = () => {
    if (!formValid || checkInMut.isPending) return;
    const signature = JSON.stringify([cleanName, organization.trim(), hostEmployeeId, cleanPurpose, parsedCount]);
    const idempotencyKey =
      lastCheckInKey.current?.signature === signature
        ? lastCheckInKey.current.key
        : createIdempotencyKey("visitor-in");
    lastCheckInKey.current = { signature, key: idempotencyKey };
    checkInMut.mutate({
      visitorName: cleanName,
      organization: organization.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      hostEmployeeId: hostEmployeeId || undefined,
      purpose: cleanPurpose,
      visitorCount: parsedCount,
      idempotencyKey,
    });
  };

  const shareOpaquePass = async (pass: FrontOfficeVisitorRow) => {
    const tokenRef = pass.passToken ? `VISITOR:${pass.passToken}` : pass.id;
    await Share.share({
      message: `${bootstrap?.school.name ?? "School"} Visitor Pass\nVisitor: ${pass.visitorName}\nRef: ${tokenRef}\nValid Until: ${new Date(pass.passExpiresAt).toLocaleString()}`,
    });
  };

  const tabOptions: Array<{ value: VisitorTab; label: string }> = [
    ...(canView ? [{ value: "ACTIVE" as const, label: t("Active") }] : []),
    ...(canCreate ? [{ value: "CHECKIN" as const, label: t("Check In") }] : []),
    ...(canView ? [{ value: "HISTORY" as const, label: t("History") }] : []),
    ...(canView ? [{ value: "SCAN" as const, label: t("Scan Pass") }] : []),
  ];

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={<AppHeader title={t("Visitors")} subtitle={bootstrap?.school.name} />}
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SegmentedControl options={tabOptions} value={tab} onChange={setTab} />

      {tab === "CHECKIN" && canCreate ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Register Visitor")} />
          <TextInputField
            label={t("Visitor Name")}
            required
            value={visitorName}
            onChangeText={(txt) => {
              setVisitorName(txt);
              setAllowDuplicateConfirm(false);
            }}
            placeholder="Full name"
            maxLength={120}
          />
          <TextInputField
            label={t("Organization")}
            value={organization}
            onChangeText={setOrganization}
            placeholder="Parent / Vendor / Organization (optional)"
            maxLength={120}
          />
          <TextInputField
            label={t("Contact Phone")}
            value={contactPhone}
            onChangeText={setContactPhone}
            keyboardType="phone-pad"
            placeholder="Optional reception callback phone"
            maxLength={40}
          />
          <SelectInput
            label={t("Person to Meet")}
            value={hostEmployeeId}
            options={hostOptions}
            onSelect={setHostEmployeeId}
          />
          <TextInputField
            label={t("Purpose")}
            required
            value={purpose}
            onChangeText={setPurpose}
            placeholder="Reason for visit"
            maxLength={300}
          />
          <TextInputField
            label={t("Party Size")}
            value={partySize}
            onChangeText={setPartySize}
            keyboardType="number-pad"
            maxLength={2}
          />

          {duplicateMatch ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.xs }}>
              <AppText variant="bodyMedium" color={colors.warningText}>
                Duplicate Active Visit Detected: {duplicateMatch.visitorName} is already checked in (
                {duplicateMatch.purpose}).
              </AppText>
              <AppButton
                label={allowDuplicateConfirm ? "Override Confirmed" : "Confirm Distinct Visit"}
                variant={allowDuplicateConfirm ? "secondary" : "outline"}
                compact
                onPress={() => setAllowDuplicateConfirm((v) => !v)}
              />
            </SurfaceGroup>
          ) : null}

          <AppButton
            label={t("Check In")}
            disabled={!formValid}
            loading={checkInMut.isPending}
            onPress={handleCheckIn}
          />
        </View>
      ) : tab === "SCAN" ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={t("Scan Visitor Pass")} />
          <VisitorQrScanner
            busy={scanMut.isPending}
            onScanCode={async (raw) => {
              await scanMut.mutateAsync(raw);
            }}
          />
          {scanResult ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <AppText variant="rowTitle">
                  {scanResult.record?.visitorName ??
                    (scanResult.record?.passNumber
                      ? `${scanResult.record.studentName ?? "Hostel Resident"} · #${scanResult.record.passNumber}`
                      : "Unrecognized Pass")}
                </AppText>
                <StatusIndicator
                  label={
                    scanResult.verified
                      ? t("Pass Valid")
                      : !scanResult.record
                        ? "Not Found"
                        : scanResult.record.status === "CHECKED_OUT"
                          ? "Checked Out"
                          : scanResult.kind === "GATE_PASS" && scanResult.record.guardianAuthorizationValid === false
                            ? t("Authorization Revoked")
                            : t("Pass Expired")
                  }
                  tone={scanResult.verified ? "success" : "error"}
                />
              </View>
              {scanResult.record ? (
                <>
                  <AppText variant="body" tone="secondary">
                    {scanResult.record.purpose ??
                      (scanResult.record.pickupPersonName ? `Pickup: ${scanResult.record.pickupPersonName}` : "")}{" "}
                    • Status: {scanResult.record.status}
                  </AppText>
                  {scanResult.record.expiresAt ?? scanResult.record.validUntil ? (
                    <AppText variant="micro" tone="secondary">
                      Valid until {new Date((scanResult.record.expiresAt ?? scanResult.record.validUntil)!).toLocaleString()}
                    </AppText>
                  ) : null}
                  {scanResult.notice ? (
                    <AppText variant="micro" tone="secondary">
                      {scanResult.notice}
                    </AppText>
                  ) : null}
                  {scanResult.record.status === "CHECKED_IN" &&
                  scanResult.record.visitorId &&
                  canUpdate ? (
                    <AppButton
                      label={t("Check Out")}
                      variant="primary"
                      compact
                      onPress={() =>
                        setCheckoutTarget({
                          id: scanResult.record!.visitorId!,
                          visitorName: scanResult.record!.visitorName ?? "Visitor",
                        })
                      }
                    />
                  ) : null}
                </>
              ) : (
                <AppText variant="body" tone="secondary">
                  No active school visitor or gate pass matches this reference token.
                </AppText>
              )}
            </SurfaceGroup>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search visitors, host or purpose"
          />
          {dashQ.isLoading && !dashQ.data ? (
            <ListSkeleton rows={5} />
          ) : dashQ.isError ? (
            <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
          ) : tab === "ACTIVE" ? (
            filteredActive.length === 0 ? (
              <EmptyState
                title="No active visitors on campus"
                description="Use Check In to register walk-in or scheduled visitors"
              />
            ) : (
              <SurfaceGroup>
                {filteredActive.map((v, idx, arr) => {
                  const validity = classifyPassValidity(v);
                  const subtitle = [
                    v.organization,
                    v.hostName ? `Host: ${v.hostName}` : null,
                    v.purpose,
                    `In ${new Date(v.checkedInAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
                  ]
                    .filter(Boolean)
                    .join(" • ");
                  return (
                    <ListRow
                      key={v.id}
                      title={`${v.visitorName}${v.visitorCount > 1 ? ` (${v.visitorCount})` : ""}`}
                      subtitle={subtitle}
                      leading={
                        <UserCheck
                          size={18}
                          color={validity === "EXPIRED" ? colors.warning : colors.success}
                          strokeWidth={ICON_STROKE_WIDTH}
                        />
                      }
                      trailing={
                        <StatusIndicator
                          label={validity === "EXPIRED" ? t("Pass Expired") : t("Pass Valid")}
                          tone={validity === "EXPIRED" ? "warning" : "success"}
                          showIcon={false}
                        />
                      }
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => setActivePass(v)}
                    />
                  );
                })}
              </SurfaceGroup>
            )
          ) : filteredHistory.length === 0 ? (
            <EmptyState
              title="No past visitor history"
              description="Checked-out visits remain archived here for audit traceability"
            />
          ) : (
            <SurfaceGroup>
              {filteredHistory.map((v, idx, arr) => (
                <ListRow
                  key={v.id}
                  title={v.visitorName}
                  subtitle={`${v.purpose}${v.hostName ? ` • Host: ${v.hostName}` : ""}${v.checkedOutAt ? ` • Out ${new Date(v.checkedOutAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`}
                  leading={<UserMinus size={18} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={<StatusIndicator label={v.status} tone="neutral" showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                  onPress={() => setActivePass(v)}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(checkoutTarget)}
        title={t("Confirm Checkout")}
        message={`Record physical campus departure and checkout for ${checkoutTarget?.visitorName ?? ""}?`}
        confirmLabel={t("Check Out")}
        busy={checkOutMut.isPending}
        onCancel={() => {
          if (!checkOutMut.isPending) setCheckoutTarget(null);
        }}
        onConfirm={() => {
          if (!checkoutTarget || checkOutMut.isPending) return;
          checkOutMut.mutate(checkoutTarget.id);
        }}
      />

      <BottomSheet
        visible={Boolean(activePass) && !checkoutTarget}
        title={activePass?.visitorName ?? t("Visitor Pass")}
        onClose={() => setActivePass(null)}
      >
        {activePass ? (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup style={{ alignItems: "center", padding: spacing.lg, gap: spacing.sm }}>
              <AppText variant="micro" tone="secondary">
                {bootstrap?.school.name ?? "School"}
              </AppText>
              <AppText variant="body" tone="secondary">
                {activePass.purpose}
                {activePass.hostName ? ` • Host: ${activePass.hostName}` : ""}
              </AppText>
              {activePass.passToken ? (
                <VerificationCode value={`VISITOR:${activePass.passToken}`} size={160} />
              ) : (
                <QrCode size={72} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
              )}
              <StatusIndicator
                label={
                  classifyPassValidity(activePass) === "ACTIVE"
                    ? t("Pass Valid")
                    : classifyPassValidity(activePass)
                }
                tone={classifyPassValidity(activePass) === "ACTIVE" ? "success" : "warning"}
              />
              <AppText variant="micro" tone="secondary">
                Opaque Pass Ref:{" "}
                {activePass.passToken ? activePass.passToken.slice(0, 12) : activePass.id.slice(0, 12)}
              </AppText>
              <AppText variant="micro" tone="secondary">
                Valid Until: {new Date(activePass.passExpiresAt).toLocaleString()}
              </AppText>
            </SurfaceGroup>
            <View style={{ gap: spacing.sm }}>
              {activePass.passToken ? (
                <AppButton
                  label={t("Share Pass")}
                  variant="outline"
                  icon={<ShieldCheck size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => void shareOpaquePass(activePass)}
                />
              ) : null}
              {activePass.status === "CHECKED_IN" && canUpdate ? (
                <AppButton
                  label={t("Check Out")}
                  variant="primary"
                  onPress={() =>
                    setCheckoutTarget({ id: activePass.id, visitorName: activePass.visitorName })
                  }
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
