import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, CreditCard, FileText } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface IdCardRow {
  id: string;
  cardNumber?: string;
  studentName?: string;
  admissionNumber?: string;
  status?: string;
  issuedAt?: string;
}

interface CertRow {
  id: string;
  certificateNumber?: string;
  certificateType?: string;
  studentName?: string;
  status?: string;
}

export default function LeadershipDocumentsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const { portalBaseUrl } = getMobilePublicEnvironment();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canHrDocs =
    perms.has("hr.view") || perms.has("hr.reports.view") || perms.has("employees.manage");
  const caps = useMobileCapabilities();

  const [tab, setTab] = useState<"ID_CARDS" | "CERTIFICATES">("ID_CARDS");
  const [revokeCard, setRevokeCard] = useState<IdCardRow | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const idCardsQ = useQuery({
    queryKey: ["leadership-id-cards", schoolId, epoch],
    queryFn: () => mobileApi.get<{ cards?: IdCardRow[] }>("/api/v1/school/students/id-cards"),
    enabled: caps.canGenerateDocuments && tab === "ID_CARDS",
  });

  const certsQ = useQuery({
    queryKey: ["leadership-certificates", schoolId, epoch],
    queryFn: () =>
      mobileApi.get<{ certificates?: CertRow[] }>("/api/v1/school/students/certificates"),
    enabled: caps.canGenerateDocuments && tab === "CERTIFICATES",
  });

  const certActionM = useMutation({
    mutationFn: ({ certificateId, action }: { certificateId: string; action: "APPROVE" | "ISSUE" }) =>
      mobileApi.post("/api/v1/school/students/certificates", { certificateId, action }),
    onSuccess: () => {
      setNotice({ text: "Certificate status updated.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-certificates"] });
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Certificate update failed.")), tone: "error" });
    },
  });

  const revokeM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/students/id-cards", {
        action: "REVOKE",
        cardId: revokeCard!.id,
        reason: revokeReason.trim(),
      }),
    onSuccess: () => {
      setRevokeCard(null);
      setRevokeReason("");
      setNotice({ text: "ID card revoked.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-id-cards"] });
    },
    onError: (err) => {
      setRevokeCard(null);
      setNotice({ text: t(toConciseErrorMessage(err, "Revoke failed.")), tone: "error" });
    },
  });

  if (!caps.canGenerateDocuments) {
    return (
      <AppScreen header={<AppHeader title={t("Documents")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const cards = idCardsQ.data?.cards ?? [];
  const certs = certsQ.data?.certificates ?? [];

  return (
    <AppScreen
      refreshing={tab === "ID_CARDS" ? idCardsQ.isRefetching : certsQ.isRefetching}
      onRefresh={() => (tab === "ID_CARDS" ? void idCardsQ.refetch() : void certsQ.refetch())}
      header={<AppHeader title={t("Student ID Cards & Certificates")} showBack />}
    >
      <View style={{ gap: spacing.sm }}>
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "ID_CARDS", label: "ID Cards" },
            { value: "CERTIFICATES", label: "Certificates" },
          ]}
        />

        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          {caps.canViewStudents ? (
            <View style={{ flex: 1 }}>
              <AppButton
                label="Pick Student"
                compact
                variant="outline"
                onPress={() =>
                  router.push(
                    (caps.isPrincipalProfile ? "/(principal)/people" : "/(admin)/people") as never,
                  )
                }
              />
            </View>
          ) : null}
          {canHrDocs ? (
            <View style={{ flex: 1 }}>
              <AppButton
                label="Staff ID / Certs"
                compact
                variant="outline"
                icon={<Briefcase size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => router.push("/(hr)/documents" as never)}
              />
            </View>
          ) : null}
        </View>
      </View>

      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {tab === "ID_CARDS" ? (
        idCardsQ.isLoading ? (
          <DirectorySkeleton rows={5} />
        ) : idCardsQ.isError ? (
          <ApiQueryErrorState
            error={idCardsQ.error}
            onRetry={() => void idCardsQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : cards.length === 0 ? (
          <EmptyState
            title="No ID cards generated yet"
            actionLabel="Select Student"
            onAction={() =>
              router.push(
                (caps.isPrincipalProfile ? "/(principal)/people" : "/(admin)/people") as never,
              )
            }
          />
        ) : (
          <SurfaceGroup>
            {cards.map((c, idx) => (
              <ListRow
                key={c.id}
                title={c.studentName ?? c.cardNumber ?? "Student ID Card"}
                subtitle={[c.admissionNumber, c.cardNumber].filter(Boolean).join(" • ")}
                leading={<CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  c.status === "ACTIVE" || c.status === "ISSUED" ? (
                    <AppButton
                      label="Revoke"
                      compact
                      variant="outline"
                      onPress={() => {
                        setRevokeReason("");
                        setRevokeCard(c);
                      }}
                    />
                  ) : (
                    <StatusIndicator label={c.status ?? "REVOKED"} tone="neutral" />
                  )
                }
                showDivider={idx < cards.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : certsQ.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : certsQ.isError ? (
        <ApiQueryErrorState
          error={certsQ.error}
          onRetry={() => void certsQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : certs.length === 0 ? (
        <EmptyState
          title="No student certificates queued"
          actionLabel="Select Student"
          onAction={() =>
            router.push(
              (caps.isPrincipalProfile ? "/(principal)/people" : "/(admin)/people") as never,
            )
          }
        />
      ) : (
        <SurfaceGroup>
          {certs.map((cert, idx) => (
            <ListRow
              key={cert.id}
              title={cert.studentName ?? cert.certificateType ?? "Certificate"}
              subtitle={[cert.certificateType, cert.certificateNumber].filter(Boolean).join(" • ")}
              leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              trailing={
                cert.status === "DRAFT" || cert.status === "PENDING_APPROVAL" ? (
                  <AppButton
                    label={t("Approve")}
                    compact
                    disabled={certActionM.isPending}
                    onPress={() => certActionM.mutate({ certificateId: cert.id, action: "APPROVE" })}
                  />
                ) : cert.status === "APPROVED" ? (
                  <AppButton
                    label="Issue"
                    compact
                    disabled={certActionM.isPending}
                    onPress={() => certActionM.mutate({ certificateId: cert.id, action: "ISSUE" })}
                  />
                ) : (
                  <StatusIndicator label={cert.status ?? "ISSUED"} tone="success" />
                )
              }
              showDivider={idx < certs.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet
        visible={Boolean(revokeCard)}
        title="Revoke Student ID Card"
        onClose={() => setRevokeCard(null)}
      >
        <View style={{ gap: spacing.md }}>
          <TextInputField
            label="Reason *"
            value={revokeReason}
            onChangeText={setRevokeReason}
            placeholder="e.g. Lost card / reissued"
          />
          <AppButton
            label={t("Confirm")}
            variant="danger"
            loading={revokeM.isPending}
            disabled={revokeM.isPending || revokeReason.trim().length < 3}
            onPress={() => revokeM.mutate()}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
