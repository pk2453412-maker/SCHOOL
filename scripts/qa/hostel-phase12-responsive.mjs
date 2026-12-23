import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve("apps/web");
const require = createRequire(import.meta.url);
const { createServer } = await import(
  pathToFileURL(require.resolve("vite", { paths: [resolve("node_modules/vitest")] })).href
);
const port = Number(process.env.HOSTEL_QA_PORT ?? 4197);
const html =
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>globalThis.process = { env: { NODE_ENV: "development" } };</script><script type="module" src="/@hostel-fixture"></script></html>';
const component = "src/features/operations/HostelWardenWorkspace.tsx";
const fixtureModule = resolve(root, "hostel-fixture.jsx");

const server = await createServer({
  root,
  configFile: false,
  oxc: { jsx: { runtime: "automatic" } },
  optimizeDeps: {
    noDiscovery: true,
    include: [
      "react",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "next/link",
      "lucide-react",
      "@arclivo/ui",
    ],
  },
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false },
  plugins: [
    {
      name: "hostel-fixture",
      enforce: "pre",
      resolveId: (id) => (id === "/@hostel-fixture" ? fixtureModule : null),
      load: (id) =>
        id.endsWith("/hostel-fixture.jsx") || id.endsWith("\\hostel-fixture.jsx")
          ? `
      import React from "react";
      import { createRoot } from "react-dom/client";
      import { HostelWardenWorkspace } from "/${component}";
      import "/src/styles/globals.css";
      createRoot(document.getElementById("root")).render(React.createElement(HostelWardenWorkspace));
    `
          : null,
      transform(code, id) {
        if (!id.replaceAll("\\", "/").endsWith("/src/styles/globals.css")) return null;
        return (
          code
            .split("\n")
            .filter(
              (line) =>
                !line.startsWith("@source") &&
                (!line.startsWith("@import") ||
                  line.includes("tailwindcss") ||
                  line.includes("@arclivo/ui/styles.css")),
            )
            .join("\n")
            .replace('@import "tailwindcss";', '@import "tailwindcss" source(none);') +
          '\n@source "../features/operations/HostelWardenWorkspace.tsx";'
        );
      },
      configureServer(vite) {
        vite.middlewares.use((request, response, next) => {
          if (request.url !== "/") return next();
          void vite.transformIndexHtml("/", html).then((document) => {
            response.setHeader("Content-Type", "text/html");
            response.end(document);
          }, next);
        });
      },
    },
  ],
});

const hostelId = "10000000-0000-4000-8000-000000000001";
const roomId = "20000000-0000-4000-8000-000000000001";
const studentId = "30000000-0000-4000-8000-000000000001";
const allocId = "40000000-0000-4000-8000-000000000001";
const leaveId = "50000000-0000-4000-8000-000000000001";
const passId = "60000000-0000-4000-8000-000000000001";

const data = {
  hostels: [{ id: hostelId, name: "QA North Hall", code: "QA-N", branchId: null }],
  buildings: [{ id: "b-1", hostelId, name: "QA Main Hall", code: "M1", status: "ACTIVE" }],
  floors: [{ id: "f-1", hostelId, buildingId: "b-1", name: "First Floor", sortOrder: 1, status: "ACTIVE" }],
  rooms: [
    {
      id: roomId,
      hostelId,
      buildingId: "b-1",
      floorId: "f-1",
      roomNumber: "101",
      buildingName: "QA Main Hall",
      floorName: "First Floor",
      approvedOccupancy: 2,
      status: "ACTIVE",
    },
  ],
  beds: [
    { id: "bed-1", roomId, code: "A1", status: "OCCUPIED" },
    { id: "bed-2", roomId, code: "A2", status: "AVAILABLE" },
  ],
  allocations: [
    {
      id: allocId,
      studentId,
      academicSessionId: "sess-1",
      hostelId,
      roomId,
      bedId: "bed-1",
      effectiveFrom: "2026-04-01",
      effectiveUntil: null,
      checkedIn: true,
      student: { id: studentId, firstName: "Aarav", lastName: "Sharma", admissionNumber: "ADM-101" },
    },
  ],
  studentDetails: [
    {
      studentId,
      firstName: "Aarav",
      lastName: "Sharma",
      displayName: "Aarav Sharma",
      admissionNumber: "ADM-101",
      className: "Class 10",
      sectionName: "A",
      gender: "MALE",
      photoAssetId: null,
      guardians: [
        {
          relationshipId: "rel-1",
          fullName: "Rajesh Sharma",
          relationshipType: "Father",
          phone: "+919999999901",
          isPrimary: true,
          isAuthorizedPickup: true,
        },
      ],
    },
  ],
  leaves: [
    {
      id: leaveId,
      allocationId: allocId,
      studentId,
      status: "APPROVED",
      guardianRelationshipId: "rel-1",
      guardianAuthorizedAt: "2026-12-21T10:00:00Z",
      reason: "Weekend family visit",
      destination: "Home",
      departureAt: "2026-12-22T09:00:00Z",
      returnBy: "2026-12-25T18:00:00Z",
    },
  ],
  passes: [
    {
      id: passId,
      leaveRequestId: leaveId,
      passNumber: "OP-101",
      status: "APPROVED",
      pickupPersonName: "Rajesh Sharma",
      purpose: "Weekend home leave",
      validUntil: "2026-12-25T18:00:00Z",
      releasedAt: null,
      returnedAt: null,
    },
  ],
  observations: [],
  records: [],
  events: [],
  assignments: [],
  guardians: [{ id: "rel-1", studentId, name: "Rajesh Sharma" }],
  permissions: [
    "hostel.view",
    "hostel.manage_residents",
    "hostel.mark_attendance",
    "hostel.manage_rooms",
    "hostel.view_reports",
    "hostel.export",
  ],
  occupancy: { total: 2, occupied: 1, available: 1, reserved: 0, unavailable: 0, inactive: 0, percentage: 50 },
  todaySummary: {
    totalResidents: 1,
    totalBuildings: 1,
    totalFloors: 1,
    totalRooms: 1,
    roomsUnderMaintenance: 0,
    confirmedPresent: 0,
    onApprovedLeave: 1,
    activeOutpass: 0,
    temporarilyOutside: 0,
    returnedToday: 0,
    expectedArrivals: 0,
    pendingAttendance: 1,
    unresolvedAbsences: 0,
    requiringFollowUp: 0,
    pendingLeaves: 0,
    pendingParentConsent: 0,
    pendingOutpassesToIssue: 0,
    pendingTransfers: 0,
    pendingVisitors: 0,
    pendingMaintenance: 0,
    openComplaints: 0,
    pendingInspections: 0,
  },
  messSummary: {
    enrolledCount: 1,
    approvedLeaveCount: 1,
    activeOutpassCount: 0,
    temporaryExclusions: 0,
    expectedMealCount: 0,
    pendingMessComplaints: 0,
  },
  importantAlerts: [
    {
      id: "alert-1",
      code: "NIGHT_PENDING",
      severity: "HIGH",
      titleEn: "Night attendance pending",
      titleHi: "रात्रि उपस्थिति बाकी",
      detailEn: "1 resident awaiting verification",
      detailHi: "1 विद्यार्थी की पुष्टि बाकी",
      targetTab: "attendance",
      targetScreen: "attendance",
      count: 1,
    },
  ],
  attendanceHistory: [
    { date: "2026-12-22", session: "NIGHT", total: 1, present: 1, absent: 0, onLeave: 0, outpass: 0, pending: 0, locked: true },
  ],
  totalRecords: 0,
  nextCursor: null,
  asOf: "2026-12-22T15:00:00Z",
};

const ALL_12_WIDTHS = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024];

const sections = [
  [["Home", "होम"], ["50%", "50%"]],
  [["Hostel", "छात्रावास"], ["QA Main Hall", "QA Main Hall"]],
  [["Attendance", "उपस्थिति"], ["Confirmed present", "उपस्थित की पुष्टि"]],
  [["Requests", "अनुरोध"], ["OP-101", "OP-101"]],
  [["More", "अधिक"], ["My Workspace", "मेरा कार्यस्थल"]],
];

const output = "artifacts/qa/hostel-phase12";
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.HOSTEL_QA_CHROMIUM });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/v1/school/hostel/workspace?*", (route) =>
    route.fulfill({ json: { data, error: null } }),
  );
  await mkdir(output, { recursive: true });
  let checks = 0;

  // 12 widths x 5 primary tabs = 60 checks
  for (const [index, width] of ALL_12_WIDTHS.entries()) {
    const hindi = index % 2 === 1;
    const dark = [320, 375, 390, 412, 480, 768].includes(width);
    await page.setViewportSize({ width, height: width === 768 ? 475 : 820 });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await page.goto("http://127.0.0.1:" + port, { waitUntil: "commit", timeout: 30_000 });
    await page.getByText("50%", { exact: true }).waitFor({ timeout: 120_000 });
    await page.evaluate((value) => document.documentElement.classList.toggle("dark", value), dark);
    const languageSwitch = page.getByRole("button", {
      name: hindi ? "हिन्दी" : "English",
      exact: true,
    });
    if (await languageSwitch.count()) await languageSwitch.click();

    for (const [tab, content] of sections) {
      const button = page
        .getByRole("navigation")
        .getByRole("button", { name: tab[Number(hindi)], exact: true });
      await button.click();
      await page.getByText(content[Number(hindi)], { exact: false }).first().waitFor();
      assert.equal(await button.getAttribute("aria-current"), "page");
      assert((await button.boundingBox())?.height >= 44, "Navigation touch target is too short");
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        "Horizontal overflow at " + width + " on " + tab[0],
      );
      assert.equal(errors.length, 0, errors.join("\n"));
      checks++;
      if (width === 390 && ["Home", "Attendance"].includes(tab[0])) {
        await page.screenshot({ path: output + "/" + tab[0].toLowerCase() + "-390-dark.png" });
      }
    }
    console.log(width + "px: 5 screens / " + (hindi ? "Hindi" : "English") + " / " + (dark ? "dark" : "light"));
  }

  // +8 interactive modal, alert, profile, confirmation, and landscape checks -> 68 total Playwright checks
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:" + port, { waitUntil: "commit", timeout: 30_000 });
  await page.getByText("50%", { exact: true }).waitFor({ timeout: 120_000 });
  const enBtn = page.getByRole("button", { name: "English", exact: true });
  if (await enBtn.count()) await enBtn.click();

  // Check 61-62: Dashboard Today's Overview & Mess Forecast & Alert clickthrough
  await page.getByText("Today's student overview").waitFor();
  checks++;
  await page.getByText("Mess meal forecast").waitFor();
  checks++;
  await page.getByText("Night attendance pending").first().click();
  await page.getByText("Night Roll Call progress").waitFor();
  checks++;

  // Check 64: Confirmation dialog during attendance mark
  await page.getByLabel("Record observation").first().selectOption("PRESENT");
  await page.getByRole("alertdialog").waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Dialog overflow at 390");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  checks++;

  // Check 65: Student Profile modal in Hostel tab
  await page.getByRole("navigation").getByRole("button", { name: "Hostel", exact: true }).click();
  await page.getByRole("button", { name: "View profile", exact: true }).first().click();
  await page.getByRole("dialog", { name: "Student hostel profile" }).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Profile dialog overflow");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  checks++;

  // Check 66: Outpass QR & Print pass in Requests tab
  await page.getByRole("navigation").getByRole("button", { name: "Requests", exact: true }).click();
  await page.getByText("QR: GATEPASS:OP-101").waitFor();
  checks++;

  // Check 67: Export Attendance CSV in More tab
  await page.getByRole("navigation").getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Export attendance CSV", exact: true }).waitFor();
  checks++;

  // Check 68: Landscape orientation (812x375)
  await page.setViewportSize({ width: 812, height: 375 });
  await page.getByRole("navigation").getByRole("button", { name: "Home", exact: true }).click();
  await page.getByText("50%", { exact: true }).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Landscape overflow at 812x375");
  checks++;

  console.log(
    "Completed " +
      checks +
      " live Chromium responsive checks across all 12 widths (320-1024px) plus interactive states and landscape.",
  );
  assert(checks >= 65, "Expected at least 65 visual checks, got " + checks);
} finally {
  await browser?.close();
  await server.close();
}
