import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  FilterChip,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  getIsoCalendarDateInTimeZone,
  useCreateHrEmployee,
  useHrMetadata,
} from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { useAuthStore } from "@/stores/auth.store";

const EMPLOYMENT_TYPES = [
  "PERMANENT",
  "PROBATION",
  "CONTRACTUAL",
  "PART_TIME",
  "TEMPORARY",
  "VISITING",
  "INTERN",
  "OTHER",
] as const;

export default function HrAddEmployeeScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const branchId =
    bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches[0]?.id ?? "";

  const metaQ = useHrMetadata(true);
  const createM = useCreateHrEmployee();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [officialEmail, setOfficialEmail] = useState("");
  const [personalPhone, setPersonalPhone] = useState("");

  const [categoryKey, setCategoryKey] = useState("TEACHING");
  const [employmentType, setEmploymentType] =
    useState<(typeof EMPLOYMENT_TYPES)[number]>("PERMANENT");
  const [joiningDate, setJoiningDate] = useState(() =>
    getIsoCalendarDateInTimeZone(new Date(), bootstrap?.school.timezone),
  );
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const departments = metaQ.data?.departments ?? [];
  const designations = metaQ.data?.designations ?? [];
  const categories = metaQ.data?.categories ?? [];

  const nextFromStep1 = () => {
    if (!firstName.trim() || !lastName.trim()) {
      setNotice({ text: "Enter both first name and last name.", tone: "error" });
      return;
    }
    if (officialEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialEmail.trim())) {
      setNotice({ text: "Enter a valid email address.", tone: "error" });
      return;
    }
    setNotice(null);
    setStep(2);
  };

  const nextFromStep2 = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joiningDate.trim())) {
      setNotice({ text: "Enter a valid joining date (YYYY-MM-DD).", tone: "error" });
      return;
    }
    setNotice(null);
    setStep(3);
  };

  const submit = () => {
    if (!branchId) {
      setNotice({ text: "No authorized branch is selected.", tone: "error" });
      return;
    }
    createM.mutate(
      {
        branchId,
        firstName: firstName.trim(),
        middleName: middleName.trim() || null,
        lastName: lastName.trim(),
        officialEmail: officialEmail.trim() || null,
        personalPhone: personalPhone.trim() || null,
        categoryKey,
        employmentType,
        joiningDate: joiningDate.trim(),
        departmentId: departmentId || null,
        designationId: designationId || null,
        initialStatus: "ACTIVE",
      },
      {
        onSuccess: () => {
          setNotice({ text: "Employee registered successfully.", tone: "success" });
          setTimeout(() => router.back(), 450);
        },
        onError: (err) => {
          setNotice({
            text: toConciseErrorMessage(err, "Could not register employee."),
            tone: "error",
          });
        },
      },
    );
  };

  return (
    <AppScreen
      header={
        <AppHeader
          title={t("Add Employee")}
          subtitle={t(step === 1 ? "Step 1 of 3" : step === 2 ? "Step 2 of 3" : "Step 3 of 3")}
          showBack
        />
      }
    >
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", gap: spacing.xs }}>
          <FilterChip label={t("Basic Info")} selected={step === 1} onPress={() => setStep(1)} />
          <FilterChip label={t("Employment Info")} selected={step === 2} onPress={() => { if (firstName.trim() && lastName.trim()) setStep(2); }} />
          <FilterChip label={t("Review & Submit")} selected={step === 3} onPress={() => { if (firstName.trim() && lastName.trim()) setStep(3); }} />
        </View>

        {step === 1 ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
            <TextInputField
              label={t("First Name")}
              value={firstName}
              onChangeText={setFirstName}
              placeholder="e.g. Rohan"
            />
            <TextInputField
              label={t("Middle Name (optional)")}
              value={middleName}
              onChangeText={setMiddleName}
            />
            <TextInputField
              label={t("Last Name")}
              value={lastName}
              onChangeText={setLastName}
              placeholder="e.g. Kulkarni"
            />
            <TextInputField
              label={t("Official Email")}
              value={officialEmail}
              onChangeText={setOfficialEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="name@school.edu"
            />
            <TextInputField
              label={t("Phone Number")}
              value={personalPhone}
              onChangeText={setPersonalPhone}
              keyboardType="phone-pad"
              placeholder="+91 9876543210"
            />
            <AppButton label={t("Next")} onPress={nextFromStep1} />
          </SurfaceGroup>
        ) : step === 2 ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
            <View style={{ gap: spacing.xs }}>
              <AppText variant="micro" tone="secondary">
                {t("Category")}
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {(categories.length > 0
                  ? categories.map((c) => ({ key: c.key, label: c.name }))
                  : [
                      { key: "TEACHING", label: t("Teaching") },
                      { key: "NON_TEACHING", label: t("Non-Teaching") },
                    ]
                ).map((c) => (
                  <FilterChip
                    key={c.key}
                    label={c.label}
                    selected={categoryKey === c.key}
                    onPress={() => setCategoryKey(c.key)}
                  />
                ))}
              </View>
            </View>

            <View style={{ gap: spacing.xs }}>
              <AppText variant="micro" tone="secondary">
                {t("Employment Type")}
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {EMPLOYMENT_TYPES.map((et) => (
                  <FilterChip
                    key={et}
                    label={et.replace(/_/g, " ")}
                    selected={employmentType === et}
                    onPress={() => setEmploymentType(et)}
                  />
                ))}
              </View>
            </View>

            <TextInputField
              label={t("Joining Date (YYYY-MM-DD)")}
              value={joiningDate}
              onChangeText={setJoiningDate}
              placeholder="2026-12-21"
            />

            {departments.length > 0 ? (
              <View style={{ gap: spacing.xs }}>
                <AppText variant="micro" tone="secondary">
                  {t("Department")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {departments.slice(0, 10).map((d) => (
                    <FilterChip
                      key={d.id}
                      label={d.name}
                      selected={departmentId === d.id}
                      onPress={() => setDepartmentId(d.id)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {designations.length > 0 ? (
              <View style={{ gap: spacing.xs }}>
                <AppText variant="micro" tone="secondary">
                  {t("Designation")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {designations.slice(0, 10).map((g) => (
                    <FilterChip
                      key={g.id}
                      label={g.name}
                      selected={designationId === g.id}
                      onPress={() => setDesignationId(g.id)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <AppButton label={t("Back")} variant="outline" onPress={() => setStep(1)} />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton label={t("Next")} onPress={nextFromStep2} />
              </View>
            </View>
          </SurfaceGroup>
        ) : (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <AppText variant="body" style={{ fontWeight: "600" }}>
              {[firstName.trim(), middleName.trim(), lastName.trim()].filter(Boolean).join(" ")}
            </AppText>
            <AppText variant="meta" tone="secondary">
              {[categoryKey, employmentType, joiningDate].join(" · ")}
            </AppText>
            {officialEmail.trim() ? (
              <AppText variant="meta" tone="secondary">
                {officialEmail.trim()}
              </AppText>
            ) : null}
            {personalPhone.trim() ? (
              <AppText variant="meta" tone="secondary">
                {personalPhone.trim()}
              </AppText>
            ) : null}
            <AppText variant="micro" tone="secondary">
              Document uploads, photo capture, and ERP account invitations can be completed from the employee profile or web ERP.
            </AppText>
            <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <AppButton label={t("Back")} variant="outline" onPress={() => setStep(2)} />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label={t("Save Employee")}
                  loading={createM.isPending}
                  disabled={createM.isPending}
                  onPress={submit}
                />
              </View>
            </View>
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
