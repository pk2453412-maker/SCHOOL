import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

const root = process.cwd();
const values = parseEnv(await readFile(resolve(root, ".env.test.platform-accounts"), "utf8"));
const secret = values.PLATFORM_SUPER_ADMIN_DEMO_TOTP_SECRET;
if (!secret) throw new Error("The isolated QA Super Admin TOTP fixture is missing.");
const authRequire = createRequire(resolve(root, "packages/auth/package.json"));
const { TOTP } = authRequire("otpauth");
process.stdout.write(new TOTP({ secret }).generate());
