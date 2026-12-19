import { describe, expect, it } from "vitest";
import { MOBILE_ENDPOINTS, buildQueryPath } from "@arclivo/api-client";
import { translatePortalText } from "@arclivo/portal-core";

describe("Phase 5 cross-role data contracts and localization parity", () => {
  it("routes all cross-role workflows to the same authoritative ERP APIs", () => {
    // 1. Homework publish -> Student sees -> Parent sees
    expect(MOBILE_ENDPOINTS.studentHomework).toContain("/self-service/student/");
    expect(MOBILE_ENDPOINTS.parentHomework).toContain("/self-service/parent/");
    expect(MOBILE_ENDPOINTS.parentHomeworkDetail("hw-1")).toBe("/api/v1/school/self-service/parent/homework/hw-1");

    // 2. Teacher attendance -> Student & Parent attendance
    expect(buildQueryPath(MOBILE_ENDPOINTS.parentAttendanceDetail, { studentId: "c1", month: "2026-12" })).toBe(
      "/api/v1/school/self-service/parent/attendance/detail?studentId=c1&month=2026-12",
    );

    // 3. Teacher marks -> Published results & Report Cards
    expect(MOBILE_ENDPOINTS.teacherMarksBulk("exam-1")).toBe(
      "/api/v1/school/self-service/teacher/marks/exam-1/bulk",
    );
    expect(MOBILE_ENDPOINTS.parentReportCardPdf("rc-1")).toBe(
      "/api/v1/school/self-service/parent/report-cards/rc-1/pdf",
    );

    // 4. Parent fee checkout -> Server sandbox verify -> Official receipt PDF
    expect(MOBILE_ENDPOINTS.parentFeeCheckout).toBe("/api/v1/school/payments/checkout");
    expect(MOBILE_ENDPOINTS.parentFeeSandbox).toBe("/api/v1/school/payments/sandbox");
    expect(MOBILE_ENDPOINTS.parentFeeReceiptPdf("rec-1")).toBe("/api/v1/school/fees/receipts/rec-1/pdf");

    // 5. Parent leave <-> Teacher class-teacher approval
    expect(MOBILE_ENDPOINTS.parentLeave).toBe("/api/v1/school/self-service/parent/leave");
    expect(MOBILE_ENDPOINTS.teacherClassTeacher).toBe("/api/v1/school/self-service/teacher/class-teacher");

    // 6. Parent moderated message <-> Teacher moderated inbox
    expect(MOBILE_ENDPOINTS.parentMessageThread("conv-1")).toBe(
      "/api/v1/school/self-service/parent/messages/conv-1",
    );
    expect(MOBILE_ENDPOINTS.teacherMessageThread("conv-1")).toBe(
      "/api/v1/school/self-service/teacher/messages/conv-1",
    );
  });

  it("translates all primary Phase 5 Parent and Teacher labels into Hindi", () => {
    const requiredKeys = [
      "Today's Attendance",
      "Pending Homework",
      "Outstanding Fees",
      "Upcoming Exam",
      "Apply Leave",
      "Child Profile",
      "Attendance Calendar",
      "Leave Requests",
      "Academic Performance",
      "Examinations & Report Cards",
      "Parent-Teacher Meetings",
      "Transport & Hostel",
      "Library",
      "Next Class",
      "Pending Attendance",
      "Homework to Review",
      "Pending Marks",
      "Assigned Classes",
      "Student Directory",
      "Mark Attendance",
      "Mark All Present",
      "Submission Review",
      "Learning Materials",
      "Lesson Plans",
      "Syllabus Progress",
      "Marks Entry",
      "Online Assessments",
      "Academic Analytics",
      "Class Teacher Workspace",
      "Class Announcements",
      "Parent Messages",
      "Personal Attendance",
      "Leave Management",
    ];
    for (const key of requiredKeys) {
      const hi = translatePortalText("hi", key);
      expect(hi).not.toBe(key);
      expect(hi.length).toBeGreaterThan(0);
    }
  });
});
