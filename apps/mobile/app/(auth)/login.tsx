import React, { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Globe, LockKeyhole } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobileAuthResponse } from "@arclivo/api-client";
import { MobileApiError } from "@/api/http-core";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { BrandedLogoMark } from "@/components/branding/BrandedLogoMark";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppButton,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  PasswordInput,
  ScreenHeader,
  SurfaceGroup,
  TextButton,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { finalizeAuthenticatedSession } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { clearSelectedSchoolSummary, getOrCreateDeviceKeyId } from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";

const loginFormSchema = z.object({
  identifier: z.string().trim().min(2, "Enter your email, username, or approved login ID."),
  password: z.string().min(4, "Enter your account password."),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets, layout } = useAppTheme();
  const { language, t } = useAppLocale();
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const selectedSchool = useAuthStore((s) => s.selectedSchool);
  const authState = useAuthStore((s) => s.authState);
  const authNotice = useAuthStore((s) => s.authNotice);
  const env = getMobilePublicEnvironment();
  const brandedApp = env.brandedApp;
  const [serverErrorState, setServerErrorState] = useState<{ schoolCode: string; message: string } | null>(null);
  const serverError =
    selectedSchool && serverErrorState?.schoolCode === selectedSchool.schoolCode
      ? serverErrorState.message
      : null;

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { identifier: "", password: "" },
  });

  if (!selectedSchool) {
    return <Redirect href="/(auth)/school-select" />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    if (isSubmitting) return;
    setServerErrorState(null);
    useAuthStore.getState().setAuthState("authenticating", null);
    let awaitingLogin = false;
    try {
      const deviceKeyId = await getOrCreateDeviceKeyId();
      awaitingLogin = true;
      const result = await mobileApi.post<MobileAuthResponse>(
        MOBILE_ENDPOINTS.login,
        {
          context: "school",
          schoolCode: selectedSchool.schoolCode,
          identifier: values.identifier,
          password: values.password,
          deviceType: Platform.OS === "ios" ? "IOS" : "ANDROID",
          deviceName: `${Platform.OS} Mobile`,
          deviceKeyId,
        },
        { skipAuth: true },
      );

      awaitingLogin = false;
      if (result.requiresTwoFactor && result.challengeToken) {
        useAuthStore.getState().setAuthState("verification_required");
        router.push({
          pathname: "/(auth)/two-factor",
          params: { challengeToken: result.challengeToken },
        });
        return;
      }

      const bootstrap = await finalizeAuthenticatedSession(result);
      if (bootstrap.workspaces.availableRoles.length > 1) {
        router.replace("/(workspace)/select");
      } else {
        router.replace(homeRouteForRole(useAuthStore.getState().activeRole, bootstrap) as never);
      }
    } catch (err) {
      useAuthStore.getState().setAuthState("unauthenticated");
      setServerErrorState({
        schoolCode: selectedSchool.schoolCode,
        message: awaitingLogin && err instanceof MobileApiError && err.status === 401
          ? t("Check your login ID and password.")
          : t(toConciseErrorMessage(err, "Sign-in failed. Verify your credentials and try again.")),
      });
    }
  };

  return (
    <AppScreen
      maxWidth={layout.authMaxContentWidth}
      header={
        !brandedApp ? (
          <ScreenHeader
            title=""
            bordered={false}
            showBack
            onBack={() => router.replace("/(auth)/school-select")}
          />
        ) : undefined
      }
    >
      {/* Top utility bar: language toggle + optional change school for generic multi-school build only */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: brandedApp ? "flex-end" : "space-between",
          gap: spacing.sm,
        }}
      >
        {!brandedApp ? (
          <TextButton
            label={t("Change")}
            onPress={() => {
              useAuthStore.getState().resetAll({ preserveSelectedSchool: false });
              void clearSelectedSchoolSummary();
              router.replace("/(auth)/school-select");
            }}
          />
        ) : null}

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

      {/* School-owned brand hero */}
      <View
        style={{
          alignItems: "center",
          gap: spacing.sm,
          marginTop: spacing.md,
          marginBottom: spacing.xs,
        }}
      >
        <View
          style={{
            padding: 4,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <BrandedLogoMark
            schoolName={selectedSchool.schoolName}
            logoUrl={selectedSchool.logoUrl}
            size={68}
            surfaceColor={env.primaryColor ?? colors.accent}
            borderRadius={16}
          />
        </View>
        <AppText
          variant="screenTitle"
          align="center"
          accessibilityRole="header"
          style={{ marginTop: spacing.xs }}
        >
          {selectedSchool.schoolName}
        </AppText>
        <View
          style={{
            width: 32,
            height: 3,
            borderRadius: 2,
            backgroundColor: colors.accent,
          }}
        />
        <AppText variant="micro" tone="secondary" tabular>
          {brandedApp
            ? `${t("Official school application")} · ${selectedSchool.schoolCode}`
            : selectedSchool.schoolCode}
        </AppText>
      </View>

      {authNotice && (authState === "session_expired" || authState === "session_revoked") ? (
        <Toast message={t(authNotice)} tone="warning" />
      ) : null}

      {/* Clean elevated credential card */}
      <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.lg }}>
        <AppText variant="sectionTitle">{t("Sign in")}</AppText>

        <Controller
          control={control}
          name="identifier"
          render={({ field: { value, onChange, onBlur } }) => (
            <TextInputField
              label={t("Email or login ID")}
              value={value}
              onChangeText={(nextValue) => {
                onChange(nextValue);
                if (serverError) setServerErrorState(null);
              }}
              onBlur={onBlur}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              keyboardType="email-address"
              returnKeyType="next"
              error={errors.identifier?.message}
              placeholder="name@school.edu"
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { value, onChange, onBlur } }) => (
            <PasswordInput
              label={t("Password")}
              value={value}
              onChangeText={(nextValue) => {
                onChange(nextValue);
                if (serverError) setServerErrorState(null);
              }}
              onBlur={onBlur}
              returnKeyType="done"
              onSubmitEditing={() => void handleSubmit(onSubmit)()}
              error={errors.password?.message}
              placeholder="••••••••"
            />
          )}
        />

        {serverError ? <Toast message={serverError} tone="error" /> : null}

        <AppButton
          label={isSubmitting ? t("Loading") : t("Sign in")}
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          icon={<LockKeyhole size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
        />
      </SurfaceGroup>

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: spacing.xs,
        }}
      >
        <TextButton
          label={t("Forgot password?")}
          onPress={() => router.push("/(auth)/forgot-password")}
        />
        <TextButton
          label={t("Activate account")}
          onPress={() => router.push("/(auth)/activate")}
        />
      </View>
    </AppScreen>
  );
}
