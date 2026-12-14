import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { ArrowRight, Globe, ShieldCheck } from "lucide-react-native";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { AppButton, AppCard, AppScreen } from "@/components/ui/primitives";
import { SchoolBranding, SchoolSelector } from "@/components/navigation/workspace-bars";
import { useAppLocale } from "@/localization/i18n";
import { readSelectedSchoolCode, saveSelectedSchoolCode } from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function SchoolSelectScreen() {
  const router = useRouter();
  const { colors, radius } = useAppTheme();
  const { language, t } = useAppLocale();
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const selectedSchool = useAuthStore((s) => s.selectedSchool);
  const setSelectedSchool = useAuthStore((s) => s.setSelectedSchool);
  const env = getMobilePublicEnvironment();

  const [schoolCode, setSchoolCode] = useState(selectedSchool?.schoolCode ?? env.schoolCode ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifiedSchool, setVerifiedSchool] = useState(selectedSchool);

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
    void readSelectedSchoolCode().then((saved) => {
      if (saved && !schoolCode) {
        setSchoolCode(saved);
      }
    });
  }, [schoolCode]);

  if (env.brandedApp) {
    return <Redirect href="/(auth)/login" />;
  }

  const handleLookup = async () => {
    const cleanCode = schoolCode.trim().toUpperCase();
    if (cleanCode.length < 2) {
      setError("Enter a valid school code issued by your school.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const discovered = await mobileApi.discoverSchool(cleanCode);
      if (!discovered) {
        setVerifiedSchool(null);
        setError("No active school matches this code. Confirm the code with your school office.");
        return;
      }
      const summary = {
        schoolCode: discovered.schoolCode,
        schoolName: discovered.name,
        logoUrl: discovered.logoUrl,
        supportedLoginMethods: discovered.supportedLoginMethods,
      };
      setVerifiedSchool(summary);
      setSelectedSchool(summary);
      await saveSelectedSchoolCode(discovered.schoolCode);
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : "Unable to verify school code right now.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.md,
              backgroundColor: colors.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ShieldCheck size={20} color="#FFFFFF" />
          </View>
          <View>
            <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>
              Arclivo School Cloud
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              Official School Portal App
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => setLanguage(language === "hi" ? "en" : "hi")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 10,
            paddingVertical: 7,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
          }}
        >
          <Globe size={14} color={colors.accent} />
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.text }}>
            {language === "hi" ? "English" : "हिंदी"}
          </Text>
        </Pressable>
      </View>

      <AppCard
        title={t("Enter school code")}
        subtitle="Select your school once to load authorized sign-in options and branding."
      >
        <SchoolSelector
          schoolCode={schoolCode}
          onChangeCode={setSchoolCode}
          onVerify={handleLookup}
          loading={loading}
          error={error}
        />
      </AppCard>

      {verifiedSchool ? (
        <AppCard
          title="Verified School"
          subtitle="Confirm this is your institution before proceeding."
        >
          <SchoolBranding
            schoolName={verifiedSchool.schoolName}
            schoolCode={verifiedSchool.schoolCode}
            logoUrl={verifiedSchool.logoUrl}
          />
          <AppButton
            label="Proceed to Sign In"
            onPress={() => router.push("/(auth)/login")}
            icon={<ArrowRight size={16} color={colors.accentForeground} />}
          />
        </AppCard>
      ) : null}

      <AppCard title="New Account or Invitation?">
        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
          Student, parent, teacher, and staff accounts are provisioned by your school administrator.
          Use an official invitation token to activate your password.
        </Text>
        <AppButton
          label="Activate School Invitation"
          variant="secondary"
          onPress={() => router.push("/(auth)/activate")}
        />
      </AppCard>
    </AppScreen>
  );
}
