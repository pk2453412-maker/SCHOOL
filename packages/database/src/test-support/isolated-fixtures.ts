import { PrismaPg } from "@prisma/adapter-pg";
import { Client, Pool } from "pg";
import { PrismaClient } from "../../generated/client/client";

/** Prepare and remove synthetic fixtures with a separate login from the RLS assertions. */
export async function openIsolatedFixtureClient(runtimeUrl: string) {
  const runtime = new URL(runtimeUrl);
  const password = process.env.QA_POSTGRES_BOOTSTRAP_PASSWORD;
  const instanceId = process.env.QA_DATABASE_INSTANCE_ID;
  const marker = process.env.QA_DATABASE_MARKER;
  if (
    process.env.QA_ENVIRONMENT !== "isolated-test" || runtime.hostname !== "127.0.0.1" ||
    runtime.pathname !== "/arclivo_qa" || !password || !instanceId || !marker
  ) {
    throw new Error("The RLS fixture client requires the dedicated local QA PostgreSQL instance.");
  }

  const restricted = new Client({ connectionString: runtime.href, connectionTimeoutMillis: 5000 });
  try {
    await restricted.connect();
    const { rows: [proof] } = await restricted.query(
      `SELECT marker, instance_id, current_database() AS database_name,
         host(inet_server_addr()) AS server_address, rolsuper, rolbypassrls
       FROM qa_control.environment_marker, pg_roles
       WHERE marker_name = 'environment' AND rolname = current_user`,
    );
    if (proof?.marker !== marker || proof.instance_id !== instanceId ||
        proof.database_name !== "arclivo_qa" || proof.server_address !== "127.0.0.1" ||
        proof.rolsuper || proof.rolbypassrls) {
      throw new Error("QA PostgreSQL runtime or isolation marker did not match the fixture target.");
    }
  } finally {
    await restricted.end();
  }

  runtime.username = "arclivo_qa_bootstrap";
  runtime.password = password;
  const pool = new Pool({ connectionString: runtime.href, max: 1, connectionTimeoutMillis: 5000 });
  const client = new PrismaClient({ adapter: new PrismaPg(pool) });
  return { client, close: async () => { await client.$disconnect(); await pool.end(); } };
}
