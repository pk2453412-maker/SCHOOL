export const MAX_STUDIO_LOGO_BYTES = 2 * 1024 * 1024;
export const ALLOWED_LOGO_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"] as const;
export const ALLOWED_LOGO_MIMES = ["image/png", "image/jpeg", "image/webp"] as const;

export type LogoValidationResult =
  | {
      valid: true;
      detectedFormat: "image/png" | "image/jpeg" | "image/webp";
    }
  | {
      valid: false;
      reason: string;
    };

export function inspectRasterMagicBytes(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: "RIFF" .... "WEBP"
  const riff = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
  if (riff === "RIFF" && webp === "WEBP") {
    return "image/webp";
  }

  return null;
}

export function validateLogoHeaderAndMetadata(input: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  headerBytes: Uint8Array;
}): LogoValidationResult {
  const lowerName = input.fileName.toLowerCase();
  const hasAllowedExtension = ALLOWED_LOGO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  if (!hasAllowedExtension) {
    return {
      valid: false,
      reason: "Only raster PNG, JPEG, or WebP emblem files are accepted in public previews (SVG and scripts are blocked).",
    };
  }

  if (input.sizeBytes <= 16) {
    return {
      valid: false,
      reason: "Selected file appears empty or incomplete.",
    };
  }

  if (input.sizeBytes > MAX_STUDIO_LOGO_BYTES) {
    return {
      valid: false,
      reason: "Emblem file exceeds the 2 MB public preview size limit.",
    };
  }

  const normalizedMime = input.mimeType.toLowerCase();
  if (
    normalizedMime &&
    !ALLOWED_LOGO_MIMES.includes(normalizedMime as (typeof ALLOWED_LOGO_MIMES)[number])
  ) {
    return {
      valid: false,
      reason: "Reported MIME type is not a supported raster format (PNG, JPEG, or WebP).",
    };
  }

  const detected = inspectRasterMagicBytes(input.headerBytes);
  if (!detected) {
    return {
      valid: false,
      reason: "File binary signature does not match valid PNG, JPEG, or WebP headers.",
    };
  }

  return { valid: true, detectedFormat: detected };
}

export async function validateAndCreateLogoObjectUrl(file: File): Promise<
  | { valid: true; objectUrl: string; width: number; height: number; mime: string }
  | { valid: false; reason: string }
> {
  const buffer = await file.slice(0, 64).arrayBuffer();
  const headerResult = validateLogoHeaderAndMetadata({
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    headerBytes: new Uint8Array(buffer),
  });

  if (!headerResult.valid) {
    return headerResult;
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error("Image could not be decoded by browser."));
      img.src = objectUrl;
    });

    if (
      dimensions.width < 32 ||
      dimensions.height < 32 ||
      dimensions.width > 4096 ||
      dimensions.height > 4096
    ) {
      URL.revokeObjectURL(objectUrl);
      return {
        valid: false,
        reason: "Emblem dimensions must be between 32×32 px and 4096×4096 px.",
      };
    }

    return {
      valid: true,
      objectUrl,
      width: dimensions.width,
      height: dimensions.height,
      mime: headerResult.detectedFormat,
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    return {
      valid: false,
      reason: "Uploaded file could not be safely decoded as an image.",
    };
  }
}
