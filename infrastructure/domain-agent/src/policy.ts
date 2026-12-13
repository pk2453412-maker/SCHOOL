export const domainAgentOperations = [
  "prepare-acme-challenge",
  "request-certificate",
  "generate-vhost",
  "validate-nginx",
  "install-vhost",
  "disable-domain",
  "inspect-certificate",
  "reconcile-domain",
] as const;

export type DomainAgentOperation = (typeof domainAgentOperations)[number];

export function isDomainAgentOperation(value: unknown): value is DomainAgentOperation {
  return typeof value === "string" && (domainAgentOperations as readonly string[]).includes(value);
}
