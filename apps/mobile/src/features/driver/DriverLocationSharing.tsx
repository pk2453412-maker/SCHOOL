import React, { useEffect, useRef, useState } from "react";
import { AppState, Platform, View } from "react-native";
import type * as LocationTypes from "expo-location";
import type * as TaskManagerTypes from "expo-task-manager";
import { requireOptionalNativeModule } from "expo-modules-core";
import { create } from "zustand";
import { MobileApiError, mobileApi } from "@/api/session-client";
import { AppButton, AppText, useAppTheme } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { isDriverLocationFresh, type DriverLocationSharingState } from "./driver-location-state";

function getLocation(): typeof LocationTypes | null {
  try {
    if (!requireOptionalNativeModule("ExpoLocation")) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-location") as typeof LocationTypes;
  } catch {
    return null;
  }
}

function getTaskManager(): typeof TaskManagerTypes | null {
  try {
    if (!requireOptionalNativeModule("ExpoTaskManager")) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-task-manager") as typeof TaskManagerTypes;
  } catch {
    return null;
  }
}

const task = "arclivo-driver-trip-location";
type Consent = { tripId: string; epoch: number; background: boolean };
const useSharing = create<{
  consent: Consent | null;
  state: DriverLocationSharingState;
  expiresAt: number;
  recordedAt: string;
}>(() => ({ consent: null, state: "off", expiresAt: 0, recordedAt: "" }));

let latestSample = 0;
let sending = false;

function currentConsent() {
  const consent = useSharing.getState().consent;
  if (!consent || useAuthStore.getState().workspaceEpoch !== consent.epoch) return null;
  return consent;
}

async function sendLocation(location: LocationTypes.LocationObject) {
  const consent = currentConsent();
  if (!consent || sending || location.timestamp < latestSample + 15_000) return;
  const accuracy = location.coords.accuracy;
  if (!accuracy || accuracy > 150 || Date.now() - location.timestamp > 90_000) {
    useSharing.setState({ state: "weak" });
    return;
  }
  sending = true;
  latestSample = location.timestamp;
  try {
    const response = await mobileApi.post<{ recordedAt: string; expiresAt: string }>(
      "/api/v1/school/transport/driver/trips/" + consent.tripId + "/location",
      {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy,
        timestamp: location.timestamp,
      },
      { maxTransientRetries: 0 },
    );
    if (currentConsent() === consent) {
      useSharing.setState({
        state: "sent",
        expiresAt: Date.parse(response.expiresAt),
        recordedAt: response.recordedAt,
      });
    }
  } catch (error) {
    if (currentConsent() === consent) {
      if (
        error instanceof MobileApiError &&
        [
          "DRIVER_WORKFLOW_CONFLICT",
          "TRIP_ASSIGNMENT_FORBIDDEN",
          "TRIP_NOT_FOUND",
          "DRIVER_LOCATION_DISABLED",
        ].includes(error.code ?? "")
      ) {
        stopDriverLocation();
      } else if (error instanceof MobileApiError && error.code === "DRIVER_LOCATION_STALE") {
        useSharing.setState({ state: "weak" });
      } else useSharing.setState({ state: "pending" });
    }
  } finally {
    sending = false;
  }
}

async function stopNativeTracking() {
  const Location = getLocation();
  if (Location && Platform.OS === "android" && (await Location.hasStartedLocationUpdatesAsync(task))) {
    await Location.stopLocationUpdatesAsync(task);
  }
}

const initialTaskManager = getTaskManager();
if (Platform.OS === "android" && initialTaskManager && !initialTaskManager.isTaskDefined(task)) {
  initialTaskManager.defineTask<{ locations: LocationTypes.LocationObject[] }>(
    task,
    async ({ data, error }) => {
      if (!currentConsent()) {
        await stopNativeTracking().catch(() => undefined);
        return;
      }
      if (error) {
        useSharing.setState({ state: "unavailable" });
        return;
      }
      const sample = data?.locations.at(-1);
      if (sample) await sendLocation(sample);
    },
  );
}

export function stopDriverLocation() {
  useSharing.setState({ consent: null, state: "off", expiresAt: 0, recordedAt: "" });
  void stopNativeTracking().catch(() => {
    useSharing.setState({ state: "unavailable" });
  });
}

export function useDriverLocationIsLive(tripId?: string): boolean {
  const consent = useSharing((state) => state.consent);
  const state = useSharing((sharing) => sharing.state);
  const expiresAt = useSharing((sharing) => sharing.expiresAt);
  const workspaceEpoch = useAuthStore((auth) => auth.workspaceEpoch);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!tripId || consent?.tripId !== tripId) return;
    const timer = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(timer);
  }, [consent?.tripId, tripId]);

  return isDriverLocationFresh({
    tripId,
    consentTripId: consent?.tripId,
    consentEpoch: consent?.epoch,
    workspaceEpoch,
    state,
    expiresAt,
    now,
  });
}

export function DriverLocationController() {
  const consent = useSharing((state) => state.consent);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const foreground = useRef<LocationTypes.LocationSubscription | null>(null);

  useEffect(() => {
    const Location = getLocation();
    if (!Location) return;
    if (!consent || consent.epoch !== epoch) {
      if (consent) stopDriverLocation();
      void stopNativeTracking().catch(() => undefined);
      return;
    }
    let live = true;
    let revision = 0;
    const stopForeground = () => {
      revision++;
      foreground.current?.remove();
      foreground.current = null;
    };
    const startForeground = async () => {
      const current = ++revision;
      const subscription = await Location!.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 25,
          timeInterval: 15_000,
        },
        (sample) => {
          if (AppState.currentState === "active") void sendLocation(sample);
        },
      );
      if (!live || current !== revision || !currentConsent()) subscription.remove();
      else foreground.current = subscription;
    };

    async function start() {
      latestSample = 0;
      const permission = await Location!.getForegroundPermissionsAsync();
      if (!live) return;
      if (!permission.granted) {
        useSharing.setState({ state: "denied" });
        return;
      }
      if (!(await Location!.hasServicesEnabledAsync())) {
        useSharing.setState({ state: "unavailable" });
        return;
      }
      if (!live) return;
      if (Platform.OS === "android") {
        const background = consent?.background && (await Location!.getBackgroundPermissionsAsync());
        if (!live) return;
        if (background && background.granted) {
          if (!(await Location!.hasStartedLocationUpdatesAsync(task))) {
            await Location!.startLocationUpdatesAsync(task, {
              accuracy: Location!.Accuracy.Balanced,
              distanceInterval: 25,
              timeInterval: 15_000,
              foregroundService: {
                notificationTitle: "School trip location sharing",
                notificationBody: "This active trip is sharing location with school transport.",
                killServiceOnDestroy: true,
              },
            });
          }
          if (!live) await stopNativeTracking();
          return;
        }
      }
      if (AppState.currentState === "active") await startForeground();
    }

    const handleError = () => {
      if (live) useSharing.setState({ state: "unavailable" });
    };
    void start().catch(handleError);
    const appState = AppState.addEventListener("change", (state) => {
      stopForeground();
      if (state !== "active") return;
      void (async () => {
        if (Platform.OS === "android" && (await Location!.hasStartedLocationUpdatesAsync(task)))
          return;
        if (live && !foreground.current && (await Location!.getForegroundPermissionsAsync()).granted)
          await startForeground();
      })().catch(handleError);
    });
    return () => {
      live = false;
      appState.remove();
      stopForeground();
      void stopNativeTracking().catch(() => undefined);
    };
  }, [consent, epoch]);

  return null;
}

export function DriverLocationControls({
  tripId,
  enabled,
  active,
}: {
  tripId: string;
  enabled: boolean;
  active: boolean;
}) {
  const { language } = useAppLocale();
  const { spacing } = useAppTheme();
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const consent = useSharing((state) => state.consent);
  const { state, recordedAt, expiresAt } = useSharing();
  const ownTrip = consent?.tripId === tripId;
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ownTrip && (!active || !enabled)) stopDriverLocation();
  }, [active, enabled, ownTrip]);

  useEffect(() => {
    if (!ownTrip) return;
    const refresh = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(refresh);
  }, [ownTrip]);

  async function start(background: boolean) {
    const Location = getLocation();
    if (!Location) {
      useSharing.setState({ state: "unavailable" });
      return;
    }
    setBusy(true);
    try {
      const foreground = await Location.requestForegroundPermissionsAsync();
      if (!foreground.granted) {
        useSharing.setState({ state: "denied" });
        return;
      }
      let backgroundGranted = false;
      if (background && Platform.OS === "android") {
        try {
          backgroundGranted = (await Location.requestBackgroundPermissionsAsync()).granted;
        } catch {
          backgroundGranted = false;
        }
      }
      if (useAuthStore.getState().workspaceEpoch === epoch) {
        useSharing.setState({
          consent: { tripId, epoch, background: backgroundGranted },
          state:
            background && Platform.OS === "android" && !backgroundGranted
              ? "foreground-only"
              : "waiting",
          expiresAt: 0,
          recordedAt: "",
        });
      }
    } catch {
      useSharing.setState({ state: "unavailable" });
    } finally {
      setBusy(false);
    }
  }

  if (!active || !enabled) return null;
  const sharingStatus = {
    off: tr("Location sharing is off", "लोकेशन शेयरिंग बंद है"),
    waiting: tr("Waiting for location", "लोकेशन की प्रतीक्षा"),
    "foreground-only": tr(
      "Background permission not granted. Sharing works while the app is open.",
      "बैकग्राउंड अनुमति नहीं मिली। ऐप खुला होने पर लोकेशन साझा होगी।",
    ),
    denied: tr("Location permission required", "लोकेशन अनुमति आवश्यक"),
    weak: tr("GPS accuracy is too weak", "GPS सटीकता कम है"),
    unavailable: tr("Location unavailable", "लोकेशन उपलब्ध नहीं"),
    pending: tr(
      "Location update failed. Check the connection and trip status.",
      "लोकेशन अपडेट असफल। कनेक्शन और यात्रा स्थिति देखें।",
    ),
    sent:
      expiresAt > now
        ? tr("Location shared", "लोकेशन साझा हुई")
        : tr("Location update delayed", "लोकेशन अपडेट में देरी"),
  }[state];
  const foregroundOnly =
    ownTrip &&
    Platform.OS === "android" &&
    !consent?.background &&
    state !== "foreground-only" &&
    state !== "denied" &&
    state !== "unavailable";
  const status = foregroundOnly
    ? `${tr(
        "Foreground only: sharing pauses when the app is not open.",
        "केवल ऐप खुला होने पर: ऐप बंद या बैकग्राउंड में जाने पर लोकेशन रुक जाएगी।",
      )} · ${sharingStatus}`
    : sharingStatus;

  return (
    <View style={{ gap: spacing.xs }}>
      <AppText>
        {status}
        {recordedAt && ownTrip ? " · " + new Date(recordedAt).toLocaleTimeString() : ""}
      </AppText>
      {ownTrip ? (
        <AppButton
          label={tr("Stop location sharing", "लोकेशन शेयरिंग बंद करें")}
          variant="secondary"
          onPress={stopDriverLocation}
        />
      ) : (
        <>
          <AppButton
            label={tr("Share location while app is open", "ऐप खुला हो तब लोकेशन साझा करें")}
            loading={busy}
            onPress={() => void start(false)}
          />
          {Platform.OS === "android" ? (
            <AppButton
              label={tr("Share location during navigation", "नेविगेशन के दौरान लोकेशन साझा करें")}
              variant="secondary"
              loading={busy}
              onPress={() => void start(true)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}
