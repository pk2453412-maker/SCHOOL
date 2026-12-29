import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BadgeCheck,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  ClipboardList,
  CreditCard,
  FileEdit,
  FileText,
  FolderOpen,
  Globe,
  GraduationCap,
  HelpCircle,
  LogOut,
  Palette,
  Shield,
  Users,
} from "lucide-react-native";
import {
  canRequestStudentCorrection,
  studentCorrectionFields,
  studentCorrection,
  type StudentCorrectionField,
} from "@arclivo/portal-core";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppScreen,
  AppText,
  Avatar,
  BottomSheet,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  PrimaryButton,
  ProfileSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthorizedBinaryUri } from "@/features/student/student-storage";
import { useStudentProfile } from "@/features/student/student-queries";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";

export default function StudentProfileAndServicesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language, formatDate } = useAppLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const brandedApp = getMobilePublicEnvironment().brandedApp;

  const themeMode = usePreferencesStore((s) => s.themeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const panel = tab === "profile" ? "My Profile" : tab === "settings" ? "Settings" : "Services";
  const [field, setField] = useState<StudentCorrectionField>("name");
  const [value, setValue] = useState("");
  const [formError, setFormError] = useState("");
  const client = useQueryClient();
  const [correctionDetails, setCorrectionDetails] = useState("");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const profileQuery = useStudentProfile(selectedSessionId);
  const profile = profileQuery.data;
  const photoUri = useAuthorizedBinaryUri(profile?.photoUrl, Boolean(profile?.photoUrl));

  const requestCorrection = useMutation({
    mutationFn: (payload: NonNullable<ReturnType<typeof studentCorrection>["payload"]>) =>
      mobileApi.post(MOBILE_ENDPOINTS.studentRequests, payload),
    onSuccess: () => {
      setCorrectionOpen(false);
      setToast({ msg: t("Profile correction request submitted."), tone: "success" });
      void client.invalidateQueries({ queryKey: ["service-requests"] });
    },
    onError: (err) => setFormError(toConciseErrorMessage(err)),
  });

  const editable = profile && canRequestStudentCorrection(profile);
  const openForm = () => {
    setField("name");
    setValue("");
    setCorrectionDetails("");
    setFormError("");
    setCorrectionOpen(true);
  };

  const handleSignOut = async () => {
    await performSecureLogout({ allDevices: false, preserveSelectedSchool: true });
    router.replace(getFallbackRouteForUnauthenticated());
  };

  return (
    <AppScreen
      refreshing={profileQuery.isRefetching}
      onRefresh={() => void profileQuery.refetch()}
      header={<ScreenHeader title={t("More")} pattern="profile" />}
    >
      <Toast
        message={toast?.msg ?? null}
        tone={toast?.tone ?? "info"}
        onDismiss={() => setToast(null)}
      />

      {profileQuery.isLoading ? (
        <ProfileSkeleton />
      ) : profileQuery.isError || !profile ? (
        <View style={{ gap: spacing.sm }}>
          <ErrorState
            title={t("Profile")}
            message={toConciseErrorMessage(profileQuery.error)}
            onRetry={() => void profileQuery.refetch()}
          />
          <SecondaryButton
            label={t("Documents")}
            onPress={() => router.push("/(student)/documents")}
          />
          {selectedSessionId && (
            <SecondaryButton
              label={t("Current session")}
              onPress={() => setSelectedSessionId(null)}
            />
          )}
        </View>
      ) : (
        <View
          style={{
            backgroundColor: "#084c3b",
            borderRadius: 18,
            padding: spacing.lg,
            gap: spacing.md,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar name={profile.name} uri={photoUri} size={52} />
            <View style={{ flex: 1, gap: 3 }}>
              <AppText variant="meta" color="#bcf4da">
                {profile.schoolName}
              </AppText>
              <AppText variant="screenTitle" color="#ffffff">
                {profile.name}
              </AppText>
              <AppText variant="meta" color="#ecfdf5">
                {[profile.className, profile.sectionName, profile.academicSession]
                  .filter(Boolean)
                  .join(" · ")}
              </AppText>
            </View>
          </View>
          {profile.isArchivedSession ? (
            <AppText variant="meta" color="#fef3c7">
              {t("Archived Session (Read-only)")}
            </AppText>
          ) : (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              {(
                [
                  { title: "Digital ID", icon: BadgeCheck, href: "/(student)/id-card" },
                  { title: "Documents", icon: FolderOpen, href: "/(student)/documents" },
                ] as const
              ).map(({ title, icon: Icon, href }, i) => (
                <Pressable
                  key={title}
                  accessibilityRole="button"
                  onPress={() => router.push(href)}
                  style={({ pressed }) => ({
                    flex: 1,
                    flexDirection: "row",
                    gap: 6,
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: 44,
                    backgroundColor: i ? "#246451" : "white",
                    borderRadius: 10,
                    padding: 6,
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <Icon size={17} color={i ? "white" : "#084c3b"} />
                  <AppText
                    variant="bodyMedium"
                    color={i ? "white" : "#084c3b"}
                    style={{ flexShrink: 1 }}
                  >
                    {t(title)}
                  </AppText>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
      <SurfaceGroup style={{ flexDirection: "row", padding: 4 }}>
        {(["Services", "My Profile", "Settings"] as const).map((label) => (
          <Pressable
            key={label}
            accessibilityRole="tab"
            accessibilityState={{ selected: panel === label }}
            onPress={() => {
              router.setParams({
                tab:
                  label === "My Profile"
                    ? "profile"
                    : label === "Settings"
                      ? "settings"
                      : "services",
              });
              if (label !== "My Profile") setSelectedSessionId(null);
            }}
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              minHeight: 42,
              borderRadius: 9,
              backgroundColor: panel === label ? "#084c3b" : "transparent",
            }}
          >
            <AppText
              variant="bodyMedium"
              align="center"
              color={panel === label ? "#ffffff" : colors.textSecondary}
            >
              {t(label)}
            </AppText>
          </Pressable>
        ))}
      </SurfaceGroup>
      {panel === "My Profile" && profile && !profileQuery.isError && (
        <View style={{ gap: spacing.md }}>
          {profile.availableSessions.length > 1 && (
            <View style={{ gap: 6 }}>
              <AppText variant="meta" tone="secondary">
                {t("Academic session")}
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {profile.availableSessions.map((s) => (
                  <FilterChip
                    key={s.id}
                    label={s.name + (s.isArchived ? " · " + t("Archived") : "")}
                    selected={profile.academicSessionId === s.id}
                    onPress={() => setSelectedSessionId(s.id)}
                  />
                ))}
              </View>
            </View>
          )}
          <SectionHeader title={t("Enrollment details")} />
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
            <View style={{ flexDirection: "row", gap: spacing.md, flexWrap: "wrap" }}>
              {(
                [
                  ["Admission number", profile.admissionNumber],
                  ["Roll number", profile.rollNumber],
                  [
                    "Class & section",
                    [profile.className, profile.sectionName].filter(Boolean).join(" · "),
                  ],
                  ["Branch", profile.branchName],
                  ["Admission date", formatDate(profile.admissionDate + "T12:00:00")],
                  ["Blood group", profile.bloodGroup],
                  ["Status", t(profile.enrollmentStatus ?? profile.studentStatus)],
                  ["Email", profile.email],
                ] as const
              ).map(([label, v]) => (
                <View
                  style={{ flexBasis: label === "Email" ? "100%" : "44%", flexGrow: 1, gap: 3 }}
                  key={label}
                >
                  <AppText variant="meta" tone="secondary">
                    {t(label)}
                  </AppText>
                  <AppText variant="bodyMedium">{v || t("Not recorded")}</AppText>
                </View>
              ))}
            </View>
            {editable ? (
              <SecondaryButton
                label={t("Request correction")}
                icon={<FileEdit size={16} color={colors.textPrimary} />}
                onPress={openForm}
              />
            ) : (
              <AppText variant="meta" tone="secondary">
                {t("Corrections require an active enrollment in the current session.")}
              </AppText>
            )}
          </SurfaceGroup>
          <SectionHeader title={t("Linked guardians")} />
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
            {profile.guardians.length ? (
              profile.guardians.map((g, i) => (
                <View key={i}>
                  <AppText variant="bodyMedium">{g.fullName}</AppText>
                  <AppText variant="meta" tone="secondary">
                    {[
                      t(g.relationship.replaceAll("_", " ")),
                      g.isPrimaryContact ? t("Primary contact") : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </AppText>
                </View>
              ))
            ) : (
              <AppText tone="secondary">{t("No guardians linked.")}</AppText>
            )}
          </SurfaceGroup>
          <SecondaryButton
            label={t("My requests")}
            onPress={() => router.push("/(shared)/requests")}
          />
        </View>
      )}
      {panel === "Services" && (
        <>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Academics")} />
            <SurfaceGroup>
              <ListRow
                title={t("Attendance")}
                leading={
                  <CalendarCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                }
                showChevron
                onPress={() => router.push("/(student)/attendance")}
              />
              {caps.canViewOwnExaminations && (
                <ListRow
                  title={t("Examinations")}
                  leading={
                    <ClipboardList
                      size={17}
                      color={colors.accent}
                      strokeWidth={ICON_STROKE_WIDTH}
                    />
                  }
                  showChevron
                  onPress={() => router.push("/(student)/examinations")}
                />
              )}
              {caps.canViewOwnResults && caps.canViewOwnReportCards && (
                <ListRow
                  title={t("Report Cards")}
                  leading={
                    <FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                  }
                  showChevron
                  onPress={() => router.push("/(student)/results")}
                />
              )}
              <ListRow
                title={t("Certificates")}
                leading={<Award size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/certificates")}
              />
              <ListRow
                title={t("School Calendar")}
                leading={
                  <Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                }
                showChevron
                showDivider={false}
                onPress={() => router.push("/(student)/calendar")}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("School Services")} />
            <SurfaceGroup>
              <ListRow
                title={t("Library, Transport & Events")}
                leading={
                  <BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                }
                showChevron
                onPress={() => router.push("/(student)/campus")}
              />
              <ListRow
                title={t("Notices & Announcements")}
                leading={<Bell size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/notices")}
              />
              <ListRow
                title={t("Assigned Teachers")}
                leading={
                  <GraduationCap size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                }
                showChevron
                onPress={() => router.push("/(student)/teachers")}
              />
              {caps.canViewOwnFeesReadOnly ? (
                <ListRow
                  title={t("Fee Information")}
                  leading={
                    <CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                  }
                  showChevron
                  onPress={() => router.push("/(student)/fees")}
                />
              ) : null}
              <ListRow
                title={t("Student Request Center")}
                leading={
                  <HelpCircle
                    size={17}
                    color={colors.textSecondary}
                    strokeWidth={ICON_STROKE_WIDTH}
                  />
                }
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/requests")}
              />
            </SurfaceGroup>
          </View>
        </>
      )}
      {panel === "Settings" && (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Account & Appearance")} />
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Globe size={15} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="bodyMedium">{t("Language")}</AppText>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <FilterChip
                  label="English"
                  selected={language === "en"}
                  onPress={() => setLanguage("en")}
                />
                <FilterChip
                  label="हिन्दी (Hindi)"
                  selected={language === "hi"}
                  onPress={() => setLanguage("hi")}
                />
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Palette size={15} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="bodyMedium">{t("Appearance")}</AppText>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {(["system", "light", "dark"] as const).map((mode) => (
                  <FilterChip
                    key={mode}
                    label={t(mode === "system" ? "System" : mode === "light" ? "Light" : "Dark")}
                    selected={themeMode === mode}
                    onPress={() => setThemeMode(mode)}
                  />
                ))}
              </View>
            </View>
          </SurfaceGroup>

          <SurfaceGroup>
            {!brandedApp || (bootstrap?.workspaces.availableRoles.length ?? 0) > 1 ? (
              <ListRow
                title={t("Workspaces & Context")}
                leading={
                  <Building2
                    size={17}
                    color={colors.textSecondary}
                    strokeWidth={ICON_STROKE_WIDTH}
                  />
                }
                showChevron
                onPress={() => router.push("/(workspace)/select")}
              />
            ) : null}
            <ListRow
              title={t("Notifications")}
              leading={
                <Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
              }
              showChevron
              onPress={() => router.push("/(shared)/notifications")}
            />
            <ListRow
              title={t("Security")}
              leading={
                <Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
              }
              showChevron
              onPress={() => router.push("/(shared)/security")}
            />
            <ListRow
              title={t("Sign Out")}
              leading={<LogOut size={17} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
              destructive
              showDivider={false}
              onPress={() => void handleSignOut()}
            />
          </SurfaceGroup>
        </View>
      )}
      {profile && editable && (
        <BottomSheet
          visible={correctionOpen}
          title={t("Request correction")}
          onClose={() => {
            if (!requestCorrection.isPending) setCorrectionOpen(false);
          }}
        >
          <View style={{ gap: spacing.md }}>
            <AppText variant="meta" tone="secondary">
              {t("Your school office will review the change before updating your record.")}
            </AppText>
            <AppText variant="bodyMedium">{t("Field to correct")}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {(Object.keys(studentCorrectionFields) as StudentCorrectionField[]).map((k) => (
                <FilterChip
                  key={k}
                  label={t(studentCorrectionFields[k])}
                  selected={k === field}
                  onPress={() => {
                    if (k !== field && !requestCorrection.isPending) {
                      setField(k);
                      setValue("");
                      setFormError("");
                    }
                  }}
                />
              ))}
            </View>
            <AppText variant="meta" tone="secondary">
              {t("Current value")} · {profile[field] || t("Not recorded")}
            </AppText>
            <TextInputField
              label={t("Correct value")}
              required
              maxLength={200}
              value={value}
              editable={!requestCorrection.isPending}
              onChangeText={setValue}
              autoCapitalize={field === "email" ? "none" : "sentences"}
              keyboardType={field === "email" ? "email-address" : "default"}
            />
            <TextInputField
              label={t("Reason")}
              required
              multiline
              numberOfLines={3}
              maxLength={500}
              editable={!requestCorrection.isPending}
              value={correctionDetails}
              onChangeText={setCorrectionDetails}
            />
            {formError && (
              <AppText accessibilityRole="alert" tone="error">
                {t(formError)}
              </AppText>
            )}
            <PrimaryButton
              label={t("Submit request")}
              loading={requestCorrection.isPending}
              onPress={() => {
                if (requestCorrection.isPending) return;
                const result = studentCorrection(profile, field, value, correctionDetails);
                if (!result.payload) return setFormError(result.error);
                setFormError("");
                requestCorrection.mutate(result.payload);
              }}
            />
          </View>
        </BottomSheet>
      )}
    </AppScreen>
  );
}
