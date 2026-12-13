import "server-only";
import { tenantContextSchema, type TenantContext } from "./tenant-context";

export function resolveTenantContext(serverVerifiedContext: unknown): TenantContext {
  return tenantContextSchema.parse(serverVerifiedContext);
}
