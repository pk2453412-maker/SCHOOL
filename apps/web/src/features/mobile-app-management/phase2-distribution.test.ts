import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SchoolAppDownloadPage } from "./SchoolAppDownloadPage";
import { SchoolAppSettings } from "./components";
import type { PublicSchoolApplication } from "@/server/mobile-app-distribution.service";

const buildPublicApp = (overrides: Partial<PublicSchoolApplication>): PublicSchoolApplication => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  applicationId: "22222222-2222-4222-8222-222222222222",
  schoolName: "Sunrise Public School",
  schoolSlug: "sunrise",
  applicationName: "Sunrise Public School",
  description: "Official school portal app",
  logoUrl: null,
  logoAssetId: null,
  theme: { primary: "#DC2626", background: "#FFFFFF", text: "#101828" },
  features: ["student", "parent", "fees"],
  supportEmail: "support@sunrise.example",
  supportPhone: "+91-9999999999",
  privacyPolicyUrl: "https://sunrise.example/privacy",
  termsUrl: "https://sunrise.example/terms",
  poweredByEnabled: true,
  androidReleaseId: "33333333-3333-4333-8333-333333333333",
  androidVersion: "1.2.0",
  androidSizeBytes: 24_117_248n,
  iphoneReleaseId: "44444444-4444-4444-8444-444444444444",
  iphoneVersion: "1.2.0",
  pwaStartUrl: "/app/sunrise/launch",
  ...overrides,
});

describe("Phase 2 Public School Download Page & School Portal Settings", () => {
  it("renders separate green Android and black iPhone installation options simultaneously across desktop/Android/iPhone", () => {
    const sunrise = buildPublicApp({});
    for (const ua of [
      "Mozilla/5.0 (Linux; Android 14)",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    ]) {
      const html = renderToStaticMarkup(
        createElement(SchoolAppDownloadPage, {
          app: sunrise,
          origin: "https://sunrise.example",
          userAgent: ua,
        }),
      );
      expect(html).toContain("Download for Android");
      expect(html).toContain("Direct APK download");
      expect(html).toContain("bg-green-700");
      expect(html).toContain("Install for iPhone");
      expect(html).toContain("Install using Safari");
      expect(html).toContain("bg-black");
      expect(html).not.toContain(".ipa");
      if (ua.includes("Windows NT")) {
        expect(html).toContain("/api/v1/public/school-app/qr");
      }
    }
  });

  it("shows independent unavailable platform messages without breaking the other platform (3-school isolation)", () => {
    const oxfordAndroidOnly = buildPublicApp({
      schoolName: "Oxford International School",
      schoolSlug: "oxford",
      applicationName: "Oxford International School",
      androidReleaseId: "aaaa1111-1111-4111-8111-111111111111",
      androidVersion: "2.0.0",
      iphoneReleaseId: null,
      iphoneVersion: null,
      pwaStartUrl: null,
    });
    const oxfordHtml = renderToStaticMarkup(
      createElement(SchoolAppDownloadPage, {
        app: oxfordAndroidOnly,
        origin: "https://oxford.example",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)",
      }),
    );
    expect(oxfordHtml).toContain("Download for Android");
    expect(oxfordHtml).toContain("iPhone application unavailable");
    expect(oxfordHtml).not.toContain("Sunrise");

    const greenValleyPwaOnly = buildPublicApp({
      schoolName: "Green Valley School",
      schoolSlug: "greenvalley",
      applicationName: "Green Valley School",
      androidReleaseId: null,
      androidVersion: null,
      androidSizeBytes: null,
      iphoneReleaseId: "bbbb1111-1111-4111-8111-111111111111",
      iphoneVersion: "1.0.5",
      pwaStartUrl: "/app/greenvalley/launch",
    });
    const gvHtml = renderToStaticMarkup(
      createElement(SchoolAppDownloadPage, {
        app: greenValleyPwaOnly,
        origin: "https://greenvalley.example",
        userAgent: "Mozilla/5.0 (Linux; Android 14)",
      }),
    );
    expect(gvHtml).toContain("Android application unavailable");
    expect(gvHtml).toContain("Install for iPhone");
  });

  it("renders school admin installation links, QR downloads, A4 poster link, and update request controls without exposing signing keys", () => {
    const html = renderToStaticMarkup(
      createElement(SchoolAppSettings, {
        applicationName: "Sunrise Public School",
        origin: "https://sunrise.example",
        androidVersion: "1.2.0",
        iphoneVersion: "1.2.0",
        releases: [{ platform: "ANDROID", status: "PUBLISHED", version: "1.2.0" }],
      }),
    );
    expect(html).toContain("https://sunrise.example/download-app");
    expect(html).toContain("/api/v1/school/mobile-app/print?format=pdf");
    expect(html).toContain("/api/v1/school/mobile-app/print?purpose=general&amp;format=png");
    expect(html).toContain("Request Branding Change or Application Update");
    expect(html.toLowerCase()).not.toContain("keystore");
  });

  it("renders release dates and release notes for published Android and iPhone releases", () => {
    const html = renderToStaticMarkup(
      createElement(SchoolAppDownloadPage, {
        app: buildPublicApp({
          androidPublishedAt: new Date("2026-12-10T10:00:00.000Z"),
          androidReleaseNotes: ["Faster attendance sync", "Updated timetable cards"],
          iphonePublishedAt: new Date("2026-12-11T10:00:00.000Z"),
          iphoneReleaseNotes: ["Safari Home Screen push alerts"],
        }),
        origin: "https://sunrise.example",
        userAgent: "Mozilla/5.0 (Linux; Android 14)",
      }),
    );
    expect(html).toContain("10 Dec 2026");
    expect(html).toContain("Faster attendance sync");
    expect(html).toContain("Updated timetable cards");
    expect(html).toContain("11 Dec 2026");
    expect(html).toContain("Safari Home Screen push alerts");
  });
});
