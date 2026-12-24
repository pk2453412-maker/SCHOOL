import "server-only";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@arclivo/database/client";
import { defaultRoleTemplates } from "../registry/role-registry";
import { permissionRegistry } from "../registry/permission-registry";

if (process.env.QA_ENVIRONMENT !== "isolated-test") {
  loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../../.env") });
}

const connectionString = process.env.DATABASE_MIGRATION_URL;
if (!connectionString?.startsWith("postgresql://")) {
  throw new Error("DATABASE_MIGRATION_URL must be configured for authorization catalog seeding.");
}

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 1500 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

try {
  const rows = await prisma.$queryRaw<Array<{ current_user: string; is_migrator: boolean }>>`
    SELECT current_user, pg_has_role(current_user, 'arclivo_migrator', 'MEMBER') AS is_migrator
  `;
  if (!rows[0]?.is_migrator) {
    throw new Error("Authorization catalog seeding requires the arclivo_migrator database role.");
  }

  await prisma.$transaction(async (transaction) => {
    const permissionIdByKey = new Map<string, string>();
    for (const permission of permissionRegistry) {
      const saved = await transaction.permission.upsert({
        where: { key: permission.key },
        create: {
          id: randomUUID(),
          key: permission.key,
          displayName: permission.displayName,
          description: permission.description,
          module: permission.module,
          action: permission.action,
          allowedScopes: [...permission.allowedScopes],
          contexts: [...permission.contexts],
          risk: permission.risk,
          delegable: permission.delegable,
          featureKey: permission.featureKey,
          status: permission.status,
        },
        update: {
          displayName: permission.displayName,
          description: permission.description,
          module: permission.module,
          action: permission.action,
          allowedScopes: [...permission.allowedScopes],
          contexts: [...permission.contexts],
          risk: permission.risk,
          delegable: permission.delegable,
          featureKey: permission.featureKey,
          status: permission.status,
        },
        select: { id: true },
      });
      permissionIdByKey.set(permission.key, saved.id);
    }

    for (const template of defaultRoleTemplates) {
      const existing = await transaction.role.findFirst({
        where: { key: template.key, context: template.context, schoolId: null },
        select: { id: true },
      });

      const roleId = existing?.id ?? randomUUID();
      if (!existing) {
        await transaction.role.create({
          data: {
            id: roleId,
            key: template.key,
            displayName: template.displayName,
            description: template.description,
            context: template.context,
            isSystem: true,
            isCustom: false,
            isProtected: template.protected,
            isActive: true,
            requiresTwoFactor: template.requiresTwoFactor,
            templateVersion: 1,
          },
        });
      } else if (template.context === "PLATFORM") {
        await transaction.role.update({
          where: { id: roleId },
          data: { displayName: template.displayName, description: template.description },
        });
      }

      const grants = template.permissions
        .map((grant) => {
          const permission = permissionRegistry.find(({ key }) => key === grant.permissionKey);
          const permissionId = permissionIdByKey.get(grant.permissionKey);
          if (!permission || !permissionId || permission.status !== "IMPLEMENTED") return undefined;
          return {
            id: randomUUID(),
            roleId,
            permissionId,
            allowedScopes: [...grant.scopes],
          };
        })
        .filter((grant) => grant !== undefined);
      if (grants.length > 0) {
        const validPermIds = grants.map((g) => g.permissionId);
        await transaction.rolePermission.deleteMany({
          where: { roleId, permissionId: { notIn: validPermIds } },
        });
        await transaction.rolePermission.createMany({
          data: grants,
          skipDuplicates: true,
        });
      }
    }

    await transaction.authorizationVersion.upsert({
      where: { scopeKey: "PLATFORM" },
      create: {
        id: randomUUID(),
        context: "PLATFORM",
        scopeKey: "PLATFORM",
        version: 1,
      },
      update: { version: { increment: 1 } },
    });

    const schools = await transaction.school.findMany({ select: { id: true } });
    for (const s of schools) {
      await transaction.authorizationVersion.upsert({
        where: { schoolId: s.id },
        create: {
          id: randomUUID(),
          context: "SCHOOL",
          scopeKey: s.id,
          schoolId: s.id,
          version: 2,
        },
        update: { version: { increment: 1 } },
      });
    }
  });
  console.info("Authorization permissions and default role templates seeded.");
} finally {
  await prisma.$disconnect();
  await pool.end();
}
