import React, { useState } from "react";
import { Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ShieldAlert } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobileAuthResponse } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { finalizeAuthenticatedSession } from "@/features/workspace/session-lifecycle";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function TwoFactorScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { challengeToken } = useLocalSearchParams<{ challengeToken?: string }>();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    if (!challengeToken || code.trim().length < 6) {
      setError("Enter the 6-digit authenticator code or a single-use recovery code.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await mobileApi.post<MobileAuthResponse>(MOBILE_ENDPOINTS.twoFactor, {
        challengeToken,
        code: code.trim(),
      });
      const bootstrap = await finalizeAuthenticatedSession(result);
      if (bootstrap.workspaces.availableRoles.length > 1) {
        router.replace("/(workspace)/select");
      } else {
        router.replace(homeRouteForRole(useAuthStore.getState().activeRole) as never);
      }
    } catch (err) {
      setError(
        err instanceof MobileApiError ? err.message : "Verification code could not be accepted.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen header={<AppHeader title="Two-Factor Verification" showBack />}>
      <AppCard
        title="Security Verification Required"
        subtitle="Enter the 6-digit code from your authenticator app or an unused recovery code."
      >
        <AppInput
          label="Verification / Recovery Code"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="123456"
          error={error ?? undefined}
        />
        <AppButton
          label={loading ? "Verifying..." : "Verify & Continue"}
          onPress={handleVerify}
          loading={loading}
          icon={<ShieldAlert size={16} color={colors.accentForeground} />}
        />
        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
          Session credentials are stored strictly inside encrypted OS Keychain / Keystore storage.
        </Text>
      </AppCard>
    </AppScreen>
  );
}
