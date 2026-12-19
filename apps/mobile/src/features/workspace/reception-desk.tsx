import React, { useRef, useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  ConfirmationDialog,
  EmptyState,
  ListRow,
  ListSkeleton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type Visitor = {
  id: string;
  visitorName: string;
  purpose: string;
  status: string;
};

type CheckInRequest = {
  visitorName: string;
  purpose: string;
  visitorCount: number;
  idempotencyKey: string;
};

export function ReceptionDesk() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const queryClient = useQueryClient();
  const permissions = new Set(bootstrap?.capabilities.permissions);
  const canView = permissions.has("visitors.view");
  const canCreate = permissions.has("visitors.create");
  const canUpdate = permissions.has("visitors.update");
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [partySize, setPartySize] = useState("1");
  const [departing, setDeparting] = useState<Visitor | null>(null);
  const lastCheckIn = useRef<CheckInRequest | null>(null);
  const queryKey = ["ops-reception", bootstrap?.school.id, bootstrap?.branch.currentBranch?.id, epoch];
  const visitors = useQuery({
    queryKey,
    queryFn: ({ signal }) => mobileApi.get<{ visitors: Visitor[] }>(
      "/api/v1/school/front-office?limit=50", { signal },
    ),
    enabled: canView,
  });
  const checkIn = useMutation({
    mutationFn: (input: CheckInRequest) => mobileApi.post("/api/v1/school/front-office/visitors", input),
    onSuccess: async () => {
      lastCheckIn.current = null;
      setName("");
      setPurpose("");
      setPartySize("1");
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const checkOut = useMutation({
    mutationFn: (visitorId: string) => mobileApi.patch(
      `/api/v1/school/front-office/visitors/${encodeURIComponent(visitorId)}/checkout`,
      { idempotencyKey: createIdempotencyKey("visitor-out") },
    ),
    onSuccess: async () => {
      setDeparting(null);
      await queryClient.invalidateQueries({ queryKey });
    },
  });
  const visitorName = name.trim();
  const visitPurpose = purpose.trim();
  const visitorCount = Number(partySize);
  const valid = visitorName.length >= 2 && visitPurpose.length >= 3 &&
    /^\d+$/.test(partySize) && visitorCount >= 1 && visitorCount <= 20;

  return (
    <View style={{ gap: spacing.md }}>
      {canCreate ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Visitor check-in")} />
          <TextInputField label={t("Visitor name")} value={name} onChangeText={setName} maxLength={120} />
          <TextInputField label={t("Purpose")} value={purpose} onChangeText={setPurpose} maxLength={300} />
          <TextInputField label={t("Visitor count (1–20)")} value={partySize} onChangeText={setPartySize} keyboardType="number-pad" maxLength={2} />
          <AppButton
            label={t("Check in")}
            disabled={!valid}
            loading={checkIn.isPending}
            onPress={() => {
              if (!valid || checkIn.isPending) return;
              const prior = lastCheckIn.current;
              const same = prior?.visitorName === visitorName && prior.purpose === visitPurpose &&
                prior.visitorCount === visitorCount;
              const input = same ? prior : {
                visitorName, purpose: visitPurpose, visitorCount, idempotencyKey: createIdempotencyKey("visitor-in"),
              };
              lastCheckIn.current = input;
              checkIn.mutate(input);
            }}
          />
          {checkIn.isError ? <ApiQueryErrorState error={checkIn.error} /> : null}
        </View>
      ) : null}

      {canView ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Visitors")} />
          {visitors.isLoading ? <ListSkeleton rows={3} /> : visitors.isError ? (
            <ApiQueryErrorState error={visitors.error} onRetry={() => void visitors.refetch()} />
          ) : !visitors.data?.visitors.length ? (
            <EmptyState title={t("No visitors recorded")} />
          ) : (
            <SurfaceGroup>
              {visitors.data.visitors.map((visitor, index, rows) => {
                const checkedIn = visitor.status === "CHECKED_IN";
                return (
                  <ListRow
                    key={visitor.id}
                    title={visitor.visitorName}
                    subtitle={visitor.purpose}
                    trailing={<StatusIndicator label={t(checkedIn ? "Checked in" : "Visitor checked out")} tone={checkedIn ? "success" : "neutral"} />}
                    showChevron={checkedIn && canUpdate}
                    showDivider={index < rows.length - 1}
                    onPress={checkedIn && canUpdate ? () => { checkOut.reset(); setDeparting(visitor); } : undefined}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      ) : null}
      <ConfirmationDialog
        visible={Boolean(departing)}
        title={t("Check out visitor")}
        message={departing?.visitorName ?? ""}
        confirmLabel={t("Check out")}
        busy={checkOut.isPending}
        onCancel={() => {
          if (!checkOut.isPending) setDeparting(null);
        }}
        onConfirm={() => {
          if (!canUpdate || !departing || checkOut.isPending) return;
          checkOut.mutate(departing.id, { onError: () => setDeparting(null) });
        }}
      />
      {checkOut.isError ? <ApiQueryErrorState error={checkOut.error} /> : null}
    </View>
  );
}
