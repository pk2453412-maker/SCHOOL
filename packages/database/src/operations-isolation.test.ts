import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl = process.env.TENANT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Phase 24 Operations PostgreSQL RLS isolation", () => {
  let prisma: import("../generated/client/client").PrismaClient;
  let pool: import("pg").Pool;
  let applyTenantContext: typeof import("./tenant/tenant-transaction").applyTenantContext;
  beforeAll(async () => {
    if (!databaseUrl) throw new Error("TENANT_TEST_DATABASE_URL is required");
    const [{ PrismaClient }, { PrismaPg }, { Pool }, tenant] = await Promise.all([
      import("../generated/client/client"),
      import("@prisma/adapter-pg"),
      import("pg"),
      import("./tenant/tenant-transaction"),
    ]);
    pool = new Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 1500 });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    applyTenantContext = tenant.applyTenantContext;
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("isolates transport vehicle and hostel records under FORCE ROW LEVEL SECURITY", async () => {
    const schoolAId = randomUUID();
    const schoolBId = randomUUID();
    const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
    const vehicleId = randomUUID();
    const hostelId = randomUUID();
    const rollback = new Error("Roll back fictional operations fixtures");
    await expect(prisma.$transaction(async (tx) => {
      for (const [id, code] of [[schoolAId, `OPS-A-${suffix}`], [schoolBId, `OPS-B-${suffix}`]] as const) {
        await applyTenantContext(tx, { schoolId: id, requestId: `ops-init-${suffix}` });
        await tx.school.create({ data: { id, schoolCode: code, slug: code.toLowerCase(), name: code, status: "ACTIVE" } });
      }
      await applyTenantContext(tx, { schoolId: schoolAId, requestId: `ops-write-a-${suffix}` });
      await tx.$executeRaw`
        INSERT INTO "transport_vehicles" ("id", "school_id", "vehicle_no", "registration_no", "name", "vehicle_type", "passenger_capacity", "fuel_type", "updated_at")
        VALUES (${vehicleId}::uuid, ${schoolAId}::uuid, ${`BUS-${suffix}`}, ${`REG-${suffix}`}, 'Test Bus', 'BUS', 20, 'DIESEL', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "hostels" ("id", "school_id", "code", "name", "approved_capacity", "updated_at")
        VALUES (${hostelId}::uuid, ${schoolAId}::uuid, ${`H-${suffix}`}, 'Test Hostel', 40, CURRENT_TIMESTAMP)
      `;
      expect(await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${vehicleId}::uuid`).toEqual([{ id: vehicleId }]);
      expect(await tx.$queryRaw`SELECT "id" FROM "hostels" WHERE "id" = ${hostelId}::uuid`).toEqual([{ id: hostelId }]);
      await applyTenantContext(tx, { schoolId: schoolBId, requestId: `ops-read-b-${suffix}` });
      const vehicles = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${vehicleId}::uuid`;
      const hostels = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "hostels" WHERE "id" = ${hostelId}::uuid`;
      expect(vehicles).toHaveLength(0);
      expect(hostels).toHaveLength(0);
      throw rollback;
    })).rejects.toBe(rollback);
  });
});
