import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, Vibration } from "react-native";

export const motionDurations = {
  press: 120,
  transition: 180,
  sheet: 220,
  skeletonPulse: 900,
} as const;

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (typeof AccessibilityInfo?.isReduceMotionEnabled !== "function") {
      return;
    }
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduced(Boolean(enabled));
      })
      .catch(() => undefined);

    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", (enabled) => {
      if (mounted) setReduced(Boolean(enabled));
    });

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

export function triggerSubtleFeedback(): void {
  if (Platform.OS === "android") {
    try {
      Vibration.vibrate(8);
    } catch {
      // Ignore outside native runtime
    }
  }
}
