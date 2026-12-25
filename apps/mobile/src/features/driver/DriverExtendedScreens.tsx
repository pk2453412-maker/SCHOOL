import React, { useMemo, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import { driverLostFoundSchema } from "@arclivo/operations/transport";
import { classifyDriverOfflineQueueState } from "@arclivo/operations/transport";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { EmptyState, ErrorState, ListSkeleton, TextInputField, useAppTheme } from "@/design-system";
import { mobileApi } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { toSyncRequestEnvelope, useOfflineQueueStore } from "@/stores/offline.store";
import { DriverShell } from "./DriverShell";
import { AppText, Badge, Button, Card } from "./DriverUiAdapters";
import {
  useAcknowledgeDriverSafetyMutation,
  useDriverLostFoundQuery,
  useDriverSafetyTrainingQuery,
  useDriverWorkspaceQuery,
  useReportDriverLostFoundMutation,
} from "./driver-api";
import { useDriverStrings } from "./driver-locale";
import { isDriverTripLocationActive } from "./driver-location-state";
import {
  TransportUploadAndPreview,
  type TransportUploadedAsset,
} from "@/features/transport-manager/TransportUploadAndPreview";

const LOST_FOUND_CATEGORIES = [
  "BOOK_STATIONERY",
  "UNIFORM_BAG",
  "BOTTLE_LUNCHBOX",
  "ID_CARD_KEYS",
  "ELECTRONICS",
  "OTHER",
] as const;

async function uploadDriverLostFoundFile(input: {
  bucket: string;
  fileName: string;
  mimeType: string;
  base64Data: string;
}): Promise<TransportUploadedAsset> {
  const res = await mobileApi.post<{
    asset?: TransportUploadedAsset;
    fileAssetId?: string;
    originalFilename?: string;
    mimeType?: string;
  }>(MOBILE_ENDPOINTS.driverFiles, {
    bucket: input.bucket,
    fileName: input.fileName,
    mimeType: input.mimeType,
    base64Data: input.base64Data,
  });
  if (res.asset) return res.asset;
  return {
    fileAssetId: res.fileAssetId ?? "",
    originalFilename: res.originalFilename ?? input.fileName,
    mimeType: res.mimeType ?? input.mimeType,
    bucket: input.bucket,
  };
}

export function DriverLostFoundScreen() {
  const { colors, radius, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data } = useDriverWorkspaceQuery();
  const activeTrip =
    data?.trips.find((t) => isDriverTripLocationActive(t.status, t.actualDepartAt)) ??
    data?.trips[0] ??
    null;
  const { data: lfData, isLoading, error, refetch } = useDriverLostFoundQuery();
  const reportMut = useReportDriverLostFoundMutation();

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<(typeof LOST_FOUND_CATEGORIES)[number]>("UNIFORM_BAG");
  const [seatOrArea, setSeatOrArea] = useState("");
  const [description, setDescription] = useState("");
  const [handedToDesk, setHandedToDesk] = useState(false);
  const [photoAssetId, setPhotoAssetId] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading) {
    return (
      <DriverShell activeTab="more" title={strings.more.lostFound} showBack data={data}>
        <ListSkeleton rows={3} />
      </DriverShell>
    );
  }
  if (error) {
    return (
      <DriverShell activeTab="more" title={strings.more.lostFound} showBack data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load Lost & Found register."}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );
  }

  const submitItem = async () => {
    if (!activeTrip) {
      setMsg("An assigned trip is required to log a Lost & Found item.");
      return;
    }
    const parsed = driverLostFoundSchema.safeParse({
      tripId: activeTrip.id,
      itemName: itemName.trim(),
      category,
      seatOrArea: seatOrArea.trim() || undefined,
      description: description.trim(),
      photoFileAssetId: photoAssetId,
      handedToDesk,
      idempotencyKey: `lf_${Date.now()}`,
    });
    if (!parsed.success) {
      setMsg(parsed.error.issues[0]?.message ?? "Enter item name and description (3+ chars).");
      return;
    }
    try {
      await reportMut.mutateAsync({
        tripId: activeTrip.id,
        itemName: itemName.trim(),
        category,
        seatOrArea: seatOrArea.trim() || undefined,
        description: description.trim(),
        photoFileAssetId: photoAssetId,
        handedToDesk,
      });
      setMsg("Found item recorded and transport desk notified.");
      setItemName("");
      setSeatOrArea("");
      setDescription("");
      setPhotoAssetId(null);
      setPhotoName(null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to save Lost & Found item.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.lostFound} showBack data={data}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}

      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          {strings.more.logLostFoundItem}
        </AppText>
        <TextInputField
          label="Item Name"
          value={itemName}
          onChangeText={setItemName}
          placeholder="Water bottle, school bag, ID card..."
        />
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.xs,
            marginVertical: spacing.xs,
          }}
        >
          {LOST_FOUND_CATEGORIES.map((cat) => (
            <Pressable
              key={cat}
              onPress={() => setCategory(cat)}
              style={{
                paddingHorizontal: spacing.sm,
                paddingVertical: 5,
                borderRadius: radius.pill,
                backgroundColor: category === cat ? colors.accent : colors.surfaceMuted,
              }}
            >
              <AppText
                variant="labelSmall"
                color={category === cat ? "#FFFFFF" : colors.textPrimary}
              >
                {cat.replaceAll("_", " ")}
              </AppText>
            </Pressable>
          ))}
        </View>
        <TextInputField
          label="Seat / Bus Area (optional)"
          value={seatOrArea}
          onChangeText={setSeatOrArea}
          placeholder="Row 4 left seat, overhead rack..."
        />
        <TextInputField
          label="Condition & Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Blue backpack with name tag..."
        />
        <View style={{ marginVertical: spacing.xs }}>
          <TransportUploadAndPreview
            bucket="incidents"
            label="Item Photo (optional)"
            currentFileAssetId={photoAssetId}
            currentFilename={photoName}
            uploadFileHandler={uploadDriverLostFoundFile}
            onUploaded={(asset) => {
              setPhotoAssetId(asset.fileAssetId);
              setPhotoName(asset.originalFilename);
            }}
          />
        </View>
        <Pressable
          onPress={() => setHandedToDesk(!handedToDesk)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.xs,
            marginBottom: spacing.sm,
          }}
        >
          <Badge
            label={handedToDesk ? "HANDED OVER" : "ON BUS"}
            tone={handedToDesk ? "success" : "warning"}
          />
          <AppText variant="bodySmall">Handed over to Transport Desk / Reception</AppText>
        </Pressable>
        <Button
          label={strings.common.submit}
          size="lg"
          variant="primary"
          loading={reportMut.isPending}
          disabled={!activeTrip}
          onPress={() => void submitItem()}
        />
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Recent Found Items ({lfData?.items.length ?? 0})
        </AppText>
        {(lfData?.items.length ?? 0) === 0 ? (
          <EmptyState
            title="No items logged"
            description="Found items recorded after bus sweeps appear here."
          />
        ) : (
          lfData?.items.map((item) => (
            <View
              key={item.id}
              style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <AppText variant="bodyMedium" weight="700">
                  {String(item.payload.itemName ?? "Item")}
                </AppText>
                <Badge
                  label={String(item.payload.status ?? "FOUND")}
                  tone={item.payload.status === "HANDED_TO_DESK" ? "success" : "warning"}
                />
              </View>
              <AppText variant="bodySmall" color={colors.textSecondary}>
                {String(item.payload.description ?? "")}
                {item.payload.seatOrArea ? ` • ${String(item.payload.seatOrArea)}` : ""}
              </AppText>
              <AppText variant="labelSmall" color={colors.textMuted}>
                {new Date(item.recordedAt).toLocaleString()}
              </AppText>
            </View>
          ))
        )}
      </Card>
    </DriverShell>
  );
}

export function DriverSafetyScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data: ws } = useDriverWorkspaceQuery();
  const { data, isLoading, error, refetch } = useDriverSafetyTrainingQuery();
  const ackMut = useAcknowledgeDriverSafetyMutation();
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  if (isLoading) {
    return (
      <DriverShell activeTab="more" title={strings.more.safetyTraining} showBack data={ws}>
        <ListSkeleton rows={4} />
      </DriverShell>
    );
  }
  if (error || !data) {
    return (
      <DriverShell activeTab="more" title={strings.more.safetyTraining} showBack data={ws}>
        <ErrorState
          message={error instanceof Error ? error.message : "Unable to load safety training."}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );
  }

  const toggleRule = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const acknowledgeAll = async () => {
    const selected = checkedIds.length > 0 ? checkedIds : data.guidelines.map((g) => g.id);
    try {
      await ackMut.mutateAsync({
        guidelineVersion: data.guidelines[0]?.version ?? "2026.1",
        acknowledgedRuleIds: selected,
      });
      setMsg("Safety & SOP training acknowledgement recorded.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to save acknowledgement.");
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.safetyTraining} showBack data={ws}>
      {msg ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {msg}
          </AppText>
        </Card>
      ) : null}

      <Card variant="elevated">
        <View
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
        >
          <AppText variant="titleMedium" weight="700">
            Compliance Status
          </AppText>
          <Badge
            label={data.verification?.trainingCompleted ? "COMPLETED" : "REVIEW DUE"}
            tone={data.verification?.trainingCompleted ? "success" : "warning"}
          />
        </View>
        <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
          Medical Fitness: {data.verification?.medicalFitnessStatus ?? "PENDING"}
          {data.verification?.trainingCompletedAt
            ? ` • Last Completed: ${data.verification.trainingCompletedAt.slice(0, 10)}`
            : ""}
        </AppText>
      </Card>

      <View style={{ gap: spacing.sm }}>
        {data.guidelines.map((rule) => {
          const isChecked = checkedIds.includes(rule.id);
          return (
            <Pressable key={rule.id} onPress={() => toggleRule(rule.id)}>
              <Card variant={isChecked ? "elevated" : "outlined"}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: spacing.sm,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyMedium" weight="600">
                      {language === "hi" ? rule.titleHi : rule.titleEn}
                    </AppText>
                    <AppText variant="labelSmall" color={colors.textMuted}>
                      SOP {rule.version} • {rule.id}
                    </AppText>
                  </View>
                  <Badge
                    label={isChecked ? "READ" : "TAP"}
                    tone={isChecked ? "success" : "neutral"}
                  />
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <Button
        label="Acknowledge Safety Guidelines"
        size="lg"
        variant="primary"
        loading={ackMut.isPending}
        onPress={() => void acknowledgeAll()}
      />
    </DriverShell>
  );
}

export function DriverOfflineQueueScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data } = useDriverWorkspaceQuery();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const allOperations = useOfflineQueueStore((s) => s.operations);
  const lastSuccessfulSyncAt = useOfflineQueueStore((s) => s.lastSuccessfulSyncAt);
  const cancelOperation = useOfflineQueueStore((s) => s.cancelOperation);
  const requeueOperation = useOfflineQueueStore((s) => s.requeueOperation);
  const applySyncOutcomes = useOfflineQueueStore((s) => s.applySyncOutcomes);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const queued = useMemo(
    () => allOperations.filter((op) => !schoolId || op.schoolId === schoolId),
    [allOperations, schoolId],
  );

  const handleSyncNow = async () => {
    const syncable = queued.filter(
      (op) =>
        op.status === "PENDING_SYNC" || op.status === "LOCAL_DRAFT" || op.status === "REJECTED",
    );
    if (syncable.length === 0) {
      setFeedback("No pending queued operations to sync.");
      return;
    }
    setSyncing(true);
    setFeedback(null);
    try {
      const result = await mobileApi.post<{
        outcomes?: Array<{
          localOperationId: string;
          status: "SYNCED" | "CONFLICT" | "REJECTED";
          serverVersion?: number;
          conflictReason?: string;
          rejectedReason?: string;
          syncedAt?: string;
        }>;
      }>(MOBILE_ENDPOINTS.mobileSync, {
        operations: syncable.map((op) => toSyncRequestEnvelope(op)),
      });
      const outcomes = result.outcomes ?? [];
      if (outcomes.length > 0) {
        applySyncOutcomes(outcomes);
      }
      const syncedCount = outcomes.filter((o) => o.status === "SYNCED").length;
      const conflictCount = outcomes.filter((o) => o.status === "CONFLICT").length;
      setFeedback(`Sync complete: ${syncedCount} synced, ${conflictCount} conflict(s).`);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Unable to reach server for offline sync.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <DriverShell activeTab="more" title={strings.more.offlineQueue} showBack data={data}>
      {feedback ? (
        <Card variant="subtle">
          <AppText variant="bodySmall" color={colors.accent}>
            {feedback}
          </AppText>
        </Card>
      ) : null}

      <Card variant="elevated">
        <View
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
        >
          <View>
            <AppText variant="titleMedium" weight="700">
              Pending & Conflicted Operations ({queued.length})
            </AppText>
            <AppText variant="bodySmall" color={colors.textMuted}>
              Last Sync:{" "}
              {lastSuccessfulSyncAt
                ? new Date(lastSuccessfulSyncAt).toLocaleString()
                : "Not yet run"}
            </AppText>
          </View>
        </View>
        <View style={{ marginTop: spacing.sm }}>
          <Button
            label="Sync Pending Operations Now"
            size="lg"
            variant="primary"
            loading={syncing}
            disabled={queued.length === 0}
            onPress={() => void handleSyncNow()}
          />
        </View>
      </Card>

      {queued.length === 0 ? (
        <EmptyState
          title="All driver actions synchronized"
          description="Offline trip stops, inspections, fuel logs, and student scans will appear here when queued."
        />
      ) : (
        queued.map((op) => {
          const state = classifyDriverOfflineQueueState({
            syncState:
              op.status === "CONFLICT"
                ? "CONFLICT"
                : op.status === "REJECTED"
                  ? "FAILED"
                  : op.status === "SYNCED"
                    ? "SYNCED"
                    : "QUEUED",
            isOnline: true,
          });
          return (
            <Card key={op.localOperationId} variant="outlined">
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <AppText variant="titleSmall" weight="700">
                  {op.operationType}
                </AppText>
                <Badge
                  label={state}
                  tone={
                    state === "REQUIRES_REVIEW" || state === "SYNC_FAILED" ? "error" : "warning"
                  }
                />
              </View>
              <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
                {op.lastError ?? `Created ${new Date(op.clientCreatedAt).toLocaleTimeString()}`}
              </AppText>
              <View style={{ flexDirection: "row", gap: spacing.xs, marginTop: spacing.xs }}>
                <Button
                  label="Retry"
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    requeueOperation(op.localOperationId);
                    void handleSyncNow();
                  }}
                />
                <Button
                  label="Discard"
                  size="sm"
                  variant="outline"
                  onPress={() => cancelOperation(op.localOperationId)}
                />
              </View>
            </Card>
          );
        })
      )}
    </DriverShell>
  );
}

export function DriverSupportScreen() {
  const { colors, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data } = useDriverWorkspaceQuery();

  const faqs = [
    {
      q: "Why are attendance buttons disabled?",
      a: "Toggle 'Vehicle Parked Safely' while stopped (<= 5 km/h). Driving safety lock blocks manual taps when moving.",
    },
    {
      q: "What if a guardian is not at the drop stop?",
      a: "Do NOT drop the student. Tap 'Report Exception / Hold', wait for dispatch decision, or return student to campus desk.",
    },
    {
      q: "What happens if network drops on route?",
      a: "Stop arrivals, checklists, and student actions queue locally and sync automatically via Offline Sync Queue.",
    },
  ];

  return (
    <DriverShell activeTab="more" title={strings.more.helpSupport} showBack data={data}>
      <Card variant="elevated">
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          Transport Help & Dispatch Desk
        </AppText>
        {(data?.schoolContacts ?? []).length === 0 ? (
          <AppText variant="bodySmall" color={colors.textMuted}>
            Contact your school Transport Manager or Reception for live dispatch assistance.
          </AppText>
        ) : (
          data?.schoolContacts?.map((c, idx) => (
            <View
              key={idx}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingVertical: 6,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <View>
                <AppText variant="bodyMedium" weight="600">
                  {c.displayName}
                </AppText>
                <AppText variant="labelSmall" color={colors.textMuted}>
                  {c.roleLabel}
                </AppText>
              </View>
              {c.phone ? (
                <Button
                  label={strings.common.call}
                  size="sm"
                  variant="primary"
                  onPress={() => void Linking.openURL(`tel:${c.phone}`)}
                />
              ) : null}
            </View>
          ))
        )}
        <View style={{ flexDirection: "row", gap: spacing.xs, marginTop: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              label="Quick Message"
              size="sm"
              variant="secondary"
              onPress={() => router.push("/(roles)/driver-communication" as never)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Report Problem"
              size="sm"
              variant="outline"
              onPress={() => router.push("/(roles)/driver-incidents" as never)}
            />
          </View>
        </View>
      </Card>

      <Card variant="outlined">
        <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
          Driver Operations FAQ
        </AppText>
        {faqs.map((faq) => (
          <View
            key={faq.q}
            style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}
          >
            <AppText variant="bodySmall" weight="700">
              {faq.q}
            </AppText>
            <AppText variant="bodySmall" color={colors.textSecondary}>
              {faq.a}
            </AppText>
          </View>
        ))}
      </Card>
    </DriverShell>
  );
}
