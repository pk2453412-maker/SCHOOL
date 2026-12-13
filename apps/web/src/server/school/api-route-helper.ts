import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  type AuthenticatedSession,
} from "@arclivo/auth";
import { errorResponse } from "@/server/api-response";
import { AcademicsServiceError } from "@/server/academics/academics-auth";
import { AnalyticsServiceError } from "@/server/analytics/analytics-auth";
import { AttendanceServiceError } from "@/server/attendance/attendance-auth";
import { AutomationServiceError } from "@/server/automation/automation-auth";
import { CommunicationServiceError } from "@/server/communication/communication-auth";
import { DashboardServiceError } from "@/server/dashboard/dashboard.service";
import { ExaminationsServiceError } from "@/server/examinations/examinations-auth";
import { FinanceServiceError } from "@/server/finance/finance-auth";
import { HrmsServiceError } from "@/server/hrms/hrms-auth";
import { LmsServiceError } from "@/server/lms/lms-auth";
import { LibraryServiceError } from "@/server/library/library-auth";
import { MobileServiceError } from "@/server/mobile/mobile-core.service";
import { PayrollServiceError } from "@/server/payroll/payroll-auth";
import { OperationsServiceError } from "@/server/operations/operations-auth";
import { SchoolErpError } from "@/server/school/school-erp.service";
import { SearchServiceError } from "@/server/search/search.service";
import { StudentServiceError } from "@/server/students/student-auth";
import { WorkspaceError } from "@/server/workspace/workspace.service";

export function attachRotatedSessionCookies(response: NextResponse, session: AuthenticatedSession) {
  const maxAgeSeconds = Math.max(
    60,
    Math.floor((session.absoluteExpiresAt.getTime() - Date.now()) / 1000),
  );
  response.cookies.set(
    SESSION_COOKIE_NAME,
    session.rawSessionToken,
    sessionCookieOptions(maxAgeSeconds),
  );
  if (session.rawRefreshToken) {
    response.cookies.set(
      REFRESH_COOKIE_NAME,
      session.rawRefreshToken,
      sessionCookieOptions(maxAgeSeconds),
    );
  }
}

export function handleSchoolApiError(error: unknown) {
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      {
        data: null,
        error: {
          code: "VALIDATION_ERROR",
          message: error.issues[0]?.message ?? "Invalid request.",
        },
      },
      { status: 400 },
    );
  }
  if (error instanceof SyntaxError) {
    return errorResponse("INVALID_JSON", "Request body must contain valid JSON.", 400);
  }
  if (
    error instanceof WorkspaceError ||
    error instanceof DashboardServiceError ||
    error instanceof SearchServiceError ||
    error instanceof SchoolErpError ||
    error instanceof StudentServiceError ||
    error instanceof HrmsServiceError ||
    error instanceof AcademicsServiceError ||
    error instanceof AttendanceServiceError ||
    error instanceof FinanceServiceError ||
    error instanceof PayrollServiceError ||
    error instanceof ExaminationsServiceError ||
    error instanceof LmsServiceError ||
    error instanceof LibraryServiceError ||
    error instanceof MobileServiceError ||
    error instanceof OperationsServiceError ||
    error instanceof CommunicationServiceError ||
    error instanceof AutomationServiceError ||
    error instanceof AnalyticsServiceError
  ) {
    if (
      (error instanceof HrmsServiceError ||
        error instanceof AcademicsServiceError ||
        error instanceof AttendanceServiceError ||
        error instanceof ExaminationsServiceError ||
        error instanceof LmsServiceError ||
        error instanceof LibraryServiceError ||
        error instanceof CommunicationServiceError ||
        error instanceof AutomationServiceError ||
        error instanceof AnalyticsServiceError) &&
      error.details
    ) {
      return NextResponse.json(
        { data: null, error: { code: error.code, message: error.message, details: error.details } },
        { status: error.status },
      );
    }
    return errorResponse(error.code, error.message, error.status);
  }
  return errorResponse("INTERNAL_ERROR", "Unable to process school workspace request.", 500);
}
