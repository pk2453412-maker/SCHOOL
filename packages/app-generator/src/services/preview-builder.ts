import { contrastTextColor } from "../branding/branding";
import type { MobileAppPreviewCard } from "../types/white-label";

export interface PreviewGenerationInput {
  schoolName: string;
  schoolCode: string;
  applicationName: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  darkThemeEnabled: boolean;
  androidPackage: string;
  version: string;
  versionCode: number;
  enabledFeatures: string[];
}

export function buildApplicationPreviews(input: PreviewGenerationInput): MobileAppPreviewCard[] {
  const platforms: Array<"ANDROID" | "IPHONE_PWA"> = ["ANDROID", "IPHONE_PWA"];
  const themes: Array<"light" | "dark"> = input.darkThemeEnabled ? ["light", "dark"] : ["light"];
  const previews: MobileAppPreviewCard[] = [];

  for (const platform of platforms) {
    for (const theme of themes) {
      const bg = theme === "dark" ? "#09090B" : input.backgroundColor || "#F8FAFC";
      const fg = theme === "dark" ? "#FAFAFA" : "#101828";
      const accent = theme === "dark" ? "#818CF8" : input.primaryColor;
      const platformLabel = platform === "ANDROID" ? "Android APK" : "iPhone PWA";

      previews.push(
        {
          platform,
          theme,
          routeKey: "login",
          title: `${input.applicationName} Sign In`,
          subtitle: `School-locked authentication (${input.schoolCode}) · ${platformLabel}`,
          appName: input.applicationName,
          shortName: input.shortName,
          primaryColor: accent,
          secondaryColor: input.secondaryColor,
          backgroundColor: bg,
          textColor: fg,
          isDemonstrationPreview: true,
          navigationTabs: [],
          highlights: [
            { label: "Bound school", value: `${input.schoolName} (${input.schoolCode})` },
            { label: "Identifier", value: platform === "ANDROID" ? input.androidPackage : `/app/${input.shortName.toLowerCase()}/launch` },
            { label: "Version", value: `${input.version} (${input.versionCode})` },
          ],
        },
        {
          platform,
          theme,
          routeKey: "student",
          title: "Student Dashboard",
          subtitle: "Timetable, homework, attendance, and results (demonstration preview)",
          appName: input.applicationName,
          shortName: input.shortName,
          primaryColor: accent,
          secondaryColor: input.secondaryColor,
          backgroundColor: bg,
          textColor: fg,
          isDemonstrationPreview: true,
          navigationTabs: ["Home", "Learning", "Calendar", "Results", "More"],
          highlights: [
            { label: "Sample attendance", value: "Demo preview data" },
            { label: "Active modules", value: String(input.enabledFeatures.length) },
            { label: "Button contrast", value: contrastTextColor(accent) },
          ],
        },
        {
          platform,
          theme,
          routeKey: "parent",
          title: "Parent Dashboard",
          subtitle: "Guardian child selector, fees, notices, and attendance (demonstration preview)",
          appName: input.applicationName,
          shortName: input.shortName,
          primaryColor: accent,
          secondaryColor: input.secondaryColor,
          backgroundColor: bg,
          textColor: fg,
          isDemonstrationPreview: true,
          navigationTabs: ["Home", "Academics", "Fees", "Messages", "More"],
          highlights: [
            { label: "Linked children", value: "Verified guardian scope" },
            { label: "Payments", value: input.enabledFeatures.includes("fees") ? "Enabled" : "Disabled" },
          ],
        },
        {
          platform,
          theme,
          routeKey: "teacher",
          title: "Teacher Workspace",
          subtitle: "Classes, attendance roster, homework, and marks entry (demonstration preview)",
          appName: input.applicationName,
          shortName: input.shortName,
          primaryColor: accent,
          secondaryColor: input.secondaryColor,
          backgroundColor: bg,
          textColor: fg,
          isDemonstrationPreview: true,
          navigationTabs: ["Home", "Classes", "Attendance", "Homework", "More"],
          highlights: [
            { label: "Classroom scope", value: "Assigned sections only" },
            { label: "Attendance", value: input.enabledFeatures.includes("attendance") ? "Enabled" : "Disabled" },
          ],
        },
        {
          platform,
          theme,
          routeKey: "employee",
          title: "Employee Workspace",
          subtitle: "Check-in/check-out, leave requests, tasks, and payslips (demonstration preview)",
          appName: input.applicationName,
          shortName: input.shortName,
          primaryColor: accent,
          secondaryColor: input.secondaryColor,
          backgroundColor: bg,
          textColor: fg,
          isDemonstrationPreview: true,
          navigationTabs: ["Home", "Attendance", "Tasks", "Leave", "More"],
          highlights: [
            { label: "Self-service", value: input.enabledFeatures.includes("employee") ? "Enabled" : "Disabled" },
          ],
        },
      );
    }
  }

  return previews;
}
