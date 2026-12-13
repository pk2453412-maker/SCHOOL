const allowedSupportMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
]);

export function isAllowedSupportAttachmentMimeType(mimeType: string): boolean {
  return allowedSupportMimeTypes.has(mimeType);
}

export function hasValidSupportAttachmentSignature(mimeType: string, bytes: Uint8Array): boolean {
  if (!isAllowedSupportAttachmentMimeType(mimeType) || bytes.length === 0) return false;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const webp =
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP";
  const pdf = String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-";
  const text = mimeType === "text/plain" && !bytes.some((value) => value === 0);
  if (mimeType === "image/jpeg") return jpeg;
  if (mimeType === "image/png") return png;
  if (mimeType === "image/webp") return webp;
  if (mimeType === "application/pdf") return pdf;
  return text;
}
