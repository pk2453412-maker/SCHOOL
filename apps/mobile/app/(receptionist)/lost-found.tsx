import React, { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, CheckCircle2, PackageSearch, Plus } from "lucide-react-native";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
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
  FilterChip,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  hasReceptionPermission,
  invalidateReceptionist,
  type LostFoundRow,
  type ReceptionistDashboardPayload,
} from "@/features/receptionist/receptionist-api";
import { useReceptionistLocale } from "@/features/receptionist/receptionist-locale";
import { useAuthStore } from "@/stores/auth.store";

type ItemFilter = "ALL" | "FOUND" | "CLAIM_REQUESTED" | "RETURNED";

export default function ReceptionistLostFoundScreen() {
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

  const [filter, setFilter] = useState<ItemFilter>("ALL");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [storageLocation, setStorageLocation] = useState("");
  const [createErr, setCreateErr] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<LostFoundRow | null>(null);
  const [claimNotes, setClaimNotes] = useState("");
  const [decisionReason, setDecisionReason] = useState("");
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [confirmReturn, setConfirmReturn] = useState<"RETURN" | "REJECT" | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const lastCreateKey = useRef<{ sig: string; key: string } | null>(null);

  const dashQ = useQuery({
    queryKey: ["rec-dashboard", schoolId, branchId, epoch],
    enabled: Boolean(schoolId) && (canView || canCreate),
    queryFn: ({ signal }) =>
      mobileApi.get<ReceptionistDashboardPayload>(MOBILE_ENDPOINTS.dashboard("receptionist"), {
        signal,
      }),
  });

  const items = useMemo(() => dashQ.data?.lostFound ?? [], [dashQ.data?.lostFound]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "ALL" && item.status !== filter) return false;
      if (!q) return true;
      return (
        item.reference.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.storageLocation.toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  const createMut = useMutation({
    mutationFn: (payload: {
      branchId?: string | null;
      description: string;
      foundAt: string;
      storageLocation: string;
      idempotencyKey: string;
    }) => mobileApi.post("/api/v1/school/front-office/lost-found", payload),
    onSuccess: () => {
      lastCreateKey.current = null;
      invalidateReceptionist(queryClient);
      setCreateOpen(false);
      setDescription("");
      setStorageLocation("");
      setCreateErr(null);
      setNotice({ text: "Found property logged in secure desk register.", tone: "success" });
    },
    onError: (err) => setCreateErr(toConciseErrorMessage(err)),
  });

  const claimMut = useMutation({
    mutationFn: (vars: { id: string; claimNotes: string }) =>
      mobileApi.post(`/api/v1/school/front-office/lost-found/${encodeURIComponent(vars.id)}/claim`, {
        claimNotes: vars.claimNotes,
      }),
    onSuccess: () => {
      invalidateReceptionist(queryClient);
      setSelectedItem(null);
      setClaimNotes("");
      setActionErr(null);
      setNotice({ text: "Claim recorded for independent verification.", tone: "success" });
    },
    onError: (err) => setActionErr(toConciseErrorMessage(err)),
  });

  const decideMut = useMutation({
    mutationFn: (vars: { id: string; decision: "RETURN" | "REJECT"; reason: string }) =>
      mobileApi.patch(
        `/api/v1/school/front-office/lost-found/${encodeURIComponent(vars.id)}/decision`,
        {
          decision: vars.decision,
          reason: vars.reason,
        },
      ),
    onSuccess: (_res, vars) => {
      invalidateReceptionist(queryClient);
      setConfirmReturn(null);
      setSelectedItem(null);
      setDecisionReason("");
      setActionErr(null);
      setNotice({
        text:
          vars.decision === "RETURN"
            ? "Item handover verified and recorded."
            : "Claim rejected; item kept in storage.",
        tone: "success",
      });
    },
    onError: (err) => {
      setConfirmReturn(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  if (!canView && !canCreate) {
    return (
      <AppScreen header={<AppHeader title={t("Lost & Found")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const handleCreate = () => {
    if (description.trim().length < 5) {
      setCreateErr("Description must be at least 5 characters (omit sensitive personal IDs).");
      return;
    }
    if (storageLocation.trim().length < 2) {
      setCreateErr("Storage location is required.");
      return;
    }
    setCreateErr(null);
    const sig = JSON.stringify([description.trim(), storageLocation.trim()]);
    const idempotencyKey =
      lastCreateKey.current?.sig === sig
        ? lastCreateKey.current.key
        : createIdempotencyKey("lost-found");
    lastCreateKey.current = { sig, key: idempotencyKey };
    createMut.mutate({
      branchId: branchId === "ALL" ? undefined : branchId,
      description: description.trim(),
      foundAt: new Date().toISOString(),
      storageLocation: storageLocation.trim(),
      idempotencyKey,
    });
  };

  return (
    <AppScreen
      refreshing={dashQ.isRefetching}
      onRefresh={() => void dashQ.refetch()}
      header={
        <AppHeader
          title={t("Lost & Found")}
          showBack
          rightAction={
            canCreate ? (
              <IconButton
                accessibilityLabel={t("Record Found Item")}
                onPress={() => setCreateOpen(true)}
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search by reference, item or storage location"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {(["ALL", "FOUND", "CLAIM_REQUESTED", "RETURNED"] as const).map((status) => (
            <FilterChip
              key={status}
              label={status === "ALL" ? t("All") : status.replace(/_/g, " ")}
              selected={filter === status}
              onPress={() => setFilter(status)}
            />
          ))}
        </View>
      </ScrollView>

      {dashQ.isLoading && !dashQ.data ? (
        <ListSkeleton rows={4} />
      ) : dashQ.isError ? (
        <ApiQueryErrorState error={dashQ.error} onRetry={() => void dashQ.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No lost & found entries"
          description="Tap + to log found campus items into reception storage"
        />
      ) : (
        <SurfaceGroup>
          {filtered.map((item, idx, arr) => (
            <ListRow
              key={item.id}
              title={`${item.reference} • ${item.description}`}
              subtitle={`Stored at: ${item.storageLocation}${item.claimNotes ? ` • Claim: ${item.claimNotes}` : ""}`}
              leading={
                item.status === "RETURNED" ? (
                  <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                ) : item.status === "CLAIM_REQUESTED" ? (
                  <Archive size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />
                ) : (
                  <PackageSearch size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                )
              }
              trailing={
                <StatusIndicator
                  label={item.status.replace(/_/g, " ")}
                  tone={
                    item.status === "RETURNED"
                      ? "success"
                      : item.status === "CLAIM_REQUESTED"
                        ? "warning"
                        : "accent"
                  }
                  showIcon={false}
                />
              }
              showChevron={item.status !== "RETURNED"}
              showDivider={idx < arr.length - 1}
              onPress={
                item.status !== "RETURNED"
                  ? () => {
                      setSelectedItem(item);
                      setClaimNotes("");
                      setDecisionReason("");
                      setActionErr(null);
                    }
                  : undefined
              }
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={createOpen}
        title={t("Record Found Item")}
        onClose={() => setCreateOpen(false)}
      >
        <View style={{ gap: spacing.sm }}>
          <TextInputField
            label="Item Description (no private IDs)"
            required
            value={description}
            onChangeText={setDescription}
            placeholder="Blue water bottle with steel cap"
          />
          <TextInputField
            label={t("Storage Location")}
            required
            value={storageLocation}
            onChangeText={setStorageLocation}
            placeholder="Reception Locker B-04"
          />
          {createErr ? (
            <AppText variant="micro" color={colors.error}>
              {createErr}
            </AppText>
          ) : null}
          <AppButton
            label={t("Record Found Item")}
            loading={createMut.isPending}
            onPress={handleCreate}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(selectedItem) && !confirmReturn}
        title={selectedItem?.reference ?? t("Lost & Found")}
        onClose={() => setSelectedItem(null)}
      >
        {selectedItem ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">{selectedItem.description}</AppText>
            <AppText variant="micro" tone="secondary">
              Storage: {selectedItem.storageLocation} • Found{" "}
              {new Date(selectedItem.foundAt).toLocaleString()}
            </AppText>

            {selectedItem.status === "FOUND" && canCreate ? (
              <View style={{ gap: spacing.sm }}>
                <TextInputField
                  label="Claimant Verification Notes"
                  placeholder="Describe claimant ownership proof"
                  value={claimNotes}
                  onChangeText={setClaimNotes}
                  error={actionErr ?? undefined}
                />
                <AppButton
                  label={t("Claim Item")}
                  loading={claimMut.isPending}
                  onPress={() => {
                    if (claimNotes.trim().length < 3) {
                      setActionErr("Enter at least 3 characters of claim verification details.");
                      return;
                    }
                    setActionErr(null);
                    claimMut.mutate({ id: selectedItem.id, claimNotes: claimNotes.trim() });
                  }}
                />
              </View>
            ) : null}

            {selectedItem.status === "CLAIM_REQUESTED" && canUpdate ? (
              <View style={{ gap: spacing.sm }}>
                {selectedItem.claimNotes ? (
                  <AppText variant="body" tone="secondary">
                    Claim note: {selectedItem.claimNotes}
                  </AppText>
                ) : null}
                {selectedItem.canDecideByCurrentUser === false ? (
                  <AppText variant="micro" color={colors.error}>
                    Separation of duties: another staff member must verify and approve your recorded claim.
                  </AppText>
                ) : null}
                <TextInputField
                  label="Verification Reason"
                  placeholder="Reason for returning or rejecting claim"
                  value={decisionReason}
                  onChangeText={setDecisionReason}
                  error={actionErr ?? undefined}
                />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Reject Claim")}
                      variant="outline"
                      onPress={() => {
                        if (decisionReason.trim().length < 3) {
                          setActionErr("Enter reason (at least 3 characters).");
                          return;
                        }
                        setActionErr(null);
                        setConfirmReturn("REJECT");
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppButton
                      label={t("Verify & Return")}
                      variant="primary"
                      disabled={selectedItem.canDecideByCurrentUser === false}
                      onPress={() => {
                        if (decisionReason.trim().length < 3) {
                          setActionErr("Enter ownership verification reason (min 3 characters).");
                          return;
                        }
                        setActionErr(null);
                        setConfirmReturn("RETURN");
                      }}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmReturn && selectedItem)}
        title={confirmReturn === "RETURN" ? "Confirm Property Return" : "Reject Property Claim"}
        message={`Proceed to ${confirmReturn === "RETURN" ? "return" : "reject claim for"} "${selectedItem?.reference ?? ""}"?`}
        confirmLabel={confirmReturn === "RETURN" ? t("Verify & Return") : t("Reject Claim")}
        destructive={confirmReturn === "REJECT"}
        busy={decideMut.isPending}
        onCancel={() => setConfirmReturn(null)}
        onConfirm={() => {
          if (!selectedItem || !confirmReturn) return;
          decideMut.mutate({
            id: selectedItem.id,
            decision: confirmReturn,
            reason: decisionReason.trim(),
          });
        }}
      />
    </AppScreen>
  );
}
