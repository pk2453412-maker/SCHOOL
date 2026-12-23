import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getPrismaClient } from "./client";
import { applyTenantContext } from "./tenant/index";

const dbUrl = process.env.TENANT_TEST_DATABASE_URL;
const runIfConfigured = dbUrl ? describe : describe.skip;

runIfConfigured("Phase 26 PostgreSQL Automation RLS & Ledger Immutability", () => {
  it("enforces app.current_school_id RLS across auto_workflows and prevents ledger tampering", async () => {
    const prisma = getPrismaClient();
    const schoolA = randomUUID();
    const schoolB = randomUUID();
    const actor = randomUUID();
    const eventId = randomUUID();

    await expect(prisma.$transaction(async (tx) => {
      for (const id of [schoolA, schoolB]) {
        await applyTenantContext(tx, { schoolId: id });
        await tx.school.create({ data: {
          id, schoolCode: `AUTO-${id.slice(0, 12)}`, slug: `auto-${id}`, name: "Automation QA school", status: "ACTIVE",
        } });
      }
      await applyTenantContext(tx, { schoolId: schoolA });
      const workflow = await tx.automationWorkflow.create({ data: {
        schoolId: schoolA, code: "QA-ISOLATION", name: "Fictional workflow", createdByUserId: actor,
      } });
      await tx.$executeRaw`
        INSERT INTO "auto_audit_events" ("id", "school_id", "action", "entity_type", "entity_id")
        VALUES (${eventId}::uuid, ${schoolA}::uuid, 'QA_CREATED', 'workflow', ${workflow.id})
      `;
      expect(await tx.automationWorkflow.findMany({ where: { id: workflow.id } })).toHaveLength(1);
      await applyTenantContext(tx, { schoolId: schoolB });
      expect(await tx.automationWorkflow.findMany({ where: { id: workflow.id } })).toHaveLength(0);
      await applyTenantContext(tx, { schoolId: schoolA });
      await tx.$executeRaw`UPDATE "auto_audit_events" SET "action" = 'QA_MUTATED' WHERE "id" = ${eventId}::uuid`;
    })).rejects.toThrow("Immutable Phase 26 automation history/audit ledger record");
  });
});
