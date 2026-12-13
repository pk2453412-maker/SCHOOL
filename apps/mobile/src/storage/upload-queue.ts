import { MOBILE_API_VERSION } from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { MobileApiError, refreshMobileSessionSingleFlight } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

export interface SelectedUploadAsset {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
}

export interface UploadTaskHandle {
  cancel: () => void;
  promise: Promise<{
    fileAssetId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  }>;
}

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export function validateUploadAsset(asset: SelectedUploadAsset): { valid: boolean; reason?: string } {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(asset.mimeType)) {
    return {
      valid: false,
      reason: "Only JPEG, PNG, WebP images and PDF files are allowed.",
    };
  }
  if (typeof asset.sizeBytes === "number" && asset.sizeBytes > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      reason: "Selected file exceeds the 20 MB per-file upload limit.",
    };
  }
  return { valid: true };
}

/**
 * Streams multipart uploads via XMLHttpRequest so callers receive live progress updates
 * and can cancel in-flight transfers before completion without loading the full file into JS RAM.
 */
export function startTrackedMultipartUpload(params: {
  path: string;
  asset: SelectedUploadAsset;
  onProgress?: (percent: number) => void;
}): UploadTaskHandle {
  const validation = validateUploadAsset(params.asset);
  if (!validation.valid) {
    return {
      cancel: () => undefined,
      promise: Promise.reject(
        new MobileApiError(validation.reason ?? "Invalid file.", 400, "INVALID_UPLOAD"),
      ),
    };
  }

  let xhr: XMLHttpRequest | null = null;
  let cancelled = false;

  const executeAttempt = (allowRefreshRetry: boolean): Promise<{
    fileAssetId: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  }> =>
    new Promise((resolve, reject) => {
      if (cancelled) {
        reject(new MobileApiError("Upload cancelled.", 499, "UPLOAD_CANCELLED"));
        return;
      }

      const { apiBaseUrl } = getMobilePublicEnvironment();
      const accessToken = useAuthStore.getState().accessToken;
      const formData = new FormData();
      formData.append("file", {
        uri: params.asset.uri,
        name: params.asset.name,
        type: params.asset.mimeType,
      } as unknown as Blob);

      xhr = new XMLHttpRequest();
      xhr.open("POST", `${apiBaseUrl}${params.path}`);
      xhr.setRequestHeader("Accept", "application/json");
      xhr.setRequestHeader("X-Api-Version", MOBILE_API_VERSION);
      if (accessToken) {
        xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0 && params.onProgress) {
          params.onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };

      xhr.onerror = () => {
        reject(new MobileApiError("Network failure during file upload.", 0, "UPLOAD_NETWORK_ERROR"));
      };

      xhr.onabort = () => {
        reject(new MobileApiError("Upload cancelled by user.", 499, "UPLOAD_CANCELLED"));
      };

      xhr.onload = async () => {
        const current = xhr;
        if (!current) return;
        if (current.status === 401 && allowRefreshRetry) {
          const fresh = await refreshMobileSessionSingleFlight().catch(() => null);
          if (fresh) {
            executeAttempt(false).then(resolve, reject);
            return;
          }
        }
        const parsed = (() => {
          try {
            return JSON.parse(current.responseText) as {
              data?: {
                fileAssetId: string;
                originalName: string;
                mimeType: string;
                sizeBytes: number;
              } | null;
              error?: { code?: string; message?: string } | null;
            };
          } catch {
            return null;
          }
        })();

        if (current.status < 200 || current.status >= 300 || !parsed?.data) {
          reject(
            new MobileApiError(
              parsed?.error?.message ?? `Upload failed (${current.status}).`,
              current.status,
              parsed?.error?.code ?? "UPLOAD_FAILED",
            ),
          );
          return;
        }
        resolve(parsed.data);
      };

      xhr.send(formData);
    });

  return {
    cancel: () => {
      cancelled = true;
      xhr?.abort();
    },
    promise: executeAttempt(true),
  };
}
