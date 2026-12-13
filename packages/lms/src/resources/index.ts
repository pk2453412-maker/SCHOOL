import { sanitizeExternalResourceUrl, sanitizeLmsRichText } from "../lessons/index";

export const ALLOWED_LMS_MATERIAL_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "text/plain",
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "audio/mp4",
]);

export function normalizeLearningMaterialInput<T extends { title: string; description?: string; externalUrl?: string | null }>(
  input: T,
): T {
  return {
    ...input,
    title: sanitizeLmsRichText(input.title).slice(0, 200),
    description: input.description ? sanitizeLmsRichText(input.description).slice(0, 1500) : undefined,
    externalUrl: input.externalUrl ? sanitizeExternalResourceUrl(input.externalUrl) : null,
  };
}
