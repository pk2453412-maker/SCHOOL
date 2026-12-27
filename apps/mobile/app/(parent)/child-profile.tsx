import { correctionFields, profileCorrection } from "@arclivo/portal-core";
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  Avatar,
  BottomSheet,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentChildProfile, useSwitchParentChild } from "@/features/parent/parent-queries";
import { useAuthorizedBinaryUri } from "@/features/student/student-storage";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentChildProfileScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [targetType, setTargetType] = useState<"STUDENT" | "GUARDIAN">("STUDENT");
  const [fieldName, setFieldName] = useState("");
  const [customField, setCustomField] = useState("");
  const [requestedValue, setRequestedValue] = useState("");
  const [reason, setReason] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const profileQ = useParentChildProfile(activeChild?.id, sessionId);
  const data = profileQ.data;
  const photoUri = useAuthorizedBinaryUri(data?.student.photoUrl, Boolean(data?.student.photoUrl));

  const requestMutation = useMutation({
    mutationFn: () => {
      if (!data || data.student.id !== activeChild?.id)
        throw new Error(t("Please select the child again."));
      return mobileApi.post(
        MOBILE_ENDPOINTS.studentRequests,
        profileCorrection(
          data,
          targetType,
          fieldName === "other" ? customField : fieldName,
          requestedValue,
          reason,
        ),
      );
    },
    onSuccess: () => {
      setCorrectionOpen(false);
      setFieldName("");
      setCustomField("");
      setRequestedValue("");
      setReason("");
      setFormErr(null);
      setToast(t("Profile correction request submitted for school review."));
      void qc.invalidateQueries({ queryKey: ["service-requests"] });
    },
    onError: (err) => setFormErr(toConciseErrorMessage(err)),
  });

  return (
    <AppScreen
      refreshing={profileQ.isRefetching}
      onRefresh={activeChild ? () => void profileQ.refetch() : undefined}
      header={<ScreenHeader title={t("Child Profile")} subtitle={activeChild?.fullName} showBack />}
    >
      {toast ? <Toast message={toast} tone="success" /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => {
          setSessionId(null);
          void switchChild(id);
        }}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : profileQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : profileQ.isError ? (
        <ApiQueryErrorState error={profileQ.error} onRetry={() => void profileQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <Avatar name={data.student.name} uri={photoUri} size={56} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AppText variant="rowTitle" numberOfLines={1}>
                  {data.student.name}
                </AppText>
                <AppText variant="meta" tone="secondary" tabular>
                  {t("Admission No.")}: {data.student.admissionNumber}
                </AppText>
                <AppText variant="meta" tone="secondary">
                  {[
                    data.student.className,
                    data.student.sectionName,
                    data.student.rollNumber ? `${t("Roll")} ${data.student.rollNumber}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </AppText>
              </View>
            </View>
          </SurfaceGroup>

          {data.availableSessions.length > 1 ? (
            <SelectInput
              label={t("Academic Session")}
              value={data.student.academicSessionId ?? ""}
              options={data.availableSessions.map((s) => ({
                label: s.isCurrent ? `${s.name} (${t("Current")})` : s.name,
                value: s.id,
              }))}
              onSelect={(v) => setSessionId(v)}
            />
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Academic Enrollment")} />
            <SurfaceGroup>
              <ListRow
                title={t("School")}
                trailing={<AppText variant="meta">{data.school.name}</AppText>}
              />
              <ListRow
                title={t("Branch")}
                trailing={<AppText variant="meta">{data.student.branchName ?? "—"}</AppText>}
              />
              <ListRow
                title={t("Academic Session")}
                trailing={
                  <AppText variant="meta">{data.student.academicSessionName ?? "—"}</AppText>
                }
              />
              <ListRow
                title={t("Class & Section")}
                trailing={
                  <AppText variant="meta">
                    {[data.student.className, data.student.sectionName]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </AppText>
                }
              />
              <ListRow
                title={t("Class Teacher")}
                subtitle={data.student.classTeacher?.officialEmail ?? undefined}
                trailing={
                  <AppText variant="meta">
                    {data.student.classTeacher?.name ?? t("Not assigned")}
                  </AppText>
                }
                showDivider={false}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Guardian & Permissions")} />
            <SurfaceGroup>
              <ListRow
                title={t("Guardian")}
                trailing={<AppText variant="meta">{data.guardian.fullName}</AppText>}
              />
              <ListRow
                title={t("Relationship")}
                trailing={
                  <StatusIndicator
                    label={data.relationship.relationshipType.replace(/_/g, " ")}
                    tone={data.relationship.isPrimaryContact ? "accent" : "neutral"}
                    showIcon={false}
                  />
                }
              />
              <ListRow
                title={t("Phone")}
                trailing={
                  <AppText variant="meta" tabular>
                    {data.guardian.phone ?? "—"}
                  </AppText>
                }
              />
              <ListRow
                title={t("Email")}
                trailing={<AppText variant="meta">{data.guardian.email ?? "—"}</AppText>}
              />
              <ListRow
                title={t("Record Permissions")}
                subtitle={[
                  data.relationship.canAccessAcademics ? t("Academics") : null,
                  data.relationship.canAccessAttendance ? t("Attendance") : null,
                  data.relationship.canAccessFees ? t("Fees") : null,
                  data.relationship.canAccessDocuments ? t("Documents") : null,
                  data.relationship.canReceiveNotifications ? t("Notices") : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                showDivider={false}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <PrimaryButton
              label={t("Request Profile Correction")}
              onPress={() => {
                setFormErr(null);
                setCorrectionOpen(true);
              }}
            />
            <SurfaceGroup>
              <ListRow
                title={t("View All Submitted Requests")}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/requests")}
              />
            </SurfaceGroup>
          </View>
        </View>
      ) : null}

      <BottomSheet
        visible={correctionOpen}
        title={t("Request Profile Correction")}
        onClose={() => setCorrectionOpen(false)}
      >
        <SelectInput
          label={t("Record Type")}
          value={targetType}
          options={[
            { label: t("Student Profile"), value: "STUDENT" },
            { label: t("Guardian Contact Details"), value: "GUARDIAN" },
          ]}
          onSelect={(val) => {
            setTargetType(val as "STUDENT" | "GUARDIAN");
            setFieldName("");
            setCustomField("");
            setRequestedValue("");
            setReason("");
            setFormErr(null);
          }}
        />
        <SelectInput
          label={t("Field to Correct")}
          value={fieldName}
          options={[
            ...correctionFields[targetType].map((f) => ({ ...f, label: t(f.label) })),
            { value: "other", label: t("Other") },
          ]}
          onSelect={(v) => {
            setFieldName(v);
            setRequestedValue("");
            setCustomField("");
          }}
        />
        {fieldName === "other" ? (
          <TextInputField
            label={t("Field name")}
            value={customField}
            required
            onChangeText={setCustomField}
          />
        ) : null}
        <TextInputField
          label={t("Requested Value")}
          required
          value={requestedValue}
          onChangeText={setRequestedValue}
          placeholder={t("Enter the accurate official value")}
        />
        <TextInputField
          label={t("Reason / Notes")}
          required
          maxLength={500}
          value={reason}
          onChangeText={setReason}
          placeholder={t("Briefly explain the correction")}
          multiline
          numberOfLines={3}
        />
        {formErr ? (
          <AppText variant="micro" tone="error">
            {formErr}
          </AppText>
        ) : null}
        <PrimaryButton
          label={requestMutation.isPending ? t("Submitting...") : t("Submit Request")}
          loading={requestMutation.isPending}
          disabled={
            !data ||
            !fieldName.trim() ||
            (fieldName === "other" && !customField.trim()) ||
            !requestedValue.trim() ||
            reason.trim().length < 3 ||
            requestMutation.isPending
          }
          onPress={() => requestMutation.mutate()}
        />
      </BottomSheet>
    </AppScreen>
  );
}
