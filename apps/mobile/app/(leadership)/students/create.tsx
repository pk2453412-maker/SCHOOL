import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppHeader,
  TextInputField,
  AppScreen,
  AppText,
  FilterChip,
  ListRow,
  PermissionDeniedState,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ClassOption {
  id: string;
  name: string;
  branch_id?: string;
}

export default function StudentAdmissionWizardScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();

  const defaultBranchId =
    bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches[0]?.id ?? "";
  const defaultSessionId =
    bootstrap?.academicSession.currentSession?.id ??
    bootstrap?.academicSession.availableSessions[0]?.id ??
    "";

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"FEMALE" | "MALE" | "UNSPECIFIED">("UNSPECIFIED");
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [academicSessionId, setAcademicSessionId] = useState(defaultSessionId);
  const [intendedClass, setIntendedClass] = useState("");
  const [intendedSection, setIntendedSection] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [relationshipType, setRelationshipType] = useState("MOTHER");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [duplicateWarning, setDuplicateWarning] = useState<Array<{ displayName: string; admissionNumber: string }> | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const classesQ = useQuery({
    queryKey: ["wizard-classes", bootstrap?.school.id, branchId, academicSessionId],
    queryFn: () => mobileApi.get<ClassOption[]>("/api/v1/school/academics/classes"),
    enabled: caps.canCreateStudents,
  });

  const duplicateCheckM = useMutation({
    mutationFn: () =>
      mobileApi.post<{ candidates: Array<{ displayName: string; admissionNumber: string }> }>(
        "/api/v1/school/students/metadata",
        {
          action: "CHECK_DUPLICATES",
          probe: {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            dateOfBirth: dateOfBirth.trim() || null,
            guardianPhones: guardianPhone.trim() ? [guardianPhone.trim()] : [],
          },
        },
      ),
  });

  const classesList = useMemo(() => classesQ.data ?? [], [classesQ.data]);

  if (!caps.canCreateStudents) {
    return (
      <AppScreen header={<AppHeader title={t("Add Student")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const goNext = async () => {
    setErrorMsg(null);
    if (step === 1) {
      if (!firstName.trim() || !lastName.trim()) {
        setErrorMsg("Enter student first and last name.");
        return;
      }
      if (dateOfBirth.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
        setErrorMsg("Date of birth must use YYYY-MM-DD format.");
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!branchId || !academicSessionId || !intendedClass.trim()) {
        setErrorMsg("Select branch, session, and target class.");
        return;
      }
      setStep(3);
    }
  };

  const handleSubmit = async (confirmDuplicateOverride = false) => {
    if (submitting) return;
    if (!guardianName.trim()) {
      setErrorMsg("Enter at least one parent or guardian name.");
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (!confirmDuplicateOverride) {
        const dup = await duplicateCheckM.mutateAsync().catch(() => ({ candidates: [] }));
        if (dup.candidates && dup.candidates.length > 0) {
          setDuplicateWarning(dup.candidates);
          setSubmitting(false);
          return;
        }
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const created = await mobileApi.post<{ studentId?: string; id?: string }>("/api/v1/school/students", {
        admission: {
          admissionDate: todayIso,
          branchId,
          academicSessionId,
          intendedClass: intendedClass.trim(),
          intendedSection: intendedSection.trim() || null,
          admissionCategory: "GENERAL",
          admissionSource: "WALK_IN",
        },
        student: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          dateOfBirth: dateOfBirth.trim() || null,
          gender,
        },
        guardians: [
          {
            fullName: guardianName.trim(),
            relationshipType: relationshipType.trim() || "GUARDIAN",
            phoneE164: guardianPhone.trim() || null,
            email: guardianEmail.trim() || null,
            preferredChannel: "EMAIL",
            isPrimaryContact: true,
            isEmergencyContact: true,
            isAuthorizedPickup: true,
            canViewAcademic: true,
            canViewAttendance: true,
            canViewFees: true,
            canReceiveNotifications: true,
          },
        ],
        addresses: [],
        previousEducation: [],
        documents: [],
        enrollment: {
          assignPlacementNow: true,
          className: intendedClass.trim(),
          sectionName: intendedSection.trim() || null,
          autoAssignRollNumber: true,
        },
        confirmDuplicateOverride,
      });

      await queryClient.invalidateQueries({ queryKey: ["admin-students-directory"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      const newId = created?.studentId ?? created?.id;
      if (newId) {
        router.replace({ pathname: "/(leadership)/students/[id]", params: { id: newId } } as never);
      } else {
        router.back();
      }
    } catch (err) {
      setErrorMsg(t(toConciseErrorMessage(err, "Could not admit student.")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppScreen header={<AppHeader title={t("Add Student")} subtitle={`Step ${step} of 3`} showBack />}>
      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        {[1, 2, 3].map((idx) => (
          <FilterChip
            key={idx}
            label={idx === 1 ? "Student" : idx === 2 ? "Placement" : "Guardian"}
            selected={step === idx}
            onPress={() => {
              if (idx < step) setStep(idx as 1 | 2 | 3);
            }}
          />
        ))}
      </View>

      {errorMsg ? <Toast message={errorMsg} tone="error" onDismiss={() => setErrorMsg(null)} /> : null}

      {step === 1 ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Student Details" />
          <TextInputField label="First Name *" value={firstName} onChangeText={setFirstName} placeholder="e.g. Aarav" />
          <TextInputField label="Last Name *" value={lastName} onChangeText={setLastName} placeholder="e.g. Verma" />
          <TextInputField
            label="Date of Birth (YYYY-MM-DD)"
            value={dateOfBirth}
            onChangeText={setDateOfBirth}
            placeholder="2014-05-12"
          />
          <SectionHeader title="Gender" />
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            {(["FEMALE", "MALE", "UNSPECIFIED"] as const).map((g) => (
              <FilterChip key={g} label={g === "UNSPECIFIED" ? "Other" : g} selected={gender === g} onPress={() => setGender(g)} />
            ))}
          </View>
          <AppButton label={t("Continue")} onPress={() => void goNext()} />
        </View>
      ) : step === 2 ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Branch & Class Placement" />
          {(bootstrap?.branch.authorizedBranches.length ?? 0) > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {bootstrap!.branch.authorizedBranches.map((br) => (
                <FilterChip key={br.id} label={br.name} selected={branchId === br.id} onPress={() => setBranchId(br.id)} />
              ))}
            </ScrollView>
          ) : null}

          <TextInputField
            label="Class *"
            value={intendedClass}
            onChangeText={setIntendedClass}
            placeholder="e.g. Grade 8"
          />
          {classesList.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {classesList.slice(0, 10).map((c) => (
                <FilterChip
                  key={c.id}
                  label={c.name}
                  selected={intendedClass === c.name}
                  onPress={() => setIntendedClass(c.name)}
                />
              ))}
            </ScrollView>
          ) : null}
          <TextInputField
            label="Section (optional)"
            value={intendedSection}
            onChangeText={setIntendedSection}
            placeholder="e.g. A"
          />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <AppButton label="Back" variant="outline" onPress={() => setStep(1)} />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton label={t("Continue")} onPress={() => void goNext()} />
            </View>
          </View>
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Primary Guardian" />
          <TextInputField label="Guardian Name *" value={guardianName} onChangeText={setGuardianName} placeholder="e.g. Kavita Verma" />
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            {["MOTHER", "FATHER", "GUARDIAN"].map((rel) => (
              <FilterChip key={rel} label={rel} selected={relationshipType === rel} onPress={() => setRelationshipType(rel)} />
            ))}
          </View>
          <TextInputField
            label="Phone"
            value={guardianPhone}
            onChangeText={setGuardianPhone}
            placeholder="+91 9876543210"
            keyboardType="phone-pad"
          />
          <TextInputField
            label="Email"
            value={guardianEmail}
            onChangeText={setGuardianEmail}
            placeholder="parent@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {duplicateWarning ? (
            <View style={{ gap: spacing.sm }}>
              <AppText variant="bodyMedium" color="#B7791F">
                Potential duplicate student found. Confirm only if distinct.
              </AppText>
              <SurfaceGroup>
                {duplicateWarning.map((d, idx, arr) => (
                  <ListRow
                    key={`${d.admissionNumber}-${idx}`}
                    title={d.displayName}
                    subtitle={d.admissionNumber}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
              <AppButton
                label="Confirm & Admit Anyway"
                loading={submitting}
                disabled={submitting}
                onPress={() => void handleSubmit(true)}
              />
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <AppButton label="Back" variant="outline" onPress={() => setStep(2)} />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label={t("Submit")}
                  loading={submitting}
                  disabled={submitting}
                  onPress={() => void handleSubmit(false)}
                />
              </View>
            </View>
          )}
        </View>
      )}
    </AppScreen>
  );
}
