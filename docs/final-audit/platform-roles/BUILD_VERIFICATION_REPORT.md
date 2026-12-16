# Build verification report

The root pnpm build command completed Prisma Client generation in 415 seconds, then failed while the worker TypeScript compiler reached the default 2 GB Node heap limit. The failure was an out-of-memory exit, not a reported TypeScript diagnostic.

A sequential Turbo build retry with an 8 GB Node heap passed the worker TypeScript task, then failed in the Next webpack worker with a Node.js `write UNKNOWN` error. A web-only retry used the separate `.next-audit` output directory, an 8 GB heap, and the build worker disabled through a temporary audit-only config flag. It was interrupted after more than 20 minutes without stage progress. The partial output contains route manifests but no production build ID and is not runnable as a verified build.

Next emitted a warning that it ignored `pnpm-workspace.yaml` in the OneDrive parent directory because that directory is outside the Git repository. Next advised setting `outputFileTracingRoot`. A separate isolated dev-server attempt also failed to serve platform routes and was stopped after requests timed out and its process exceeded 800 MiB.

Build verdict BLOCKED. No optimized production build completed in this audit. Do not infer production readiness from the successful TypeScript checks.
