import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation } from "@tanstack/react-query";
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
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { performSecureLogout } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useAuthorizedBinaryUri } from "@/features/student/student-storage";
import { useStudentCampus, useStudentProfile } from "@/features/student/student-queries";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";

export default function StudentProfileAndServicesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language } = useAppLocale();
  const caps = useMobileCapabilities();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const brandedApp = getMobilePublicEnvironment().brandedApp;

  const themeMode = usePreferencesStore((s) => s.themeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionSubject, setCorrectionSubject] = useState("");
  const [correctionDetails, setCorrectionDetails] = useState("");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const profileQuery = useStudentProfile(selectedSessionId);
  const campusQuery = useStudentCampus();
  const profile = profileQuery.data;
  const photoUri = useAuthorizedBinaryUri(profile?.photoUrl, Boolean(profile?.photoUrl));

  const requestCorrection = useMutation({
    mutationFn: () =>
      mobileApi.post(MOBILE_ENDPOINTS.studentRequests, {
        type: "profile_correction",
        subject: correctionSubject.trim(),
        description: correctionDetails.trim(),
      }),
    onSuccess: () => {
      setCorrectionOpen(false);
      setCorrectionSubject("");
      setCorrectionDetails("");
      setToast({ msg: t("Profile correction request submitted."), tone: "success" });
    },
    onError: (err) => {
      setToast({ msg: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const handleSignOut = async () => {
    await performSecureLogout({ allDevices: false, preserveSelectedSchool: true });
    router.replace(getFallbackRouteForUnauthenticated());
  };

  return (
    <AppScreen
      refreshing={profileQuery.isRefetching}
      onRefresh={() => void profileQuery.refetch()}
      header={<ScreenHeader title={t("Profile & Services")} pattern="profile" />}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      {profileQuery.isLoading ? (
        <ProfileSkeleton />
      ) : profileQuery.isError ? (
        <ErrorState
          title={t("Profile")}
          message={toConciseErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <Avatar name={profile?.name ?? bootstrap?.user.fullName ?? "Student"} uri={photoUri} size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="screenTitle" numberOfLines={2}>
                  {profile?.name ?? bootstrap?.user.fullName ?? "Student"}
                </AppText>
                <AppText variant="meta" tone="secondary">
                  {[profile?.className, profile?.sectionName, profile?.rollNumber ? `Roll ${profile.rollNumber}` : null]
                    .filter(Boolean)
                    .join(" · ") || profile?.admissionNumber}
                </AppText>
                <AppText variant="micro" tone="muted">
                  {[profile?.schoolName, profile?.branchName, profile?.academicSession].filter(Boolean).join(" · ")}
                </AppText>
              </View>
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <StatusIndicator
                label={t(profile?.enrollmentStatus ?? profile?.studentStatus ?? "ACTIVE")}
                tone="success"
              />
              {profile?.isArchivedSession ? (
                <StatusIndicator label={t("Archived records")} tone="info" />
              ) : null}
            </View>

            {profile && profile.availableSessions.length > 1 ? (
              <View style={{ gap: 6 }}>
                <AppText variant="micro" tone="secondary">
                  {t("Academic Session")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {profile.availableSessions.map((sess) => {
                    const active = selectedSessionId ? selectedSessionId === sess.id : sess.isCurrent;
                    return (
                      <FilterChip
                        key={sess.id}
                        label={sess.isArchived ? `${sess.name} (${t("Archived")})` : sess.name}
                        selected={active}
                        onPress={() => setSelectedSessionId(sess.id)}
                      />
                    );
                  })}
                </View>
              </View>
            ) : null}
          </SurfaceGroup>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Student")}
              actionLabel={t("Request correction")}
              onActionPress={() => setCorrectionOpen(true)}
            />
            <SurfaceGroup>
              <ListRow title={t("Admission No.")} subtitle={profile?.admissionNumber ?? "-"} />
              <ListRow title={t("Class & Section")} subtitle={`${profile?.className ?? "-"} ${profile?.sectionName ? `· ${profile.sectionName}` : ""}`} />
              {profile?.email ? <ListRow title={t("Email")} subtitle={profile.email} /> : null}
              {profile?.guardians && profile.guardians.length > 0 ? (
                <ListRow
                  title={t("Linked guardians")}
                  subtitle={profile.guardians.map((g) => `${g.fullName} (${g.relationship})`).join(" · ")}
                />
              ) : null}
              <ListRow
                title={t("Digital ID Card")}
                leading={<BadgeCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(student)/id-card")}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Academics")} />
            <SurfaceGroup>
              <ListRow
                title={t("Attendance")}
                leading={<CalendarCheck size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/attendance")}
              />
              {caps.canViewOwnExaminations && (
              <ListRow
                title={t("Examinations")}
                leading={<ClipboardList size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/examinations")}
              />
              )}
              {caps.canViewOwnResults && (
              <ListRow
                title={t("Report Cards")}
                leading={<FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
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
                title={t("Documents")}
                leading={<FolderOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/documents")}
              />
              <ListRow
                title={t("School Calendar")}
                leading={<Calendar size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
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
                subtitle={campusQuery.data?.hostel ? t("Includes assigned hostel") : undefined}
                leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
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
                leading={<GraduationCap size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(student)/teachers")}
              />
              {caps.canViewOwnFeesReadOnly ? (
                <ListRow
                  title={t("Fee Information")}
                  leading={<CreditCard size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(student)/fees")}
                />
              ) : null}
              <ListRow
                title={t("Student Request Center")}
                leading={<HelpCircle size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(shared)/requests")}
              />
            </SurfaceGroup>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Account & Appearance")} />
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Globe size={15} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="bodyMedium">{t("Language")}</AppText>
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <FilterChip label="English" selected={language === "en"} onPress={() => setLanguage("en")} />
                  <FilterChip label="हिन्दी (Hindi)" selected={language === "hi"} onPress={() => setLanguage("hi")} />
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
                  leading={<Building2 size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  onPress={() => router.push("/(workspace)/select")}
                />
              ) : null}
              <ListRow
                title={t("Notifications")}
                leading={<Bell size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                onPress={() => router.push("/(shared)/notifications")}
              />
              <ListRow
                title={t("Security")}
                leading={<Shield size={17} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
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
        </View>
      )}

      <BottomSheet
        visible={correctionOpen}
        title={t("Request Profile Correction")}
        onClose={() => setCorrectionOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          <AppText variant="meta" tone="secondary">
            {t("Official student records require school office approval before updating.")}
          </AppText>
          <TextInputField
            label={t("Field to correct")}
            required
            value={correctionSubject}
            onChangeText={setCorrectionSubject}
            placeholder={t("e.g., Guardian contact / Spelling update")}
          />
          <TextInputField
            label={t("Details")}
            required
            multiline
            numberOfLines={3}
            value={correctionDetails}
            onChangeText={setCorrectionDetails}
            placeholder={t("Provide the correct detail for school office review")}
          />
          <PrimaryButton
            label={t("Submit Request")}
            loading={requestCorrection.isPending}
            onPress={() => {
              if (correctionSubject.trim().length < 3 || correctionDetails.trim().length < 5) {
                setToast({ msg: t("Please enter a subject and valid details."), tone: "error" });
                return;
              }
              requestCorrection.mutate();
            }}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
