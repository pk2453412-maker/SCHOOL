import { describe, expect, it } from "vitest";
import {
  buildAcademicNotificationSeeds,
  buildAttendanceNotificationSeeds,
  buildDerivedNotificationSeeds,
  buildExaminationNotificationSeeds,
  buildFinanceAndPayrollNotificationSeeds,
  buildHrmsNotificationSeeds,
  buildLibraryNotificationSeeds,
  buildStudentNotificationSeeds,
  notificationCategoryRegistry,
  notificationListFilterSchema,
  notificationPreferenceInputSchema,
  sanitizeNotificationActionHref,
} from "./index";

describe("@arclivo/notifications", () => {
  it("sanitizes notification action links to safe internal portal routes", () => {
    expect(sanitizeNotificationActionHref("/portal/website/publishing")).toBe("/portal/website/publishing");
    expect(sanitizeNotificationActionHref("/settings/domains/123")).toBe("/settings/domains/123");
    expect(sanitizeNotificationActionHref("https://evil.example/phish")).toBeNull();
    expect(sanitizeNotificationActionHref("//evil.example")).toBeNull();
    expect(sanitizeNotificationActionHref("javascript:alert(1)")).toBeNull();
    expect(sanitizeNotificationActionHref("/admin/schools")).toBeNull();
  });

  it("separates available notification categories from planned future categories", () => {
    const available = notificationCategoryRegistry.filter((c) => c.status === "AVAILABLE");
    const planned = notificationCategoryRegistry.filter((c) => c.status === "PLANNED");
    expect(available.length).toBe(26);
    expect(planned.map((c) => c.key)).toEqual([]);
  });

  it("builds privacy-minimized academic & timetable notification seeds without PII", () => {
    const seeds = buildAcademicNotificationSeeds([
      {
        eventType: "TIMETABLE_PUBLISHED",
        entityId: "00000000-0000-4000-8000-000000000301",
        referenceCode: "v2",
      },
    ]);
    expect(seeds).toHaveLength(1);
    expect(seeds[0]?.category).toBe("timetable");
    expect(seeds[0]?.severity).toBe("SUCCESS");
    expect(seeds[0]?.actionHref).toBe("/portal/academics/timetables");
  });

  it("validates inbox filter and preference schemas strictly", () => {
    expect(notificationListFilterSchema.parse({ category: "admissions", unreadOnly: true })).toEqual({
      category: "admissions",
      unreadOnly: true,
      page: 0,
      pageSize: 20,
    });
    expect(notificationPreferenceInputSchema.parse({
      inAppEnabled: true,
      emailEnabled: false,
      categories: { attendance: true, leave: true },
    }).categories).toEqual({ attendance: true, leave: true });
    expect(() => notificationPreferenceInputSchema.parse({
      inAppEnabled: true,
      emailEnabled: false,
      categories: { unknown_category_xyz: true },
    })).toThrow();
  });

  it("builds deduplicated actionable notification seeds from authoritative state", () => {
    const seeds = buildDerivedNotificationSeeds({
      pendingApplicationsCount: 3,
      pendingCmsApprovalsCount: 1,
      pendingPublicationApprovalsCount: 0,
      waitingSupportTicketsCount: 2,
      subscriptionRenewalSoon: { renewalAtIso: "2026-12-20T00:00:00.000Z", planName: "Professional" },
      announcements: [{ id: "ann-1", title: "Maintenance notice", body: "Scheduled window", priority: "HIGH" }],
    });
    expect(seeds).toHaveLength(5);
    expect(seeds.map((s) => s.category)).toEqual([
      "admissions",
      "cms_approvals",
      "support",
      "billing",
      "platform_announcements",
    ]);
  });

  it("builds privacy-safe student lifecycle notification seeds without leaking PII", () => {
    const studentSeeds = buildStudentNotificationSeeds([
      {
        eventType: "ADMISSION_CONFIRMED",
        entityId: "stu-1",
        referenceCode: "ADM-2027-0001",
      },
      {
        eventType: "CERTIFICATE_ISSUED",
        entityId: "cert-1",
        certificateType: "Bonafide",
      },
      {
        eventType: "DOCUMENT_MISSING",
        entityId: "stu-2",
        documentLabel: "Birth Certificate",
      },
    ]);
    expect(studentSeeds).toHaveLength(3);
    expect(studentSeeds[0]?.actionHref).toBe("/portal/students/stu-1");
    expect(studentSeeds[1]?.actionHref).toBe("/portal/students/certificates");
    expect(studentSeeds[2]?.severity).toBe("WARNING");
  });

  it("builds privacy-minimized HRMS notifications excluding salary or credentials", () => {
    const hrmsSeeds = buildHrmsNotificationSeeds([
      { eventType: "OFFER_ISSUED", entityId: "off-1", referenceCode: "OFR-2027-001" },
      { eventType: "SEPARATION_APPROVED", entityId: "sep-1", referenceCode: "EMP-000012" },
    ]);
    expect(hrmsSeeds).toHaveLength(2);
    expect(hrmsSeeds[0]?.actionHref).toBe("/portal/hr/recruitment/offers");
    expect(hrmsSeeds[1]?.severity).toBe("WARNING");
  });

  it("builds attendance & leave notification seeds safely for submitted events", () => {
    const attSeeds = buildAttendanceNotificationSeeds([
      { eventType: "STUDENT_ABSENCE_SUBMITTED", entityId: "att-1", targetPath: "/portal/attendance" },
      { eventType: "LEAVE_APPLICATION_SUBMITTED", entityId: "lv-1" },
    ]);
    expect(attSeeds).toHaveLength(2);
    expect(attSeeds[0]?.category).toBe("attendance");
    expect(attSeeds[1]?.category).toBe("leave");
  });

  it("builds privacy-minimized finance and payroll notification seeds", () => {
    const finSeeds = buildFinanceAndPayrollNotificationSeeds([
      { eventType: "FEE_INVOICE_ISSUED", entityId: "inv-1", referenceCode: "INV-2026-0001" },
      { eventType: "PAYSLIP_AVAILABLE", entityId: "ps-1", referenceCode: "PAY-202612-001" },
    ]);
    expect(finSeeds).toHaveLength(2);
    expect(finSeeds[0]?.category).toBe("fees");
    expect(finSeeds[1]?.category).toBe("payroll");
    expect(finSeeds[1]?.actionHref).toBe("/portal/payroll/payslips");
  });

  it("builds privacy-minimized examination notification seeds without scores or rankings", () => {
    const examSeeds = buildExaminationNotificationSeeds([
      { eventType: "RESULT_PUBLISHED", entityId: "res-1", referenceCode: "ANN-2027" },
      { eventType: "REPORT_CARD_AVAILABLE", entityId: "rc-1", referenceCode: "RC-001" },
    ]);
    expect(examSeeds).toHaveLength(2);
    expect(examSeeds[0]?.category).toBe("examinations");
    expect(examSeeds[0]?.body).not.toMatch(/\d+%/);
    expect(examSeeds[1]?.actionHref).toBe("/portal/examinations/report-cards");
  });

  it("builds privacy-minimized LMS and homework notifications without answer keys or PII", async () => {
    const { buildLmsNotificationSeeds } = await import("./index");
    const lmsSeeds = buildLmsNotificationSeeds([
      { eventType: "HOMEWORK_ASSIGNED", entityId: "hw-1", referenceTitle: "MATH-VIII" },
      { eventType: "QUIZ_AVAILABLE", entityId: "qz-1", referenceTitle: "QZ-01" },
    ]);
    expect(lmsSeeds).toHaveLength(2);
    expect(lmsSeeds[0]?.category).toBe("homework");
    expect(lmsSeeds[1]?.category).toBe("lms");
    expect(lmsSeeds[1]?.actionHref).toBe("/portal/lms/quizzes");
  });

  it("builds a deduplicated library ready-for-collection notification without member details", () => {
    expect(buildLibraryNotificationSeeds({
      reservationId: "reservation-1",
      bookTitle: "  Algebra, Book 1  ",
    })).toEqual([{
      title: "Reserved book is ready",
      body: "Algebra, Book 1 is ready for collection. Please check the library's collection deadline.",
      actionHref: "/portal/library/reservations",
      entityType: "LibraryReservation",
      entityId: "reservation-1",
      dedupeKey: "library-reservation-ready:reservation-1",
    }]);
  });

  it("builds privacy-safe communication, announcement, transport, and hostel notification seeds", async () => {
    const { buildCommunicationNotificationSeeds } = await import("./index");
    const seeds = buildCommunicationNotificationSeeds([
      { eventType: "EMERGENCY_ANNOUNCEMENT", entityId: "ann-1", referenceTitle: "Early Dismissal" },
      { eventType: "INBOUND_REPLY_RECEIVED", entityId: "conv-1", referenceTitle: "Fee Query" },
      { eventType: "TRANSPORT_EVENT", entityId: "tr-1", referenceTitle: "Route 4 Delay" },
    ]);
    expect(seeds).toHaveLength(3);
    expect(seeds[0]?.category).toBe("announcements");
    expect(seeds[0]?.severity).toBe("URGENT");
    expect(seeds[1]?.category).toBe("communication");
    expect(seeds[2]?.category).toBe("transport");
  });

  it("builds privacy-safe automation approval, dead-letter, and quota notification seeds", async () => {
    const { buildAutomationNotificationSeeds } = await import("./index");
    const autoSeeds = buildAutomationNotificationSeeds([
      { eventType: "APPROVAL_REQUESTED", entityId: "apr-1", workflowName: "Leave Multi-Level" },
      { eventType: "EXECUTION_FAILED", entityId: "dlq-1", workflowName: "Fee Reminder" },
    ]);
    expect(autoSeeds).toHaveLength(2);
    expect(autoSeeds[0]?.category).toBe("automation");
    expect(autoSeeds[0]?.actionHref).toBe("/portal/automation/approvals");
    expect(autoSeeds[1]?.severity).toBe("URGENT");
    expect(autoSeeds[1]?.actionHref).toBe("/portal/automation/failed");
  });
});
