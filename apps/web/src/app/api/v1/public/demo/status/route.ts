import { NextResponse } from "next/server";
import { DEMO_ACADEMY_META } from "@/features/marketing/live-demo/fixtures/demo-academy-fixtures";

export const dynamic = "force-dynamic";

export function GET() {
  const demoDbConfigured = Boolean(process.env.DEMO_DATABASE_URL);

  return NextResponse.json(
    {
      institution: DEMO_ACADEMY_META.schoolName,
      schoolCode: DEMO_ACADEMY_META.schoolCode,
      mode: "SESSION_ISOLATED_SANDBOX",
      productionDatabaseAccessible: false,
      externalGatewaysDisabled: true,
      superAdminExposed: false,
      dedicatedDemoDatabaseConfigured: demoDbConfigured,
      allowedRoles: [
        "ADMIN",
        "PRINCIPAL",
        "TEACHER",
        "STUDENT",
        "PARENT",
        "ACCOUNTANT",
        "EMPLOYEE",
      ],
    },
    { status: 200 },
  );
}
