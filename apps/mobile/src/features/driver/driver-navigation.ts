import { Linking, Platform } from "react-native";

export interface NavigationStopTarget {
  stopName: string;
  latitude: number | null;
  longitude: number | null;
}

/**
 * Privacy-preserving external navigation handoff: opens only bus stop coordinates
 * and the public stop label, never student home addresses or student names.
 */
export function buildExternalStopNavigationUrl(target: NavigationStopTarget): string | null {
  if (typeof target.latitude !== "number" || typeof target.longitude !== "number") {
    return null;
  }
  const latLng = `${target.latitude.toFixed(6)},${target.longitude.toFixed(6)}`;
  const label = encodeURIComponent(target.stopName || "School Bus Stop");
  if (Platform.OS === "ios") {
    return `https://maps.apple.com/?daddr=${latLng}&q=${label}&dirflg=d`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${latLng}&travelmode=driving`;
}

export async function openExternalStopNavigation(target: NavigationStopTarget): Promise<boolean> {
  const url = buildExternalStopNavigationUrl(target);
  if (!url) return false;
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) return false;
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

export function buildVoiceGuidanceCue(input: {
  language: "en" | "hi";
  stopOrder: number;
  stopName: string;
  direction: "PICKUP" | "DROP" | string;
  studentCount: number;
}): string {
  if (input.language === "hi") {
    return `अगला स्टॉप ${input.stopOrder}: ${input.stopName}। ${input.direction === "PICKUP" ? "पिकअप" : "ड्रॉप"} के लिए ${input.studentCount} छात्र निर्धारित हैं।`;
  }
  return `Next stop ${input.stopOrder}: ${input.stopName}. ${input.studentCount} student(s) scheduled for ${input.direction === "PICKUP" ? "pickup" : "drop"}.`;
}

export function speakGuidanceIfSupported(text: string, language: "en" | "hi"): boolean {
  try {
    const synth =
      typeof globalThis !== "undefined" && "speechSynthesis" in globalThis
        ? (globalThis as { speechSynthesis?: { speak: (u: unknown) => void; cancel?: () => void } }).speechSynthesis
        : undefined;
    const Utterance =
      typeof globalThis !== "undefined" && "SpeechSynthesisUtterance" in globalThis
        ? (globalThis as { SpeechSynthesisUtterance?: new (t: string) => { lang: string } }).SpeechSynthesisUtterance
        : undefined;
    if (!synth || !Utterance) return false;
    synth.cancel?.();
    const utterance = new Utterance(text);
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
