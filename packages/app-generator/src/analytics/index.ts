export const DISTRIBUTION_EVENT_LABELS: Record<string, { en: string; note: string }> = {
  DOWNLOAD_PAGE_VIEW: {
    en: "Download page visits",
    note: "Non-authenticated page load counts (respecting GPC/DNT opt-outs).",
  },
  ANDROID_DOWNLOAD_REQUESTED: {
    en: "APK download requests",
    note: "Server received an authorized APK download request.",
  },
  ANDROID_TRANSFER_STARTED: {
    en: "APK file transfers initiated",
    note: "HTTP 200/206 response stream opened. Resumed or interrupted downloads differ from completed installations.",
  },
  ANDROID_TRANSFER_FAILED: {
    en: "APK response failures",
    note: "Stream closed or artifact unavailable before completion.",
  },
  IPHONE_INSTALL_PAGE_VIEW: {
    en: "iPhone Safari guide visits",
    note: "Safari manual Home Screen instruction page visits (iOS does not report native Home Screen completions).",
  },
  PWA_STANDALONE_LAUNCH: {
    en: "Observed standalone PWA launches",
    note: "Best-effort launch ping when opened from Home Screen without DNT/GPC.",
  },
  FIRST_AUTHENTICATED_ACTIVATION: {
    en: "First authenticated Android activations",
    note: "First verified user sign-in inside the branded APK.",
  },
  UPDATE_CHECK: {
    en: "Android update checks",
    note: "Version code checks executed by installed branded APKs.",
  },
};

export function summarizeDistributionTelemetry(
  rows: readonly { event: string; count: number }[],
): {
  requests: number;
  transfersStarted: number;
  transferFailures: number;
  iphoneGuideVisits: number;
  observedStandaloneLaunches: number;
  authenticatedActivations: number;
  updateChecks: number;
  exactInstallsObservable: false;
} {
  const byEvent = new Map<string, number>();
  for (const row of rows) {
    byEvent.set(row.event, (byEvent.get(row.event) ?? 0) + row.count);
  }
  return {
    requests: byEvent.get("ANDROID_DOWNLOAD_REQUESTED") ?? 0,
    transfersStarted: byEvent.get("ANDROID_TRANSFER_STARTED") ?? 0,
    transferFailures: byEvent.get("ANDROID_TRANSFER_FAILED") ?? 0,
    iphoneGuideVisits: byEvent.get("IPHONE_INSTALL_PAGE_VIEW") ?? 0,
    observedStandaloneLaunches: byEvent.get("PWA_STANDALONE_LAUNCH") ?? 0,
    authenticatedActivations: byEvent.get("FIRST_AUTHENTICATED_ACTIVATION") ?? 0,
    updateChecks: byEvent.get("UPDATE_CHECK") ?? 0,
    exactInstallsObservable: false,
  };
}
