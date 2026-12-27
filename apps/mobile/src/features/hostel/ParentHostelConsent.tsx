import { schoolDateTime } from "@arclivo/portal-core";
import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import type { GuardianHostelOverview } from "@arclivo/operations/hostel";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  ListRow,
  ListSkeleton,
  SectionHeader,
  SurfaceGroup,
  TextInputField,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

const endpoint = "/api/v1/school/self-service/parent/hostel/consent";

export function ParentHostelConsent({ studentId }: { studentId: string }) {
  const { language } = useAppLocale();
  const translate = (en: string, hi: string) => (language === "hi" ? hi : en);
  const zone = useAuthStore((s) => s.bootstrap?.school.timezone) ?? "Asia/Kolkata";
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const client = useQueryClient();
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const overview = useQuery({
    queryKey: ["parent-hostel-consent", studentId, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<GuardianHostelOverview>(buildQueryPath(endpoint, { studentId }), { signal }),
  });
  const save = useMutation({
    mutationFn: ({
      request,
      decision,
    }: {
      request: GuardianHostelOverview["requests"][number];
      decision: "APPROVE" | "DECLINE";
    }) =>
      mobileApi.post(endpoint, {
        studentId,
        id: request.id,
        decision,
        remarks: remarks[request.id]?.trim(),
        expectedDepartureAt: request.departureAt,
        expectedReturnBy: request.returnBy,
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["parent-transport-hostel", studentId] });
      await client.invalidateQueries({ queryKey: ["parent-hostel-consent", studentId, epoch] });
    },
  });
  if (overview.isLoading) return <ListSkeleton rows={2} />;
  if (overview.isError)
    return <ApiQueryErrorState error={overview.error} onRetry={() => void overview.refetch()} />;
  const requests =
    overview.data?.requests.filter(
      (request) =>
        request.status === "PENDING" &&
        !request.guardianAuthorizedAt &&
        new Date(request.returnBy) > new Date(),
    ) ?? [];
  return (
    <View style={{ gap: 12 }}>
      <SectionHeader title={translate("Hostel decisions and notices", "छात्रावास निर्णय और सूचनाएँ")} />
      {save.isError && (
        <AppText accessibilityRole="alert">{toConciseErrorMessage(save.error)}</AppText>
      )}
      {save.isSuccess && (
        <AppText accessibilityLiveRegion="polite">
          {translate("Your decision was recorded.", "आपका निर्णय दर्ज किया गया।")}
        </AppText>
      )}
      {!requests.length && (
        <AppText>
          {translate(
            "No requests awaiting your consent.",
            "आपकी सहमति के लिए कोई अनुरोध लंबित नहीं है।",
          )}
        </AppText>
      )}
      {requests.map((request) => (
        <SurfaceGroup key={request.id}>
          <View style={{ padding: 16, gap: 10 }}>
            <AppText variant="bodyMedium">{request.destination}</AppText>
            <AppText>{request.reason}</AppText>
            <AppText>
              {schoolDateTime(request.departureAt, zone, language)} →{" "}
              {schoolDateTime(request.returnBy, zone, language)}
            </AppText>
            <TextInputField
              label={translate("Decision remarks", "निर्णय टिप्पणी")}
              maxLength={400}
              value={remarks[request.id] ?? ""}
              onChangeText={(value) =>
                setRemarks((previous) => ({ ...previous, [request.id]: value }))
              }
            />
            <AppButton
              label={translate("Give consent", "सहमति दें")}
              disabled={save.isPending || (remarks[request.id]?.trim().length ?? 0) < 3}
              onPress={() => save.mutate({ request, decision: "APPROVE" })}
            />
            <AppButton
              label={translate("Decline", "अस्वीकार करें")}
              disabled={save.isPending || (remarks[request.id]?.trim().length ?? 0) < 3}
              onPress={() => save.mutate({ request, decision: "DECLINE" })}
            />
          </View>
        </SurfaceGroup>
      ))}
      {overview.data?.notices.map((notice) => (
        <SurfaceGroup key={notice.id}>
          <ListRow title={notice.title} subtitle={notice.payload.request?.description} />
        </SurfaceGroup>
      ))}
    </View>
  );
}
