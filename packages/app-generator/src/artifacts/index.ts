export type UpdateChangeScope = "RUNTIME_UPDATE" | "PWA_UPDATE" | "ANDROID_NATIVE_UPDATE";

export type UpdateChangeCategory =
  | "announcements"
  | "module_toggle"
  | "dashboard_data"
  | "theme_colors"
  | "web_portal_ui"
  | "pwa_static_assets"
  | "app_icon"
  | "android_package"
  | "native_permissions"
  | "native_dependencies";

const CATEGORY_TO_SCOPE: Record<UpdateChangeCategory, UpdateChangeScope> = {
  announcements: "RUNTIME_UPDATE",
  module_toggle: "RUNTIME_UPDATE",
  dashboard_data: "RUNTIME_UPDATE",
  theme_colors: "RUNTIME_UPDATE",
  web_portal_ui: "PWA_UPDATE",
  pwa_static_assets: "PWA_UPDATE",
  app_icon: "ANDROID_NATIVE_UPDATE",
  android_package: "ANDROID_NATIVE_UPDATE",
  native_permissions: "ANDROID_NATIVE_UPDATE",
  native_dependencies: "ANDROID_NATIVE_UPDATE",
};

export function classifyUpdateImpact(categories: readonly UpdateChangeCategory[]): {
  scope: UpdateChangeScope;
  requiresAndroidRebuild: boolean;
  requiresPwaRefresh: boolean;
  reason: string;
} {
  if (categories.some((c) => CATEGORY_TO_SCOPE[c] === "ANDROID_NATIVE_UPDATE")) {
    return {
      scope: "ANDROID_NATIVE_UPDATE",
      requiresAndroidRebuild: true,
      requiresPwaRefresh: false,
      reason: "Native icon, package, permissions, or native dependency changes require a newly compiled signed APK.",
    };
  }
  if (categories.some((c) => CATEGORY_TO_SCOPE[c] === "PWA_UPDATE")) {
    return {
      scope: "PWA_UPDATE",
      requiresAndroidRebuild: false,
      requiresPwaRefresh: true,
      reason: "Web UI or static asset updates ship through web deployment and versioned PWA manifest/service worker assets.",
    };
  }
  return {
    scope: "RUNTIME_UPDATE",
    requiresAndroidRebuild: false,
    requiresPwaRefresh: false,
    reason: "Runtime announcements, feature toggles, and portal data update immediately via API without rebuilding APKs.",
  };
}
