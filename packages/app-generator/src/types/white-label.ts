export const APPLICATION_FEATURE_KEYS = [
  "student",
  "parent",
  "teacher",
  "employee",
  "admin",
  "attendance",
  "fees",
  "examinations",
  "homework",
  "lms",
  "transport",
  "library",
  "hostel",
  "notifications",
  "communication",
] as const;

export type ApplicationFeatureKey = (typeof APPLICATION_FEATURE_KEYS)[number];

export interface ApplicationFeatureDescriptor {
  key: ApplicationFeatureKey;
  label: string;
  description: string;
  entitlementKey: string | null;
  category: "PORTAL" | "ACADEMIC" | "OPERATIONS" | "ENGAGEMENT";
  configurationMode: "RUNTIME" | "BUILD_AND_RUNTIME";
}

export const APPLICATION_FEATURE_CATALOG: readonly ApplicationFeatureDescriptor[] = [
  {
    key: "student",
    label: "Student portal",
    description: "Timetable, attendance, homework, quizzes, and published results.",
    entitlementKey: "student-management",
    category: "PORTAL",
    configurationMode: "RUNTIME",
  },
  {
    key: "parent",
    label: "Parent portal",
    description: "Multi-child academic monitoring, fees, receipts, and teacher communication.",
    entitlementKey: null,
    category: "PORTAL",
    configurationMode: "RUNTIME",
  },
  {
    key: "teacher",
    label: "Teacher portal",
    description: "Class attendance, homework publishing, review, and marks entry.",
    entitlementKey: "teacher-management",
    category: "PORTAL",
    configurationMode: "RUNTIME",
  },
  {
    key: "employee",
    label: "Employee workspace",
    description: "Check-in/check-out, leave requests, tasks, and private payslips.",
    entitlementKey: null,
    category: "PORTAL",
    configurationMode: "RUNTIME",
  },
  {
    key: "admin",
    label: "School admin mobile view",
    description: "Operational KPIs and authorized approval queue.",
    entitlementKey: null,
    category: "PORTAL",
    configurationMode: "RUNTIME",
  },
  {
    key: "attendance",
    label: "Attendance",
    description: "Daily/period student attendance and employee check-in.",
    entitlementKey: "attendance",
    category: "ACADEMIC",
    configurationMode: "RUNTIME",
  },
  {
    key: "fees",
    label: "Fees & payments",
    description: "Fee invoices, installments, receipts, and server-verified gateway checkout.",
    entitlementKey: "fees",
    category: "OPERATIONS",
    configurationMode: "RUNTIME",
  },
  {
    key: "examinations",
    label: "Examinations & results",
    description: "Exam schedule, admit cards, published report cards, and marks entry.",
    entitlementKey: "examinations",
    category: "ACADEMIC",
    configurationMode: "RUNTIME",
  },
  {
    key: "homework",
    label: "Homework",
    description: "Homework assignments, attachments, submissions, and feedback.",
    entitlementKey: "homework",
    category: "ACADEMIC",
    configurationMode: "RUNTIME",
  },
  {
    key: "lms",
    label: "Digital learning & quizzes",
    description: "Courses, chapters, private media playback, and timed online quizzes.",
    entitlementKey: "homework",
    category: "ACADEMIC",
    configurationMode: "RUNTIME",
  },
  {
    key: "transport",
    label: "Transport",
    description: "Routes, stops, boarding/drop updates, and transport staff rosters.",
    entitlementKey: "transport",
    category: "OPERATIONS",
    configurationMode: "RUNTIME",
  },
  {
    key: "library",
    label: "Library",
    description: "Book catalog, issued books, renewals, and librarian barcode tools.",
    entitlementKey: "library",
    category: "OPERATIONS",
    configurationMode: "RUNTIME",
  },
  {
    key: "hostel",
    label: "Hostel",
    description: "Hostel allocation, mess menu, leave, and warden attendance tools.",
    entitlementKey: "hostel",
    category: "OPERATIONS",
    configurationMode: "RUNTIME",
  },
  {
    key: "notifications",
    label: "Push & announcements",
    description: "Minimal-payload push alerts and in-app school notices.",
    entitlementKey: "mobile-app",
    category: "ENGAGEMENT",
    configurationMode: "BUILD_AND_RUNTIME",
  },
  {
    key: "communication",
    label: "Messaging & PTM",
    description: "Authorized guardian-teacher messaging and PTM schedules.",
    entitlementKey: null,
    category: "ENGAGEMENT",
    configurationMode: "RUNTIME",
  },
] as const;

export const BUILD_STAGE_STATES = [
  "DRAFT",
  "VALIDATING",
  "QUEUED",
  "PREPARING",
  "BUILDING",
  "SIGNING",
  "VERIFYING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
] as const;

export type BuildStageState = (typeof BUILD_STAGE_STATES)[number];

export const ANDROID_BUILD_PIPELINE_JOBS = [
  "mobile-app.validate-configuration",
  "mobile-app.generate-assets",
  "mobile-app.prepare-android-build",
  "mobile-app.compile-android",
  "mobile-app.sign-android",
  "mobile-app.verify-artifact",
  "mobile-app.store-artifact",
  "mobile-app.cleanup-build",
] as const;

export type AndroidBuildPipelineJob = (typeof ANDROID_BUILD_PIPELINE_JOBS)[number];

export interface BrandingAccessibilityResult {
  passed: boolean;
  primaryVsBackgroundContrast: number;
  buttonTextColorOnPrimary: "#000000" | "#FFFFFF";
  buttonTextContrastOnPrimary: number;
  bodyTextContrastOnBackground: number;
  darkAccentContrastOnDarkCard: number;
  warnings: string[];
  errors: string[];
}

export interface MobileAppPreviewCard {
  platform: "ANDROID" | "IPHONE_PWA";
  theme: "light" | "dark";
  routeKey: "login" | "student" | "parent" | "teacher" | "employee" | "navigation" | "icon" | "branding";
  title: string;
  subtitle: string;
  appName: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  isDemonstrationPreview: true;
  navigationTabs: string[];
  highlights: Array<{ label: string; value: string }>;
}

export interface BuildToolStatus {
  available: boolean;
  path: string | null;
  version: string | null;
}

export interface BuildEnvironmentPreflightReport {
  checkedAt: string;
  osPlatform: string;
  osRelease: string;
  cpuCount: number;
  ramTotalMb: number;
  ramFreeMb: number;
  diskFreeMb: number | null;
  androidSdkRoot: string | null;
  javaHome: string | null;
  androidBuildReady: boolean;
  signingReady: boolean;
  tools: {
    node: BuildToolStatus;
    pnpm: BuildToolStatus;
    java: BuildToolStatus;
    javac: BuildToolStatus;
    keytool: BuildToolStatus;
    gradle: BuildToolStatus;
    adb: BuildToolStatus;
    apksigner: BuildToolStatus;
    docker: BuildToolStatus;
  };
  missingPrerequisites: string[];
}

export interface UploadedAssetValidationResult {
  valid: boolean;
  mimeType: "image/png" | "image/jpeg" | "image/webp" | null;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  error: string | null;
}

export interface SigningKeySummary {
  id: string;
  provider: string;
  certificateFingerprint: string;
  ownershipDocumented: boolean;
  createdAt: string;
  rotatedAt: string | null;
}
