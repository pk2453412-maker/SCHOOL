import React, { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { AppButton, AppText, useAppTheme } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { BrandedLogoMark } from "./BrandedLogoMark";

function pickReadableTextColor(hex: string): "#FFFFFF" | "#101828" {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return "#FFFFFF";
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72 ? "#101828" : "#FFFFFF";
}

export function BrandedSplash({
  schoolName,
  logoUrl,
  bootError,
  onRetry,
  onSignIn,
  onFirstLayout,
}: {
  schoolName: string;
  logoUrl?: string | null;
  bootError?: { message: string; fatalConfig?: boolean } | null;
  onRetry?: () => void;
  onSignIn?: () => void;
  onFirstLayout?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { scheme, colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const env = getMobilePublicEnvironment();

  // Visually matches android/app/src/main/res/values/colors.xml (light) and values-night/colors.xml (dark)
  // so there is zero white or black flash when native splash hands off to React.
  const canvasBg =
    scheme === "dark"
      ? "#09090B"
      : env.brandedApp
        ? env.splashBackgroundColor ?? env.primaryColor ?? colors.accent
        : colors.background;

  const isLightCanvas =
    canvasBg === colors.background && scheme !== "dark"
      ? true
      : pickReadableTextColor(canvasBg) === "#101828";
  const titleColor = isLightCanvas ? "#101828" : "#FFFFFF";
  const subtleColor = isLightCanvas ? "rgba(16, 24, 40, 0.72)" : "rgba(255, 255, 255, 0.78)";
  const accentBarColor = isLightCanvas ? colors.accent : "rgba(255, 255, 255, 0.55)";

  const [reduceMotion, setReduceMotion] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [logoScale] = useState(() => new Animated.Value(0.9));
  const [textOpacity] = useState(() => new Animated.Value(0));
  const [textTranslateY] = useState(() => new Animated.Value(10));
  const [pulse] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    let mounted = true;
    let progressTimer: ReturnType<typeof setTimeout> | undefined;
    let loop: Animated.CompositeAnimation | undefined;

    const run = async () => {
      let reduced = false;
      try {
        reduced = await AccessibilityInfo.isReduceMotionEnabled();
      } catch {
        reduced = false;
      }
      if (!mounted) return;
      setReduceMotion(reduced);

      if (reduced) {
        logoOpacity.setValue(1);
        logoScale.setValue(1);
        textOpacity.setValue(1);
        textTranslateY.setValue(0);
        pulse.setValue(1);
        progressTimer = setTimeout(() => {
          if (mounted) setShowProgress(true);
        }, 250);
        return;
      }

      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 300,
          delay: 110,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 300,
          delay: 110,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();

      // Show a subtle indicator only if network bootstrap is still in flight — never a fake delay.
      progressTimer = setTimeout(() => {
        if (!mounted) return;
        setShowProgress(true);
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
            Animated.timing(pulse, { toValue: 0.35, duration: 550, useNativeDriver: true }),
          ]),
        );
        loop.start();
      }, 260);
    };

    void run();
    return () => {
      mounted = false;
      if (progressTimer) clearTimeout(progressTimer);
      loop?.stop();
    };
  }, [logoOpacity, logoScale, pulse, textOpacity, textTranslateY]);

  return (
    <View
      onLayout={onFirstLayout}
      style={[
        styles.root,
        {
          backgroundColor: canvasBg,
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.xl,
          paddingHorizontal: spacing.xl,
        },
      ]}
    >
      <StatusBar style={isLightCanvas ? "dark" : "light"} />

      <View style={styles.center}>
        <Animated.View
          style={{
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          }}
        >
          <BrandedLogoMark
            schoolName={schoolName}
            logoUrl={logoUrl}
            size={env.brandedApp ? 112 : 84}
            variant={env.brandedApp ? "splash" : "icon"}
            surfaceColor={env.brandedApp ? canvasBg : colors.accent}
            foregroundColor={isLightCanvas ? "#FFFFFF" : titleColor}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.titleBlock,
            {
              opacity: textOpacity,
              transform: [{ translateY: textTranslateY }],
            },
          ]}
        >
          <AppText
            variant="screenTitle"
            align="center"
            color={titleColor}
            style={styles.schoolTitle}
          >
            {schoolName}
          </AppText>
          <View style={[styles.accentRule, { backgroundColor: accentBarColor }]} />
          {env.brandedApp ? (
            <AppText variant="micro" align="center" color={subtleColor}>
              {t("Official school application")}
            </AppText>
          ) : null}
        </Animated.View>

        {bootError ? (
          <View style={[styles.errorCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText variant="meta" tone="secondary" align="center">
              {bootError.message}
            </AppText>
            {onRetry ? (
              <AppButton
                label={t("Retry")}
                onPress={onRetry}
                variant={bootError.fatalConfig ? "outline" : "primary"}
              />
            ) : null}
            {!bootError.fatalConfig && onSignIn ? (
              <Pressable
                accessibilityRole="button"
                onPress={onSignIn}
                style={styles.secondaryAction}
              >
                <AppText variant="bodyMedium" color={colors.accent}>
                  {t("Sign in")}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : showProgress ? (
          <Animated.View
            accessibilityLabel={t("Loading")}
            style={[styles.progressRow, { opacity: reduceMotion ? 0.85 : pulse }]}
          >
            <View style={[styles.dot, { backgroundColor: titleColor }]} />
            <View style={[styles.dot, { backgroundColor: titleColor, opacity: 0.7 }]} />
            <View style={[styles.dot, { backgroundColor: titleColor, opacity: 0.45 }]} />
          </Animated.View>
        ) : (
          <View style={styles.progressSpacer} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  center: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: 20,
  },
  titleBlock: {
    alignItems: "center",
    gap: 10,
  },
  schoolTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  accentRule: {
    width: 36,
    height: 3,
    borderRadius: 2,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 24,
    marginTop: 8,
  },
  progressSpacer: {
    height: 24,
    marginTop: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  errorCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
    marginTop: 8,
  },
  secondaryAction: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
