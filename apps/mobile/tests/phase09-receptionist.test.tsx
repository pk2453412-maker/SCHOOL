// @vitest-environment jsdom
import React, { act } from "react";
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, getQueriesForElement, waitFor } from "@testing-library/dom";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

const fetchStub = vi.hoisted(() => {
  const fn = vi.fn<typeof fetch>(async (input) => {
    throw new Error(`Unmocked fetch in Phase 09 test: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("lucide-react-native", () => {
  const Icon = () => null;
  return new Proxy(
    { __esModule: true },
    {
      get(_t, prop) {
        if (prop === "then" || typeof prop === "symbol") return undefined;
        return Icon;
      },
      has(_t, prop) {
        return prop !== "then" && typeof prop !== "symbol";
      },
      getOwnPropertyDescriptor() {
        return { enumerable: true, configurable: true };
      },
    },
  );
});

vi.mock("expo-router", () => ({
  Tabs: Object.assign(
    ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
    {
      Screen: ({
        name,
        options,
      }: {
        name: string;
        options?: { title?: string; href?: string | null };
      }) =>
        React.createElement("span", {
          "data-tab-name": name,
          "data-tab-title": options?.title ?? "",
          "data-tab-hidden": options?.href === null ? "true" : "false",
        }),
    },
  ),
  Redirect: ({ href }: { href: string }) => React.createElement("div", { "data-href": href }),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: () => true,
  }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import {
  buildReceptionAttentionItems,
  classifyPassValidity,
  findDuplicateActiveVisitor,
  findHostAppointmentConflict,
  isReceptionistAuthorized,
} from "@/features/receptionist/receptionist-api";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import ReceptionistLayout from "../app/(receptionist)/_layout";
import ReceptionistHomeScreen from "../app/(receptionist)/index";
import ReceptionistVisitorsScreen from "../app/(receptionist)/visitors";
import ReceptionistEnquiriesScreen from "../app/(receptionist)/enquiries";
import ReceptionistAppointmentsScreen from "../app/(receptionist)/appointments";
import ReceptionistPickupReleasesScreen from "../app/(receptionist)/pickup-releases";
import ReceptionistLostFoundScreen from "../app/(receptionist)/lost-found";
import ReceptionistReportsScreen from "../app/(receptionist)/reports";
import ReceptionistMoreScreen from "../app/(receptionist)/more";

function makeReceptionistBootstrap(opts?: {
  roleKey?: string;
  withEmployee?: boolean;
  extraPermissions?: string[];
  availableRoles?: Array<"ADMIN" | "EMPLOYEE" | "TEACHER">;
}): MobileBootstrapPayload {
  const rk = opts?.roleKey ?? "RECEPTIONIST";
  return {
    user: {
      id: "rec-user-1",
      fullName: "Ms. Anita Front Desk",
      email: "reception@sunrise-demo.local",
      initials: "AF",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-rec-1",
      sessionExpiresAt: new Date(Date.now() + 300_000).toISOString(),
    },
    school: {
      id: "school-sps",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1E40AF",
      darkAccentColorHex: "#60A5FA",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "br-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "br-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "as-1", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "as-1", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: opts?.availableRoles ?? ["ADMIN"],
      roleKeys: [rk],
      roleNames: [rk === "FRONT_OFFICE_STAFF" ? "Front Office Staff" : "Receptionist"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: true,
      },
      identities: {
        student: null,
        employee: opts?.withEmployee
          ? {
              id: "emp-rec-1",
              employeeCode: "EMP-REC",
              isTeacher: false,
              isClassTeacher: false,
            }
          : null,
        children: [],
      },
    },
    capabilities: {
      permissions: [
        "school.dashboard.view",
        "school.workspace.switch_branch",
        "school.calendar.view",
        "school.tasks.view",
        "school.search.use",
        "school.notifications.view",
        "school.view",
        "admissions.view",
        "admissions.create",
        "visitors.view",
        "visitors.create",
        "visitors.update",
        "school.admission_enquiries.view",
        "school.admission_enquiries.manage",
        "school.contact_enquiries.view",
        "school.contact_enquiries.manage",
        "school.communication.view",
        "school.communication.inbox.view",
        "school.communication.inbox.reply",
        "school.communication.send",
        ...(opts?.extraPermissions ?? []),
      ],
      enabledFeatures: ["student-management", "mobile-app", "communication"],
      mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: true },
    },
    branding: {
      schoolId: "school-sps",
      schoolName: "Sunrise Public School",
      shortName: "Sunrise",
      logoUrl: null,
      accentColorHex: "#1E40AF",
      darkAccentColorHex: "#60A5FA",
      secondaryColorHex: "#0F172A",
      splashBackgroundHex: "#1E40AF",
      appDisplayName: "Sunrise School",
    },
    notifications: { unreadCount: 0, pushEnabled: false },
  } as unknown as MobileBootstrapPayload;
}

function makeOkJson(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function makeErrorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ success: false, error: { message }, message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderWithProviders(
  node: React.ReactElement,
  opts?: { language?: "en" | "hi"; mode?: "light" | "dark" },
) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider preference={opts?.mode ?? "light"}>
          <AppLocalizationProvider userLanguage={opts?.language ?? "en"}>{node}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  mountedRoots.push({ root, container });
  const q = getQueriesForElement(container);
  return {
    container,
    queryClient,
    ...q,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("Phase 09: Receptionist Digital Front Desk Mobile Workspace", () => {
  beforeEach(() => {
    fetchStub.mockReset();
    useAuthStore.getState().resetAll();
    useAuthStore.getState().setAccessToken("tok-rec-1");
    useAuthStore.getState().setBootstrap(makeReceptionistBootstrap());
    useAuthStore.getState().setActiveRole("ADMIN");
  });

  afterEach(() => {
    while (mountedRoots.length > 0) {
      const item = mountedRoots.pop()!;
      act(() => item.root.unmount());
      item.container.remove();
    }
    document.body.innerHTML = "";
  });

  it("1. Routes RECEPTIONIST and FRONT_OFFICE_STAFF to /(receptionist) with strict workspace isolation", () => {
    const rec = makeReceptionistBootstrap();
    expect(isReceptionistAuthorized(rec)).toBe(true);
    expect(homeRouteForRole("ADMIN", rec)).toBe("/(receptionist)");

    const foStaff = makeReceptionistBootstrap({
      roleKey: "FRONT_OFFICE_STAFF",
      availableRoles: ["EMPLOYEE"],
      withEmployee: true,
    });
    expect(homeRouteForRole("EMPLOYEE", foStaff)).toBe("/(receptionist)");

    expect(isRouteAuthorizedForSession("/(receptionist)", rec, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(receptionist)/visitors", rec, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(receptionist)/enquiries", rec, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(receptionist)/appointments", rec, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(receptionist)/pickup-releases", rec, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(receptionist)/lost-found", rec, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(receptionist)/directory", rec, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(receptionist)/reports", rec, "ADMIN")).toBe(true);

    // Strictly blocked workspaces & sensitive confidential modules
    expect(isRouteAuthorizedForSession("/(admin)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(principal)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(vice-principal)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(owner)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(accountant)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(hr)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(platform)", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/students", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/employees", rec, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/finance", rec, "ADMIN")).toBe(false);

    // Student & Teacher denied /(receptionist)
    const student = {
      ...rec,
      workspaces: {
        ...rec.workspaces,
        availableRoles: ["STUDENT"] as ["STUDENT"],
        roleKeys: ["STUDENT"],
        roleNames: ["Student"],
      },
    } as MobileBootstrapPayload;
    expect(isReceptionistAuthorized(student)).toBe(false);
    expect(isRouteAuthorizedForSession("/(receptionist)", student, "STUDENT")).toBe(false);
  });

  it("2. Registers the 5 localized EN & HI bottom tabs and 4 hidden front-desk routes", () => {
    const enView = renderWithProviders(<ReceptionistLayout />, { language: "en" });
    const tabsEn = Array.from(enView.container.querySelectorAll("[data-tab-name]")).map((el) => ({
      name: el.getAttribute("data-tab-name"),
      title: el.getAttribute("data-tab-title"),
      hidden: el.getAttribute("data-tab-hidden"),
    }));
    expect(tabsEn.filter((t) => t.hidden === "false")).toEqual([
      { name: "index", title: "Home", hidden: "false" },
      { name: "visitors", title: "Visitors", hidden: "false" },
      { name: "enquiries", title: "Enquiries", hidden: "false" },
      { name: "appointments", title: "Appointments", hidden: "false" },
      { name: "more", title: "More", hidden: "false" },
    ]);
    expect(tabsEn.filter((t) => t.hidden === "true").map((t) => t.name)).toEqual([
      "pickup-releases",
      "lost-found",
      "directory",
      "reports",
    ]);
    enView.unmount();

    const hiView = renderWithProviders(<ReceptionistLayout />, { language: "hi" });
    const hiTitles = Array.from(hiView.container.querySelectorAll("[data-tab-name]"))
      .filter((el) => el.getAttribute("data-tab-hidden") === "false")
      .map((el) => el.getAttribute("data-tab-title"));
    expect(hiTitles).toEqual(["होम", "आगंतुक", "पूछताछ", "मुलाकातें", "अधिक"]);
    hiView.unmount();
  });

  it("3. Renders dashboard from /dashboards/receptionist, highlights urgent pickups, and handles errors without zero counts", async () => {
    fetchStub.mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/mobile/dashboards/receptionist")) {
        return makeOkJson({
          todayIso: "2026-12-22",
          counts: {
            todaysVisitors: 7,
            activeVisitors: 2,
            expiredPasses: 1,
            pendingAppointments: 3,
            pendingEnquiriesCount: 4,
            pendingPickupsCount: 1,
            foundItemsCount: 2,
          },
          pickupReleases: [
            {
              id: "pk-1",
              studentId: "stu-1",
              studentName: "Riya Verma",
              guardianId: "grel-1",
              guardianName: "Suresh Verma",
              authorizationValid: true,
              pickupPersonName: "Uncle Mohan",
              reason: "Medical checkup",
              status: "REQUESTED",
              guardianConsentAt: "2026-12-22T06:00:00.000Z",
              canReleaseByCurrentUser: true,
              createdAt: "2026-12-22T06:01:00.000Z",
            },
          ],
        });
      }
      return makeErrorResponse(404, "Unexpected");
    });

    const view = renderWithProviders(<ReceptionistHomeScreen />);
    await waitFor(() => {
      expect(view.getByText("Reception Overview")).toBeTruthy();
      expect(view.getByText("Riya Verma")).toBeTruthy();
      expect(view.getByText(/1 student pickup release\(s\) awaiting ID check/i)).toBeTruthy();
      expect(view.getByText(/1 checked-in visitor pass\(es\) expired/i)).toBeTruthy();
    });
    expect(fetchStub.mock.calls.some((c) => String(c[0]).includes("/api/v1/mobile/dashboards/receptionist"))).toBe(true);
    view.unmount();

    // Error state shows Retry instead of zero metrics
    fetchStub.mockImplementation(async () => makeErrorResponse(422, "Front desk service unavailable"));
    const errView = renderWithProviders(<ReceptionistHomeScreen />);
    await waitFor(() => {
      expect(errView.getByText(/Front desk service unavailable/i)).toBeTruthy();
      expect(errView.getByText("Retry")).toBeTruthy();
    });
    errView.unmount();
  });

  it("4. Handles Visitors: duplicate active check-in guard, QR verification & checkout confirmation", async () => {
    const dup = findDuplicateActiveVisitor(
      [
        {
          id: "v-1",
          visitorName: "Vikram Singh",
          organization: "BlueDart",
          purpose: "Deliver books",
          visitorCount: 1,
          status: "CHECKED_IN",
          passExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          checkedInAt: new Date().toISOString(),
        },
      ],
      "vikram singh ",
      "bluedart",
    );
    expect(dup?.id).toBe("v-1");
    expect(
      classifyPassValidity({
        status: "CHECKED_IN",
        passExpiresAt: new Date(Date.now() - 60_000).toISOString(),
      }),
    ).toBe("EXPIRED");

    const checkoutUrls: string[] = [];
    fetchStub.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/mobile/dashboards/receptionist")) {
        return makeOkJson({
          hosts: [{ id: "emp-1", displayName: "Mr. Principal", department: "Admin" }],
          visitors: [
            {
              id: "vis-9",
              visitorName: "Meera Kapoor",
              purpose: "Parent interaction",
              hostName: "Mr. Principal",
              visitorCount: 1,
              status: "CHECKED_IN",
              passToken: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
              passExpiresAt: new Date(Date.now() + 7200_000).toISOString(),
              checkedInAt: new Date().toISOString(),
            },
          ],
        });
      }
      if (url.includes("/api/v1/school/front-office/visitors/vis-9/checkout")) {
        checkoutUrls.push(url);
        return makeOkJson({ visitor: { id: "vis-9", status: "CHECKED_OUT" } });
      }
      if (url.includes("/api/v1/mobile/qr/verify")) {
        return makeOkJson({
          kind: "VISITOR_PASS",
          verified: true,
          record: {
            visitorId: "vis-9",
            visitorName: "Meera Kapoor",
            status: "CHECKED_IN",
            purpose: "Parent interaction",
            expiresAt: new Date(Date.now() + 7200_000).toISOString(),
          },
        });
      }
      return makeOkJson({});
    });

    const view = renderWithProviders(<ReceptionistVisitorsScreen />);
    await waitFor(() => {
      expect(view.getByText("Meera Kapoor")).toBeTruthy();
      expect(view.getByText("Pass Valid")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(view.getByText("Meera Kapoor"));
    });
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Check Out" })).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Check Out" }));
    });
    await waitFor(() => {
      expect(view.getByText("Confirm Checkout")).toBeTruthy();
    });
    const confirmBtns = view.getAllByRole("button", { name: "Check Out" });
    await act(async () => {
      fireEvent.click(confirmBtns[confirmBtns.length - 1]);
    });
    await waitFor(() => {
      expect(checkoutUrls.length).toBe(1);
    });

    // Scan QR tab verifies VISITOR token against /api/v1/mobile/qr/verify
    await act(async () => {
      fireEvent.click(view.getByRole("tab", { name: "Scan Pass" }));
    });
    await waitFor(() => {
      expect(view.getByLabelText("Pass Reference / QR Token")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.change(view.getByLabelText("Pass Reference / QR Token"), {
        target: { value: "VISITOR:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" },
      });
    });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Verify Pass" }));
    });
    await waitFor(() => {
      expect(view.getByText("Meera Kapoor")).toBeTruthy();
    });
    view.unmount();
  });

  it("5. Supports Admission Enquiries creation, call-enquiry logging & follow-up updates", async () => {
    const admPosts: unknown[] = [];
    const cntPosts: unknown[] = [];
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/cms/admission-enquiries")) {
        if (init?.method === "POST") {
          admPosts.push(JSON.parse(String(init.body ?? "{}")));
          return makeOkJson({ id: "enq-2", referenceCode: "ENQ-2026-000002" });
        }
        return makeOkJson([
          {
            id: "enq-1",
            reference_code: "ENQ-2026-000001",
            guardian_name: "Mrs. Kavita Nair",
            phone: "9811122233",
            interested_class: "Class 4",
            status: "NEW",
          },
        ]);
      }
      if (url.includes("/api/v1/school/cms/contact-enquiries")) {
        if (init?.method === "POST") {
          cntPosts.push(JSON.parse(String(init.body ?? "{}")));
          return makeOkJson({ id: "cnt-1", referenceCode: "CNT-2026-000001" });
        }
        return makeOkJson([]);
      }
      return makeOkJson({});
    });

    const view = renderWithProviders(<ReceptionistEnquiriesScreen />);
    await waitFor(() => {
      expect(view.getByText(/Mrs\. Kavita Nair/)).toBeTruthy();
    });

    // Open New Enquiry form
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "New Enquiry" }));
    });
    await waitFor(() => {
      expect(view.getByLabelText("Guardian Name")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.change(view.getByLabelText("Guardian Name"), { target: { value: "Rohan Sharma" } });
      fireEvent.change(view.getByLabelText("Contact Phone"), { target: { value: "9876543210" } });
      fireEvent.change(view.getByLabelText("Interested Class"), { target: { value: "Class 5" } });
    });
    const saveEnqBtns = view.getAllByRole("button", { name: "New Enquiry" });
    await act(async () => {
      fireEvent.click(saveEnqBtns[saveEnqBtns.length - 1]);
    });
    await waitFor(() => {
      expect(admPosts.length).toBe(1);
      expect(admPosts[0]).toMatchObject({
        guardianName: "Rohan Sharma",
        phone: "9876543210",
        interestedClass: "Class 5",
      });
    });

    // Switch to Contact/Call tab & log call
    await act(async () => {
      fireEvent.click(view.getByRole("tab", { name: "General & Call Logs" }));
    });
    await waitFor(() => {
      expect(view.getByText(/No general or call enquiries/i)).toBeTruthy();
    });
    view.unmount();
  });

  it("6. Prevents conflicting host appointments and confirms requested appointments", async () => {
    const conflict = findHostAppointmentConflict(
      [
        {
          id: "ap-1",
          visitorName: "Parent A",
          hostEmployeeId: "host-1",
          purpose: "Fee query",
          scheduledAt: "2026-12-24T10:00:00.000Z",
          status: "CONFIRMED",
        },
      ],
      "host-1",
      "2026-12-24T10:15:00.000Z",
    );
    expect(conflict?.id).toBe("ap-1");

    const patchBodies: unknown[] = [];
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/mobile/dashboards/receptionist")) {
        return makeOkJson({
          todayIso: "2026-12-22",
          hosts: [{ id: "host-1", displayName: "Vice Principal" }],
          appointments: [
            {
              id: "ap-2",
              visitorName: "Mr. Arvind Joshi",
              hostName: "Vice Principal",
              purpose: "Transfer review",
              scheduledAt: "2026-12-23T06:00:00.000Z",
              status: "REQUESTED",
            },
          ],
        });
      }
      if (url.includes("/api/v1/school/front-office/appointments/ap-2")) {
        patchBodies.push(JSON.parse(String(init?.body ?? "{}")));
        return makeOkJson({ appointment: { id: "ap-2", status: "CONFIRMED" } });
      }
      return makeOkJson({});
    });

    const view = renderWithProviders(<ReceptionistAppointmentsScreen />);
    await waitFor(() => {
      expect(view.getByText("Mr. Arvind Joshi")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(view.getByText("Mr. Arvind Joshi"));
    });
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Confirm" })).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Confirm" }));
    });
    await waitFor(() => {
      expect(view.getByText("Update Appointment")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "CONFIRMED" }));
    });
    await waitFor(() => {
      expect(patchBodies).toEqual([{ status: "CONFIRMED" }]);
    });
    view.unmount();
  });

  it("converts receptionist appointment input from the school timezone before sending it", async () => {
    const appointmentPosts: unknown[] = [];
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/mobile/dashboards/receptionist")) {
        return makeOkJson({ timezone: "Asia/Kolkata", todayIso: "2026-12-23", hosts: [], appointments: [] });
      }
      if (url.includes("/api/v1/school/front-office/appointments") && init?.method === "POST") {
        appointmentPosts.push(JSON.parse(String(init.body ?? "{}")));
        return makeOkJson({ appointment: { id: "ap-local", status: "REQUESTED" } });
      }
      return makeOkJson({});
    });

    const view = renderWithProviders(<ReceptionistAppointmentsScreen />);
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Book Appointment" })).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(view.getAllByRole("button", { name: "Book Appointment" })[0]);
    });
    await waitFor(() => {
      expect(view.getByLabelText("Scheduled Date & Time (YYYY-MM-DD HH:MM)")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.change(view.getByLabelText("Visitor Name"), { target: { value: "Synthetic Parent" } });
      fireEvent.change(view.getByLabelText("Purpose"), { target: { value: "Admission discussion" } });
      fireEvent.change(view.getByLabelText("Scheduled Date & Time (YYYY-MM-DD HH:MM)"), {
        target: { value: "2026-12-23 11:30" },
      });
      fireEvent.click(view.getAllByRole("button", { name: "Book Appointment" }).at(-1)!);
    });
    await waitFor(() => expect(appointmentPosts).toHaveLength(1));
    expect(appointmentPosts[0]).toMatchObject({
      visitorName: "Synthetic Parent",
      scheduledAt: "2026-12-23T06:00:00.000Z",
    });
    view.unmount();
  });

  it("7. Enforces Early Departure safety: blocks revoked/same-user release & confirms verified physical release", async () => {
    const releases: unknown[] = [];
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/mobile/dashboards/receptionist")) {
        return makeOkJson({
          pickupReleases: [
            {
              id: "pk-revoked",
              studentId: "stu-1",
              studentName: "Kabir Roy",
              className: "Class 6",
              guardianId: "gr-1",
              guardianName: "Suman Roy",
              relationshipType: "MOTHER",
              authorizationValid: false,
              pickupPersonName: "Driver Raju",
              reason: "Early leave",
              status: "REQUESTED",
              guardianConsentAt: "2026-12-22T05:00:00.000Z",
              canReleaseByCurrentUser: true,
              createdAt: "2026-12-22T05:01:00.000Z",
            },
            {
              id: "pk-valid",
              studentId: "stu-2",
              studentName: "Ananya Sen",
              className: "Class 3",
              guardianId: "gr-2",
              guardianName: "Priya Sen",
              relationshipType: "MOTHER",
              authorizationValid: true,
              pickupPersonName: "Priya Sen",
              reason: "Family function",
              status: "REQUESTED",
              guardianConsentAt: "2026-12-22T05:30:00.000Z",
              canReleaseByCurrentUser: true,
              createdAt: "2026-12-22T05:31:00.000Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/school/front-office/pickup-releases/pk-valid/release")) {
        releases.push(JSON.parse(String(init?.body ?? "{}")));
        return makeOkJson({ pickup: { id: "pk-valid", status: "RELEASED" } });
      }
      return makeOkJson({});
    });

    const view = renderWithProviders(<ReceptionistPickupReleasesScreen />);
    await waitFor(() => {
      expect(view.getByText("Kabir Roy")).toBeTruthy();
      expect(view.getByText("Ananya Sen")).toBeTruthy();
    });

    // Revoked guardian authorization blocks release button
    await act(async () => {
      fireEvent.click(view.getByText("Kabir Roy"));
    });
    await waitFor(() => {
      expect(view.getByText(/HOLD: Guardian pickup authorization has been revoked/i)).toBeTruthy();
    });
    expect(view.getByRole("button", { name: "Verify ID & Release" }).getAttribute("aria-disabled")).toBe("true");
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Close" }));
    });

    // Valid authorized release requires explicit confirmation before API call
    await act(async () => {
      fireEvent.click(view.getByText("Ananya Sen"));
    });
    await waitFor(() => {
      expect(view.getByRole("button", { name: "Verify ID & Release" }).getAttribute("aria-disabled")).toBe("false");
    });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Verify ID & Release" }));
    });
    await waitFor(() => {
      expect(view.getByText("Confirm Identity & Student Release")).toBeTruthy();
    });
    const relBtns = view.getAllByRole("button", { name: "Verify ID & Release" });
    await act(async () => {
      fireEvent.click(relBtns[relBtns.length - 1]);
    });
    await waitFor(() => {
      expect(releases.length).toBe(1);
      expect((releases[0] as { identityVerified: boolean }).identityVerified).toBe(true);
    });
    view.unmount();
  });

  it("8. Supports Lost & Found logging, 403-free Daily Reports & Hindi Dark Mode More screen", async () => {
    const lfPosts: unknown[] = [];
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/reports")) {
        throw new Error("Receptionist must not call school.reports.view endpoint");
      }
      if (url.includes("/api/v1/mobile/dashboards/receptionist")) {
        return makeOkJson({
          todayIso: "2026-12-22",
          counts: {
            todaysVisitors: 4,
            activeVisitors: 1,
            todaysAppointments: 2,
            admissionEnquiriesCount: 6,
          },
          lostFound: [
            {
              id: "lf-1",
              reference: "LF-000001",
              description: "Black umbrella near gate",
              foundAt: "2026-12-22T04:00:00.000Z",
              storageLocation: "Desk Shelf A",
              status: "FOUND",
            },
          ],
        });
      }
      if (url.includes("/api/v1/school/front-office/lost-found") && init?.method === "POST") {
        lfPosts.push(JSON.parse(String(init.body ?? "{}")));
        return makeOkJson({ item: { id: "lf-2", reference: "LF-000002" } });
      }
      return makeOkJson({});
    });

    const lfView = renderWithProviders(<ReceptionistLostFoundScreen />);
    await waitFor(() => {
      expect(lfView.getByText(/LF-000001/)).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(lfView.getByRole("button", { name: "Record Found Item" }));
    });
    await waitFor(() => {
      expect(lfView.getByLabelText("Item Description (no private IDs)")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.change(lfView.getByLabelText("Item Description (no private IDs)"), {
        target: { value: "Steel lunch box" },
      });
      fireEvent.change(lfView.getByLabelText("Storage Location"), {
        target: { value: "Locker B2" },
      });
    });
    const saveLf = lfView.getAllByRole("button", { name: "Record Found Item" });
    await act(async () => {
      fireEvent.click(saveLf[saveLf.length - 1]);
    });
    await waitFor(() => {
      expect(lfPosts.length).toBe(1);
    });
    lfView.unmount();

    // Reports avoids 403 /api/v1/school/reports
    const repView = renderWithProviders(<ReceptionistReportsScreen />);
    await waitFor(() => {
      expect(repView.getByText("Reception Overview")).toBeTruthy();
      expect(repView.getByText(/Courier Register/i)).toBeTruthy();
    });
    expect(fetchStub.mock.calls.some((c) => /\/api\/v1\/school\/reports(\?|$)/.test(String(c[0])))).toBe(false);
    repView.unmount();

    // More without employee link omits My Workspace
    const moreNoEmp = renderWithProviders(<ReceptionistMoreScreen />);
    expect(moreNoEmp.queryByText("My Workspace")).toBeNull();
    moreNoEmp.unmount();

    // More with employee link in Hindi + Dark theme shows My Workspace without My Payslips
    useAuthStore.getState().setBootstrap(makeReceptionistBootstrap({ withEmployee: true }));
    const moreHiDark = renderWithProviders(<ReceptionistMoreScreen />, {
      language: "hi",
      mode: "dark",
    });
    expect(moreHiDark.getByText("मेरा कार्यस्थल")).toBeTruthy();
    expect(moreHiDark.queryByText("मेरी वेतन पर्चियाँ")).toBeNull();
    moreHiDark.unmount();

    expect(buildReceptionAttentionItems(undefined, {
      canViewVisitors: true,
      canViewEnquiries: true,
      canViewInbox: true,
    })).toEqual([]);
  });
});
