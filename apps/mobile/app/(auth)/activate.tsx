import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckSquare, Square } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ICON_STROKE_WIDTH,
  PasswordInput,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

export default function ActivateAccountScreen() {
  const router = useRouter();
  const { colors, spacing, touchTargets, layout } = useAppTheme();
  const { t } = useAppLocale();
  const params = useLocalSearchParams<{ code?: string }>();

  const [token, setToken] = useState(params.code ?? "");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);

  const handleActivate = async () => {
    setError(null);
    if (token.trim().length < 8) {
      setError("Enter the invitation code provided by your school.");
      return;
    }
    if (password.length < 12) {
      setError("Use at least 12 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptedPrivacy) {
      setError("Accept the school acceptable-use policy to continue.");
      return;
    }

    setLoading(true);
    try {
      await mobileApi.post(
        MOBILE_ENDPOINTS.acceptInvitation,
        {
          token: token.trim(),
          password,
          ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
        },
        { skipAuth: true },
      );
      setActivated(true);
    } catch (err) {
      setError(toConciseErrorMessage(err, "Invitation activation failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen
      maxWidth={layout.authMaxContentWidth}
      header={<AppHeader title={t("Activate account")} showBack />}
    >
      {activated ? (
        <View style={{ gap: spacing.lg, marginTop: spacing.xs }}>
          <AppText variant="sectionTitle">Account Activated</AppText>
          <AppText variant="body" tone="secondary">
            Your password is saved. Enter your school code to sign in.
          </AppText>
          <AppButton label={t("Continue")} onPress={() => router.replace("/(auth)/school-select")} />
        </View>
      ) : (
        <View style={{ gap: spacing.md, marginTop: spacing.xs }}>
          <TextInputField
            label="Invitation Code"
            required
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Paste invitation token"
          />
          <TextInputField
            label="Display Name"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Full name (optional)"
          />
          <PasswordInput
            label="Create Password"
            required
            value={password}
            onChangeText={setPassword}
            placeholder="Minimum 12 characters"
            helperText="Avoid date of birth, admission number, or employee code."
          />
          <PasswordInput
            label="Confirm Password"
            required
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
          />

          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptedPrivacy }}
            onPress={() => setAcceptedPrivacy((v) => !v)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: touchTargets.compactControlHeight,
            }}
          >
            {acceptedPrivacy ? (
              <CheckSquare size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
            ) : (
              <Square size={20} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
            )}
            <AppText variant="meta" tone="secondary" style={{ flex: 1 }}>
              I accept the school privacy notice and acceptable-use policy.
            </AppText>
          </Pressable>

          {error ? <Toast message={error} tone="error" /> : null}

          <AppButton label={t("Activate account")} onPress={handleActivate} loading={loading} />
        </View>
      )}
    </AppScreen>
  );
}
