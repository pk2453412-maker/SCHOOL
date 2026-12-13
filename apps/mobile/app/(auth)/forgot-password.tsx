import React, { useState } from "react";
import { Text } from "react-native";
import { useRouter } from "expo-router";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<"request" | "confirm" | "done">("request");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequest = async () => {
    setError(null);
    if (!email.includes("@")) {
      setError("Enter the verified email address registered on your account.");
      return;
    }
    setLoading(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.requestRecovery, { email: email.trim() });
      setStep("confirm");
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "Could not send recovery instructions.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    setError(null);
    if (token.trim().length < 8 || newPassword.length < 12) {
      setError("Enter the recovery token and a new password of at least 12 characters.");
      return;
    }
    setLoading(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.confirmRecovery, {
        token: token.trim(),
        newPassword,
      });
      setStep("done");
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen header={<AppHeader title="Password Recovery" showBack />}>
      {step === "request" ? (
        <AppCard
          title="Request Reset Link"
          subtitle="We only send reset instructions to verified school account addresses."
        >
          <AppInput
            label="Registered Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="user@school.edu"
            error={error ?? undefined}
          />
          <AppButton label="Send Recovery Code" onPress={handleRequest} loading={loading} />
        </AppCard>
      ) : step === "confirm" ? (
        <AppCard
          title="Confirm Password Reset"
          subtitle="Paste the reset token received at your email and choose a new password."
        >
          <AppInput
            label="Recovery Token"
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            placeholder="Recovery token"
          />
          <AppInput
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Minimum 12 characters"
            error={error ?? undefined}
          />
          <AppButton label="Reset Password" onPress={handleConfirm} loading={loading} />
        </AppCard>
      ) : (
        <AppCard title="Password Updated">
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>
            Your password has been updated. All older active sessions were invalidated for security.
          </Text>
          <AppButton label="Return to Sign In" onPress={() => router.replace("/(auth)/login")} />
        </AppCard>
      )}
    </AppScreen>
  );
}
