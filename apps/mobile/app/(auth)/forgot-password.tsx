import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  PasswordInput,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { spacing, layout } = useAppTheme();
  const { t } = useAppLocale();
  const authState = useAuthStore((s) => s.authState);
  const authNotice = useAuthStore((s) => s.authNotice);

  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<"request" | "confirm" | "done">("request");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequest = async () => {
    setError(null);
    if (!email.includes("@")) {
      setError("Enter your verified school email address.");
      return;
    }
    setLoading(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.requestRecovery, { email: email.trim() }, { skipAuth: true });
      setStep("confirm");
    } catch (err) {
      setError(toConciseErrorMessage(err, "Could not send recovery instructions."));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    setError(null);
    if (token.trim().length < 8 || newPassword.length < 12) {
      setError("Enter the reset code and a new password of at least 12 characters.");
      return;
    }
    setLoading(true);
    try {
      await mobileApi.post(
        MOBILE_ENDPOINTS.confirmRecovery,
        { token: token.trim(), newPassword },
        { skipAuth: true },
      );
      setStep("done");
    } catch (err) {
      setError(toConciseErrorMessage(err, "Password reset failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen
      maxWidth={layout.authMaxContentWidth}
      header={<AppHeader title={t("Reset password")} showBack />}
    >
      {authNotice && (authState === "session_expired" || authState === "session_revoked") ? (
        <Toast
          message={t(authNotice)}
          tone="warning"
          actionLabel={t("Sign in")}
          onAction={() => router.replace("/(auth)/login")}
        />
      ) : null}

      {step === "request" ? (
        <View style={{ gap: spacing.lg, marginTop: spacing.xs }}>
          <AppText variant="body" tone="secondary">
            Enter your verified email address to receive a recovery code.
          </AppText>
          <TextInputField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="name@school.edu"
            error={error ?? undefined}
          />
          <AppButton label="Send Recovery Code" onPress={handleRequest} loading={loading} />
        </View>
      ) : step === "confirm" ? (
        <View style={{ gap: spacing.lg, marginTop: spacing.xs }}>
          <AppText variant="body" tone="secondary">
            Enter the code sent to your email and set a new password.
          </AppText>
          <TextInputField
            label="Recovery Code"
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            placeholder="Paste recovery token"
          />
          <PasswordInput
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimum 12 characters"
            error={error ?? undefined}
          />
          <AppButton label="Update Password" onPress={handleConfirm} loading={loading} />
        </View>
      ) : (
        <View style={{ gap: spacing.lg, marginTop: spacing.xs }}>
          <AppText variant="sectionTitle">Password Updated</AppText>
          <AppText variant="body" tone="secondary">
            Previous active sessions were revoked. Sign in with your new password.
          </AppText>
          <AppButton label={t("Sign in")} onPress={() => router.replace("/(auth)/login")} />
        </View>
      )}
    </AppScreen>
  );
}
