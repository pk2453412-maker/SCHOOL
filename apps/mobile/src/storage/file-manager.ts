import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { MOBILE_API_VERSION } from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { assertRelativeApiPath, MobileApiError } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

const PRIVATE_CACHE_DIR_NAME = "arclivo-private-docs";
const MAX_TEMP_RETENTION_MS = 24 * 60 * 60 * 1000;

function getPrivateCacheDir(): Directory {
  const dir = new Directory(Paths.cache, PRIVATE_CACHE_DIR_NAME);
  try {
    if (!dir.exists) {
      dir.create({ intermediates: true, idempotent: true });
    }
  } catch {
    // Ignore when running inside Node Vitest without native Paths.
  }
  return dir;
}

function sanitizeFilename(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "document";
}

export function extensionForMimeType(mimeType: string): string {
  if (mimeType.includes("csv")) return ".csv";
  if (mimeType.includes("pdf")) return ".pdf";
  if (mimeType.includes("png")) return ".png";
  if (mimeType.includes("webp")) return ".webp";
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return ".jpg";
  if (mimeType.includes("mp4")) return ".mp4";
  return ".bin";
}

export async function downloadAuthorizedPrivateDocument(params: {
  path: string;
  title: string;
  mimeType: string;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}): Promise<{ file: File; localUri: string }> {
  assertRelativeApiPath(params.path);
  const accessToken = useAuthStore.getState().accessToken;
  if (!accessToken) {
    throw new MobileApiError("Sign in to access private school documents.", 401, "UNAUTHENTICATED");
  }

  const { apiBaseUrl } = getMobilePublicEnvironment();
  const dir = getPrivateCacheDir();
  const ext = extensionForMimeType(params.mimeType);
  const safeName = `${sanitizeFilename(params.title)}${ext}`;
  const target = new File(dir, safeName);

  const downloaded = await File.downloadFileAsync(`${apiBaseUrl}${params.path}`, target, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "X-Api-Version": MOBILE_API_VERSION,
    },
    idempotent: true,
    signal: params.signal,
    onProgress: (p) => {
      if (p.totalBytes > 0 && params.onProgress) {
        params.onProgress(Math.min(100, Math.round((p.bytesWritten / p.totalBytes) * 100)));
      }
    },
  });

  return { file: downloaded, localUri: downloaded.uri };
}

export async function openPrivateDocumentPreview(file: File, title: string, mimeType: string): Promise<boolean> {
  try {
    const canPreview = await File.canPreview(file);
    if (!canPreview) return false;
    await File.preview(file, { title, mimeType });
    return true;
  } catch {
    return false;
  }
}

export async function shareDownloadedPrivateFile(localUri: string, mimeType: string, title: string): Promise<boolean> {
  try {
    const available = await Sharing.isAvailableAsync();
    if (!available) return false;
    await Sharing.shareAsync(localUri, { mimeType, dialogTitle: title });
    return true;
  } catch {
    return false;
  }
}

export async function clearTemporaryPrivateDocuments(): Promise<void> {
  try {
    const dir = new Directory(Paths.cache, PRIVATE_CACHE_DIR_NAME);
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // Ignore errors in non-native environments or already cleaned cache.
  }
}

export async function purgeExpiredPrivateDocuments(): Promise<void> {
  try {
    const dir = new Directory(Paths.cache, PRIVATE_CACHE_DIR_NAME);
    if (!dir.exists) return;
    const now = Date.now();
    for (const entry of dir.list()) {
      if (entry instanceof File && typeof entry.modificationTime === "number") {
        if (now - entry.modificationTime > MAX_TEMP_RETENTION_MS) {
          entry.delete();
        }
      }
    }
  } catch {
    // Ignore cleanup errors outside native FS.
  }
}
