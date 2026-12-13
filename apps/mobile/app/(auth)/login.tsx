import React, { useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { LockKeyhole, RefreshCw } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobileAuthResponse } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { SchoolBranding } from "@/components/navigation/workspace-bars";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { finalizeAuthenticatedSession } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { getOrCreateDeviceKeyId } from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";
import { getMobilePublicEnvironment } from "@/config/public-env";

const loginFormSchema = z.object({
  identifier: z.string().trim().min(2, "Enter your email, username, or approved login ID."),
  password: z.string().min(4, "Enter your account password."),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const selectedSchool = useAuthStore((s) => s.selectedSchool);
  const brandedApp = getMobilePublicEnvironment().brandedApp;
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { identifier: "", password: "" },
  });

  useEffect(() => {
    setServerError(null);
  }, [selectedSchool?.schoolCode]);

  if (!selectedSchool) {
    return <Redirect href="/(auth)/school-select" />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const deviceKeyId = await getOrCreateDeviceKeyId();
      const result = await mobileApi.post<MobileAuthResponse>(MOBILE_ENDPOINTS.login, {
        context: "school",
        schoolCode: selectedSchool.schoolCode,
        identifier: values.identifier,
        password: values.password,
        deviceType: Platform.OS === "ios" ? "IOS" : "ANDROID",
        deviceName: `${Platform.OS} Mobile`,
        deviceKeyId,
      });

      if (result.requiresTwoFactor && result.challengeToken) {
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
        router.replace(homeRouteForRole(useAuthStore.getState().activeRole) as never);
      }
    } catch (err) {
      setServerError(
        err instanceof MobileApiError
          ? err.message
          : "Sign-in failed. Verify your credentials and try again.",
      );
    }
  };

  return (
    <AppScreen
      header={
        <AppHeader
          title={t("Sign in")}
          subtitle={selectedSchool.schoolName}
          showBack={!brandedApp}
          onBack={brandedApp ? undefined : () => router.replace("/(auth)/school-select")}
        />
      }
    >
      <AppCard>
        <SchoolBranding
          schoolName={selectedSchool.schoolName}
          schoolCode={selectedSchool.schoolCode}
          logoUrl={selectedSchool.logoUrl}
        />
        {!brandedApp ? (
          <Pressable
            onPress={() => router.replace("/(auth)/school-select")}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}
          >
            <RefreshCw size={13} color={colors.accent} />
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.accent }}>
              Change school
            </Text>
          </Pressable>
        ) : null}
      </AppCard>

      <AppCard title="Authorized Credentials" subtitle="Verified email, username, or school login ID">
        <Controller
          control={control}
          name="identifier"
          render={({ field: { value, onChange, onBlur } }) => (
            <AppInput
              label="Email / Username / Login ID"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              error={errors.identifier?.message}
              placeholder="name@school.edu"
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { value, onChange, onBlur } }) => (
            <AppInput
              label="Password"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              secureTextEntry
              autoCapitalize="none"
              error={errors.password?.message}
              placeholder="Enter password"
            />
          )}
        />

        {serverError ? (
          <Text style={{ fontSize: 13, color: colors.danger, fontWeight: "500" }}>
            {serverError}
          </Text>
        ) : null}

        <AppButton
          label={isSubmitting ? "Signing in..." : t("Sign in")}
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          icon={<LockKeyhole size={16} color={colors.accentForeground} />}
        />

        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
          <Pressable onPress={() => router.push("/(auth)/forgot-password")}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>
              Forgot password?
            </Text>
          </Pressable>
          <Pressable onPress={() => router.push("/(auth)/activate")}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>
              Accept invitation
            </Text>
          </Pressable>
        </View>
      </AppCard>
    </AppScreen>
  );
}
