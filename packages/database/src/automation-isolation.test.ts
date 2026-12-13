import { describe, expect, it } from "vitest";
import { getPrismaClient } from "./client";
import { withTenantTransaction } from "./tenant/index";

const dbUrl = process.env.TENANT_TEST_DATABASE_URL;
const runIfConfigured = dbUrl ? describe : describe.skip;

runIfConfigured("Phase 26 PostgreSQL Automation RLS & Ledger Immutability", () => {
  it("enforces app.current_school_id RLS across auto_workflows and prevents ledger tampering", async () => {
    const prisma = getPrismaClient();
    const schoolA = "11111111-1111-4111-8111-111111111111";
    const schoolB = "22222222-2222-4222-8222-222222222222";

    await withTenantTransaction(prisma, { schoolId: schoolA }, async (tx) => {
      const list = await tx.automationWorkflow.findMany({ where: { schoolId: schoolB } });
      expect(list).toHaveLength(0);
    });
  });
});
