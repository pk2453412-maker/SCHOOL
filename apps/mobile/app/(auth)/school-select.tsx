import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { ArrowRight, Globe, ShieldCheck } from "lucide-react-native";
import { clearPrivateMobileQueryCache } from "@/api/query-client";
import { mobileApi, MobileApiError, toConciseErrorMessage } from "@/api/session-client";
import { SchoolBranding } from "@/components/navigation/workspace-bars";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppButton,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  TextButton,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { readSelectedSchoolCode, saveSelectedSchoolSummary } from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";

export default function SchoolSelectScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets, layout } = useAppTheme();
  const { language, t } = useAppLocale();
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const selectedSchool = useAuthStore((s) => s.selectedSchool);
  const setSelectedSchool = useAuthStore((s) => s.setSelectedSchool);
  const env = getMobilePublicEnvironment();

  const [schoolCode, setSchoolCode] = useState(selectedSchool?.schoolCode ?? env.schoolCode ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [verifiedSchool, setVerifiedSchool] = useState(selectedSchool);
  const hasLoadedSavedRef = useRef(false);

  useEffect(() => {
    if (env.brandedApp && env.schoolCode && env.schoolName) {
      setSelectedSchool({
        schoolCode: env.schoolCode,
        schoolName: env.schoolName,
        logoUrl: null,
        supportedLoginMethods: ["school-code", "email"],
      });
    }
  }, [env.brandedApp, env.schoolCode, env.schoolName, setSelectedSchool]);

  useEffect(() => {
    if (hasLoadedSavedRef.current) return;
    hasLoadedSavedRef.current = true;
    void readSelectedSchoolCode().then((saved) => {
      if (saved && !selectedSchool?.schoolCode) {
        setSchoolCode(saved);
      }
    });
  }, [selectedSchool?.schoolCode]);

  if (env.brandedApp) {
    return <Redirect href="/(auth)/login" />;
  }

  const handleLookup = async () => {
    const cleanCode = schoolCode.trim().toUpperCase();
    if (cleanCode.length < 2) {
      setError(t("Enter a valid school code issued by your school."));
      setRetryable(false);
      return;
    }
    setLoading(true);
    setError(null);
    setRetryable(false);
    try {
      const discovered = await mobileApi.discoverSchool(cleanCode);
      if (!discovered) {
        setVerifiedSchool(null);
        setError(t("No active school matches this code. Confirm the code with your school office."));
        return;
      }
      const previousCode = useAuthStore.getState().selectedSchool?.schoolCode;
      if (previousCode && previousCode.toUpperCase() !== discovered.schoolCode.toUpperCase()) {
        await clearPrivateMobileQueryCache();
      }
      const summary = {
        schoolCode: discovered.schoolCode,
        schoolName: discovered.name,
        logoUrl: discovered.logoUrl,
        supportedLoginMethods: discovered.supportedLoginMethods,
      };
      setVerifiedSchool(summary);
      setSelectedSchool(summary);
      await saveSelectedSchoolSummary(summary);
      router.push("/(auth)/login");
    } catch (err) {
      setError(t(toConciseErrorMessage(err, "Unable to verify school code right now.")));
      setRetryable(err instanceof MobileApiError && err.retryable);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen maxWidth={layout.authMaxContentWidth}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: spacing.xs,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: radius.sm,
              backgroundColor: colors.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ShieldCheck size={17} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />
          </View>
          <AppText variant="bodyMedium">{env.appName}</AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={language === "hi" ? "Switch to English" : "हिंदी में बदलें"}
          onPress={() => setLanguage(language === "hi" ? "en" : "hi")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            minHeight: touchTargets.compactControlHeight,
            paddingHorizontal: spacing.md,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <Globe size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
          <AppText variant="micro">{language === "hi" ? "English" : "हिंदी"}</AppText>
        </Pressable>
      </View>

      <View style={{ gap: spacing.lg, marginTop: spacing.xl }}>
        <AppText variant="screenTitle" accessibilityRole="header">
          {t("Find your school")}
        </AppText>

        <TextInputField
          label={t("School Code")}
          value={schoolCode}
          onChangeText={(txt) => setSchoolCode(txt.toUpperCase())}
          placeholder={t("e.g. SUNRISE")}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={handleLookup}
          error={error ?? undefined}
        />

        <AppButton
          label={loading ? t("Verifying school...") : retryable ? t("Retry") : t("Continue")}
          onPress={handleLookup}
          loading={loading}
          trailingIcon={
            !loading ? <ArrowRight size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} /> : undefined
          }
        />

        {verifiedSchool ? (
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: colors.divider,
              paddingTop: spacing.lg,
              gap: spacing.md,
            }}
          >
            <SchoolBranding
              schoolName={verifiedSchool.schoolName}
              schoolCode={verifiedSchool.schoolCode}
              logoUrl={verifiedSchool.logoUrl}
            />
            <AppButton
              label={t("Proceed to Sign In")}
              variant="secondary"
              onPress={() => router.push("/(auth)/login")}
            />
          </View>
        ) : null}
      </View>

      <View style={{ marginTop: spacing.md, alignItems: "flex-start" }}>
        <TextButton
          label={t("Activate invitation")}
          onPress={() => router.push("/(auth)/activate")}
        />
      </View>
    </AppScreen>
  );
}
