import { domainToASCII } from "node:url";

export function normalizeHostname(hostname: string): string {
  const trimmed = hostname.trim();
  if (!trimmed || /[\s/:@?#\\]/.test(trimmed)) {
    throw new Error("Hostname must not contain a scheme, port, path, or whitespace");
  }

  const ascii = domainToASCII(trimmed.toLowerCase().replace(/\.$/, ""));
  if (!ascii || ascii.length > 253) {
    throw new Error("Hostname is invalid");
  }

  const labels = ascii.split(".");
  if (
    labels.some(
      (label) =>
        label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
    )
  ) {
    throw new Error("Hostname is invalid");
  }

  return ascii;
}
