import { z } from "zod";

export const driverLostFoundSchema = z
  .object({
    tripId: z.string().uuid(),
    itemName: z.string().trim().min(2).max(120),
    category: z.enum(["BOOK_STATIONERY", "UNIFORM_BAG", "ELECTRONICS", "ID_CARD_KEYS", "BOTTLE_LUNCHBOX", "OTHER"]),
    seatOrArea: z.string().trim().max(80).optional(),
    description: z.string().trim().min(3).max(500),
    photoFileAssetId: z.string().uuid().optional().nullable(),
    handedToDesk: z.boolean().default(false),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const driverSafetyAckSchema = z
  .object({
    guidelineVersion: z.string().trim().min(2).max(40),
    acknowledgedRuleIds: z.array(z.string().trim().min(1).max(60)).min(1).max(20),
    notes: z.string().trim().max(300).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export const driverNotificationReadSchema = z
  .object({
    notificationId: z.string().uuid().optional(),
    markAll: z.boolean().default(false),
  })
  .strict();

export const driverProfileUpdateSchema = z
  .object({
    personalPhone: z.string().trim().min(6).max(32).optional(),
    personalEmail: z.string().trim().email().max(200).optional(),
    emergencyContactNote: z.string().trim().max(240).optional(),
  })
  .strict();

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const earthRadiusMeters = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
}

export interface RouteStopCoordinate {
  id: string;
  name: string;
  stopOrder: number;
  latitude: number | null;
  longitude: number | null;
}

export function evaluateStopGeofenceProximity(
  coords: { latitude: number; longitude: number } | null | undefined,
  stops: readonly RouteStopCoordinate[],
  thresholdMeters = 150,
): {
  nearestStop: RouteStopCoordinate | null;
  distanceMeters: number | null;
  isWithinGeofence: boolean;
} {
  if (!coords || stops.length === 0) {
    return { nearestStop: null, distanceMeters: null, isWithinGeofence: false };
  }
  let nearest: RouteStopCoordinate | null = null;
  let minDistance = Number.POSITIVE_INFINITY;
  for (const stop of stops) {
    if (typeof stop.latitude !== "number" || typeof stop.longitude !== "number") continue;
    const dist = haversineDistanceMeters(coords.latitude, coords.longitude, stop.latitude, stop.longitude);
    if (dist < minDistance) {
      minDistance = dist;
      nearest = stop;
    }
  }
  if (!nearest || !Number.isFinite(minDistance)) {
    return { nearestStop: null, distanceMeters: null, isWithinGeofence: false };
  }
  return {
    nearestStop: nearest,
    distanceMeters: minDistance,
    isWithinGeofence: minDistance <= thresholdMeters,
  };
}

export function detectRouteDeviation(
  coords: { latitude: number; longitude: number } | null | undefined,
  stops: readonly RouteStopCoordinate[],
  corridorThresholdMeters = 1200,
): { offRoute: boolean; nearestStopDistanceMeters: number | null } {
  const proximity = evaluateStopGeofenceProximity(coords, stops, corridorThresholdMeters);
  if (proximity.distanceMeters === null) {
    return { offRoute: false, nearestStopDistanceMeters: null };
  }
  return {
    offRoute: proximity.distanceMeters > corridorThresholdMeters,
    nearestStopDistanceMeters: proximity.distanceMeters,
  };
}

export function computeStopSmartEtaMinutes(
  coords: { latitude: number; longitude: number } | null | undefined,
  targetStop: RouteStopCoordinate | null | undefined,
  speedKph?: number | null,
): { distanceKm: number | null; etaMinutes: number | null } {
  if (
    !coords ||
    !targetStop ||
    typeof targetStop.latitude !== "number" ||
    typeof targetStop.longitude !== "number"
  ) {
    return { distanceKm: null, etaMinutes: null };
  }
  const distanceMeters = haversineDistanceMeters(
    coords.latitude,
    coords.longitude,
    targetStop.latitude,
    targetStop.longitude,
  );
  const distanceKm = Number((distanceMeters / 1000).toFixed(2));
  const effectiveSpeedKph =
    typeof speedKph === "number" && Number.isFinite(speedKph) && speedKph >= 5 ? speedKph : 25;
  const etaMinutes = Math.max(1, Math.round((distanceKm / effectiveSpeedKph) * 60));
  return { distanceKm, etaMinutes };
}

export function evaluateDriverFatigueReminder(
  actualDepartAtIso: string | null | undefined,
  thresholdMinutes = 180,
  now = new Date(),
): { continuousMinutes: number; reminderRequired: boolean } {
  if (!actualDepartAtIso) return { continuousMinutes: 0, reminderRequired: false };
  const departMs = Date.parse(actualDepartAtIso);
  if (!Number.isFinite(departMs) || now.getTime() < departMs) {
    return { continuousMinutes: 0, reminderRequired: false };
  }
  const continuousMinutes = Math.floor((now.getTime() - departMs) / 60_000);
  return {
    continuousMinutes,
    reminderRequired: continuousMinutes >= thresholdMinutes,
  };
}
