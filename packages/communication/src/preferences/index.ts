import type { CommChannelType, CommPurpose } from "../types/index.js";

export interface ChannelPreferenceMatrix {
  preferredLanguage: string;
  preferredChannels: CommChannelType[];
  enableAttendanceAlerts: boolean;
  enableFeeReminders: boolean;
  enableExamAlerts: boolean;
  enableHomeworkAlerts: boolean;
  enableTransportAlerts: boolean;
  enableLibraryAlerts: boolean;
  enableAnnouncements: boolean;
  enablePromotional: boolean;
}

export function isPurposeEnabledInPreferences(
  prefs: Partial<ChannelPreferenceMatrix> | null | undefined,
  purpose: CommPurpose,
): boolean {
  if (!prefs) {
    return purpose !== "PROMOTIONAL";
  }
  switch (purpose) {
    case "EMERGENCY":
      return true;
    case "ATTENDANCE":
      return prefs.enableAttendanceAlerts !== false;
    case "FEE_FINANCE":
      return prefs.enableFeeReminders !== false;
    case "EXAM_RESULT":
      return prefs.enableExamAlerts !== false;
    case "LMS_HOMEWORK":
      return prefs.enableHomeworkAlerts !== false;
    case "OPERATIONS_TRANSPORT":
      return prefs.enableTransportAlerts !== false;
    case "ANNOUNCEMENT":
      return prefs.enableAnnouncements !== false;
    case "GENERAL_SUPPORT":
      return true;
    case "PROMOTIONAL":
      return prefs.enablePromotional === true;
  }
}
