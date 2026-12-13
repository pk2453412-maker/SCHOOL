import * as LocalAuthentication from "expo-local-authentication";

export interface BiometricAvailability {
  supported: boolean;
  enrolled: boolean;
  types: string[];
}

export async function checkBiometricAvailability(): Promise<BiometricAvailability> {
  try {
    const [hasHardware, isEnrolled, authTypes] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const labels = authTypes.map((type) => {
      if (type === LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) return "Face ID";
      if (type === LocalAuthentication.AuthenticationType.FINGERPRINT) return "Fingerprint";
      if (type === LocalAuthentication.AuthenticationType.IRIS) return "Iris";
      return "Biometric";
    });
    return { supported: hasHardware, enrolled: isEnrolled, types: labels };
  } catch {
    return { supported: false, enrolled: false, types: [] };
  }
}

/**
 * Local convenience lock only. Never replaces server token validation or RBAC,
 * and never reads, stores, or transmits raw biometric material.
 */
export async function promptBiometricUnlock(reason = "Unlock Arclivo School Cloud"): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const availability = await checkBiometricAvailability();
    if (!availability.supported || !availability.enrolled) {
      return {
        success: false,
        error: "Device biometric lock is not configured on this device.",
      };
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      fallbackLabel: "Use device passcode",
      disableDeviceFallback: false,
      cancelLabel: "Cancel",
    });
    if (result.success) {
      return { success: true };
    }
    return {
      success: false,
      error: result.error ?? "Biometric verification was cancelled.",
    };
  } catch {
    return {
      success: false,
      error: "Biometric prompt is unavailable in this environment.",
    };
  }
}
