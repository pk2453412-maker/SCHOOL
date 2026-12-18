import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ShieldCheck } from "lucide-react-native";
import { MOBILE_ENDPOINTS, type MobileAuthResponse } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { finalizeAuthenticatedSession } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function TwoFactorScreen() {
  const router = useRouter();
  const { colors, spacing, layout } = useAppTheme();
  const { t } = useAppLocale();
  const { challengeToken } = useLocalSearchParams<{ challengeToken?: string }>();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    if (!challengeToken || code.trim().length < 6) {
      setError("Enter the 6-digit authenticator code or recovery code.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await mobileApi.post<MobileAuthResponse>(
        MOBILE_ENDPOINTS.twoFactor,
        { challengeToken, code: code.trim() },
        { skipAuth: true },
      );
      const bootstrap = await finalizeAuthenticatedSession(result);
      if (bootstrap.workspaces.availableRoles.length > 1) {
        router.replace("/(workspace)/select");
      } else {
        router.replace(homeRouteForRole(useAuthStore.getState().activeRole, bootstrap) as never);
      }
    } catch (err) {
      setError(toConciseErrorMessage(err, "Verification code could not be accepted."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen
      maxWidth={layout.authMaxContentWidth}
      header={<AppHeader title={t("Two-factor verification")} showBack />}
    >
      <View style={{ gap: spacing.lg, marginTop: spacing.xs }}>
        <AppText variant="body" tone="secondary">
          Enter the 6-digit code from your authenticator app or a recovery code.
        </AppText>
        <TextInputField
          label="Verification Code"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          keyboardType="number-pad"
          placeholder="123456"
          error={error ?? undefined}
        />
        <AppButton
          label={loading ? t("Loading") : "Verify & Continue"}
          onPress={handleVerify}
          loading={loading}
          icon={<ShieldCheck size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
        />
      </View>
    </AppScreen>
  );
}
