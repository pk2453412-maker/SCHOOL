import type { MobileBootstrapPayload } from "@arclivo/api-client";

export interface DemoSchoolFixture {
  schoolCode: string;
  publicDiscovery: {
    name: string;
    schoolCode: string;
    logoUrl: string | null;
    supportedLoginMethods: string[];
  };
  bootstrap: MobileBootstrapPayload;
}

export const THREE_DEMO_SCHOOLS: Record<"SUNRISE" | "GVA" | "NDS", DemoSchoolFixture> = {
  SUNRISE: {
    schoolCode: "SUNRISE",
    publicDiscovery: {
      name: "Sunrise Public School",
      schoolCode: "SUNRISE",
      logoUrl: null,
      supportedLoginMethods: ["EMAIL", "USERNAME"],
    },
    bootstrap: {
      user: {
        id: "demo-user-1",
        fullName: "Rajesh Kumar",
        email: "rajesh.kumar@example.edu",
        initials: "RK",
        twoFactorVerified: true,
        requiresTwoFactor: false,
        sessionId: "sess-sunrise-1",
        sessionExpiresAt: "2027-01-01T00:00:00.000Z",
      },
      school: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Sunrise Public School",
        shortName: "Sunrise Public",
        code: "SUNRISE",
        slug: "sunrise-public",
        status: "ACTIVE",
        logoUrl: null,
        accentColorHex: "#4F46E5",
        darkAccentColorHex: "#818CF8",
        defaultLanguage: "en",
        timezone: "Asia/Kolkata",
        currency: "INR",
      },
      branch: {
        currentBranch: { id: "b1111111-1111-4111-8111-111111111111", name: "Main Campus", code: "MAIN" },
        authorizedBranches: [{ id: "b1111111-1111-4111-8111-111111111111", name: "Main Campus", code: "MAIN" }],
        canSwitchBranch: false,
        canViewAllBranches: false,
      },
      academicSession: {
        currentSession: { id: "s1111111-1111-4111-8111-111111111111", name: "2026-27", isCurrent: true },
        availableSessions: [{ id: "s1111111-1111-4111-8111-111111111111", name: "2026-27", isCurrent: true }],
        isHistorical: false,
        isLocked: false,
      },
      workspaces: {
        schools: [
          {
            schoolId: "11111111-1111-4111-8111-111111111111",
            schoolName: "Sunrise Public School",
            schoolCode: "SUNRISE",
            shortName: "Sunrise Public",
            logoUrl: null,
            membershipId: "m111",
            roleNames: ["TEACHER", "PARENT"],
            isCurrent: true,
          },
          {
            schoolId: "22222222-2222-4222-8222-222222222222",
            schoolName: "Green Valley Academy",
            schoolCode: "GVA",
            shortName: "Green Valley",
            logoUrl: null,
            membershipId: "m222",
            roleNames: ["PARENT"],
            isCurrent: false,
          },
        ],
        availableRoles: ["TEACHER", "PARENT", "EMPLOYEE"],
        operationalRoles: {
          librarian: false,
          transport: false,
          hostel: false,
          inventory: false,
          reception: false,
        },
        identities: {
          student: null,
          employee: { id: "emp-1", employeeCode: "T-104", designation: "Mathematics Teacher", department: "Academics" },
          children: [
            {
              id: "stu-aarav",
              fullName: "Aarav Kumar",
              admissionNumber: "SUN-2024-019",
              className: "Grade 8",
              sectionName: "A",
              can_access_academics: true,
              can_access_fees: true,
              can_receive_notices: true,
              is_primary: true,
            },
          ],
        },
        roleNames: ["TEACHER", "PARENT"],
      },
      capabilities: {
        permissions: ["attendance.view", "lms.view", "fees.view"],
        enabledFeatures: ["lms", "library", "transport", "fees", "examinations"],
        mobilePolicy: {
          biometricLockAllowed: true,
          offlineDraftsEnabled: true,
          lowBandwidthDefault: false,
          pushNotificationsEnabled: true,
        },
      },
      unreadNotificationCount: 3,
    },
  },
  GVA: {
    schoolCode: "GVA",
    publicDiscovery: {
      name: "Green Valley Academy",
      schoolCode: "GVA",
      logoUrl: null,
      supportedLoginMethods: ["EMAIL"],
    },
    bootstrap: {
      user: {
        id: "demo-user-1",
        fullName: "Rajesh Kumar",
        email: "rajesh.kumar@example.edu",
        initials: "RK",
        twoFactorVerified: true,
        requiresTwoFactor: false,
        sessionId: "sess-gva-1",
        sessionExpiresAt: "2027-01-01T00:00:00.000Z",
      },
      school: {
        id: "22222222-2222-4222-8222-222222222222",
        name: "Green Valley Academy",
        shortName: "Green Valley",
        code: "GVA",
        slug: "green-valley-academy",
        status: "ACTIVE",
        logoUrl: null,
        accentColorHex: "#0F766E",
        darkAccentColorHex: "#2DD4BF",
        defaultLanguage: "hi",
        timezone: "Asia/Kolkata",
        currency: "INR",
      },
      branch: {
        currentBranch: { id: "b2222222-2222-4222-8222-222222222222", name: "North Wing", code: "NORTH" },
        authorizedBranches: [{ id: "b2222222-2222-4222-8222-222222222222", name: "North Wing", code: "NORTH" }],
        canSwitchBranch: false,
        canViewAllBranches: false,
      },
      academicSession: {
        currentSession: { id: "s2222222-2222-4222-8222-222222222222", name: "2026-27", isCurrent: true },
        availableSessions: [{ id: "s2222222-2222-4222-8222-222222222222", name: "2026-27", isCurrent: true }],
        isHistorical: false,
        isLocked: false,
      },
      workspaces: {
        schools: [
          {
            schoolId: "22222222-2222-4222-8222-222222222222",
            schoolName: "Green Valley Academy",
            schoolCode: "GVA",
            shortName: "Green Valley",
            logoUrl: null,
            membershipId: "m222",
            roleNames: ["PARENT"],
            isCurrent: true,
          },
        ],
        availableRoles: ["PARENT"],
        operationalRoles: {
          librarian: false,
          transport: false,
          hostel: false,
          inventory: false,
          reception: false,
        },
        identities: {
          student: null,
          employee: null,
          children: [
            {
              id: "stu-ananya",
              fullName: "Ananya Verma",
              admissionNumber: "GVA-2025-102",
              className: "Grade 5",
              sectionName: "B",
              can_access_academics: true,
              can_access_fees: true,
              can_receive_notices: true,
              is_primary: true,
            },
          ],
        },
        roleNames: ["PARENT"],
      },
      capabilities: {
        permissions: ["fees.view", "attendance.view"],
        enabledFeatures: ["fees", "attendance", "hostel"],
        mobilePolicy: {
          biometricLockAllowed: true,
          offlineDraftsEnabled: true,
          lowBandwidthDefault: false,
          pushNotificationsEnabled: true,
        },
      },
      unreadNotificationCount: 1,
    },
  },
  NDS: {
    schoolCode: "NDS",
    publicDiscovery: {
      name: "National Demo School",
      schoolCode: "NDS",
      logoUrl: null,
      supportedLoginMethods: ["EMAIL", "USERNAME"],
    },
    bootstrap: {
      user: {
        id: "demo-admin-3",
        fullName: "Suresh Iyer",
        email: "suresh.iyer@example.edu",
        initials: "SI",
        twoFactorVerified: true,
        requiresTwoFactor: false,
        sessionId: "sess-nds-1",
        sessionExpiresAt: "2027-01-01T00:00:00.000Z",
      },
      school: {
        id: "33333333-3333-4333-8333-333333333333",
        name: "National Demo School",
        shortName: "National Demo",
        code: "NDS",
        slug: "national-demo-school",
        status: "ACTIVE",
        logoUrl: null,
        accentColorHex: "#1D4ED8",
        darkAccentColorHex: "#60A5FA",
        defaultLanguage: "en",
        timezone: "Asia/Kolkata",
        currency: "INR",
      },
      branch: {
        currentBranch: { id: "b3333333-3333-4333-8333-333333333333", name: "Central Campus", code: "CENT" },
        authorizedBranches: [
          { id: "b3333333-3333-4333-8333-333333333333", name: "Central Campus", code: "CENT" },
          { id: "b3333333-3333-4333-8333-333333333334", name: "Junior Wing", code: "JR" },
        ],
        canSwitchBranch: true,
        canViewAllBranches: true,
      },
      academicSession: {
        currentSession: { id: "s3333333-3333-4333-8333-333333333333", name: "2026-27", isCurrent: true },
        availableSessions: [{ id: "s3333333-3333-4333-8333-333333333333", name: "2026-27", isCurrent: true }],
        isHistorical: false,
        isLocked: false,
      },
      workspaces: {
        schools: [
          {
            schoolId: "33333333-3333-4333-8333-333333333333",
            schoolName: "National Demo School",
            schoolCode: "NDS",
            shortName: "National Demo",
            logoUrl: null,
            membershipId: "m333",
            roleNames: ["SCHOOL_ADMIN", "LIBRARIAN"],
            isCurrent: true,
          },
        ],
        availableRoles: ["ADMIN", "EMPLOYEE"],
        operationalRoles: {
          librarian: true,
          transport: true,
          hostel: false,
          inventory: true,
          reception: true,
        },
        identities: {
          student: null,
          employee: { id: "emp-suresh", employeeCode: "ADM-01", designation: "Operations Officer", department: "Administration" },
          children: [],
        },
        roleNames: ["SCHOOL_ADMIN", "LIBRARIAN"],
      },
      capabilities: {
        permissions: ["school.update", "library.issue", "visitors.view", "leave.approve"],
        enabledFeatures: ["library", "inventory", "transport", "visitors"],
        mobilePolicy: {
          biometricLockAllowed: false,
          offlineDraftsEnabled: false,
          lowBandwidthDefault: true,
          pushNotificationsEnabled: true,
        },
      },
      unreadNotificationCount: 5,
    },
  },
};
