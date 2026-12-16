import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repositoryRoot = resolve(webRoot, "../..");
process.loadEnvFile(resolve(repositoryRoot, ".env"));

const nextCli = resolve(webRoot, "node_modules/next/dist/bin/next");
process.argv = [process.argv[0], nextCli, "dev", "--webpack", ...process.argv.slice(2)];
createRequire(import.meta.url)(nextCli);
