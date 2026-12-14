import { type NextRequest } from "next/server";
import type { BrandAssetRole } from "@arclivo/app-generator/assets";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleMobileAppApiError } from "@/server/white-label/mobile-apps-http";
import {
  updateSchoolAppBranding,
  uploadSchoolAppBrandAsset,
} from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

const ALLOWED_ASSET_ROLES = new Set<BrandAssetRole>([
  "logo",
  "android-icon",
  "adaptive-icon",
  "notification-icon",
  "iphone-icon",
  "splash",
  "login-background",
]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const assetRoleRaw = String(formData.get("assetRole") ?? "");
      if (!ALLOWED_ASSET_ROLES.has(assetRoleRaw as BrandAssetRole)) {
        return errorResponse("INVALID_ASSET_ROLE", "Unsupported assetRole parameter.", 400);
      }
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return errorResponse("MISSING_FILE", "Upload file field is required.", 400);
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const uploaded = await uploadSchoolAppBrandAsset(actor, schoolAppId, {
        assetRole: assetRoleRaw as BrandAssetRole,
        bytes,
        mimeType: file.type,
      });
      return successResponse(uploaded, 201);
    }

    const body: unknown = await request.json();
    const result = await updateSchoolAppBranding(actor, schoolAppId, body);
    return successResponse(result);
  } catch (error) {
    return handleMobileAppApiError(error, "BRANDING_UPDATE_FAILED", "Failed to update application branding.");
  }
}

export const PATCH = POST;
