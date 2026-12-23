import { ZodError } from "zod";
import { errorResponse } from "@/server/api-response";

export function handleMobileAppApiError(error: unknown, fallbackCode: string, fallbackMessage: string) {
  if (error instanceof ZodError) {
    return errorResponse("VALIDATION_ERROR", error.issues[0]?.message ?? "Invalid request payload.", 400);
  }
  if (error instanceof Error) {
    const status =
      "status" in error && typeof (error as Error & { status?: unknown }).status === "number"
        ? (error as Error & { status: number }).status
        : 500;
    const code =
      "code" in error && typeof (error as Error & { code?: unknown }).code === "string"
        ? (error as Error & { code: string }).code
        : status === 403
          ? "FORBIDDEN"
          : status === 404
            ? "NOT_FOUND"
            : status === 409
              ? "CONFLICT"
              : fallbackCode;
    if (status >= 500 && process.env.NODE_ENV === "development") {
      console.error("White-label mobile API failure", { operation: fallbackCode, code, name: error.name });
    }
    return errorResponse(code, status >= 500 ? fallbackMessage : error.message, status);
  }
  return errorResponse(fallbackCode, fallbackMessage, 500);
}
