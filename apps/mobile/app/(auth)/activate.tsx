import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckSquare, Square, UserCheck } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function ActivateAccountScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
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
      setError("Enter the verified invitation token provided by your school.");
      return;
    }
    if (password.length < 12) {
      setError("Password must be at least 12 characters and must not reuse your ID or date of birth.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Password confirmation does not match.");
      return;
    }
    if (!acceptedPrivacy) {
      setError("Review and accept the school privacy notice and acceptable-use policy.");
      return;
    }

    setLoading(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.acceptInvitation, {
        token: token.trim(),
        password,
        ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
      });
      setActivated(true);
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : "Invitation activation failed. Check whether the link expired.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppScreen header={<AppHeader title="Account Activation" showBack />}>
      {activated ? (
        <AppCard
          title="Account Activated"
          subtitle="Your password has been configured for your verified school account."
        >
          <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}>
            Continue by entering your school code and signing in with your email/username and new password.
          </Text>
          <AppButton
            label="Go to School Selection"
            onPress={() => router.replace("/(auth)/school-select")}
          />
        </AppCard>
      ) : (
        <AppCard
          title="Accept School Invitation"
          subtitle="Accounts for minors, teachers, and staff are strictly provisioned by authorized school administrators."
        >
          <AppInput
            label="Invitation Token / Code"
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Paste school-issued invitation token"
          />
          <AppInput
            label="Confirm Display Name (Optional)"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Full name as registered"
          />
          <AppInput
            label="Create Strong Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Minimum 12 characters"
            helperText="Do not use date of birth, admission number, or employee code."
          />
          <AppInput
            label="Confirm Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            placeholder="Re-enter password"
          />

          <Pressable
            onPress={() => setAcceptedPrivacy((v) => !v)}
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 6 }}
          >
            {acceptedPrivacy ? (
              <CheckSquare size={20} color={colors.accent} />
            ) : (
              <Square size={20} color={colors.textSecondary} />
            )}
            <Text style={{ flex: 1, fontSize: 12, color: colors.textSecondary, lineHeight: 18 }}>
              I acknowledge the school privacy policy, child safeguarding terms, and authorized portal access rules.
            </Text>
          </Pressable>

          {error ? <Text style={{ color: colors.danger, fontSize: 12 }}>{error}</Text> : null}

          <AppButton
            label={loading ? "Activating..." : "Activate Account"}
            onPress={handleActivate}
            loading={loading}
            icon={<UserCheck size={16} color={colors.accentForeground} />}
          />
        </AppCard>
      )}
    </AppScreen>
  );
}
