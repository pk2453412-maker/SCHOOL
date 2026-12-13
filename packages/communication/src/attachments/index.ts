import type { CommChannelType } from "../types/index.js";

const BLOCKED_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".ps1",
  ".vbs",
  ".js",
  ".msi",
  ".scr",
  ".jar",
]);

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const CHANNEL_MAX_BYTES: Record<CommChannelType, number> = {
  WHATSAPP: 16 * 1024 * 1024,
  EMAIL: 20 * 1024 * 1024,
  SMS: 0,
  WEB_PUSH: 0,
  MOBILE_PUSH: 0,
  IN_APP: 10 * 1024 * 1024,
};

export function validateCommunicationAttachment(input: {
  channel: CommChannelType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): { valid: boolean; reason?: string } {
  const lowerName = input.fileName.trim().toLowerCase();
  for (const ext of BLOCKED_EXTENSIONS) {
    if (lowerName.endsWith(ext)) {
      return { valid: false, reason: `Executable/script attachment extension "${ext}" is blocked.` };
    }
  }
  if (!ALLOWED_MIME_TYPES.has(input.mimeType.toLowerCase())) {
    return { valid: false, reason: `Attachment MIME type "${input.mimeType}" is not permitted.` };
  }
  const maxBytes = CHANNEL_MAX_BYTES[input.channel];
  if (maxBytes === 0) {
    return { valid: false, reason: `Channel ${input.channel} does not support binary attachments.` };
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    return {
      valid: false,
      reason: `Attachment size ${input.sizeBytes} bytes exceeds limit (${maxBytes} bytes) for ${input.channel}.`,
    };
  }
  return { valid: true };
}
