import { NextRequest } from "next/server";
import { verifyReceiptQrSignature } from "@arclivo/finance";
import { getPrismaClient } from "@arclivo/database/client";
import { errorResponse, successResponse } from "@/server/api-response";

/**
 * Minimal QR receipt verification endpoint.
 * Intentionally returns ONLY minimum verification metadata and NEVER exposes student ledgers or contacts.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const schoolId = sp.get("schoolId") ?? "";
  const receiptNumber = sp.get("receiptNumber") ?? "";
  const issuedDate = sp.get("issuedDate") ?? "";
  const sig = sp.get("sig") ?? "";

  if (!schoolId || !receiptNumber || !sig) {
    return errorResponse("INVALID_PARAMS", "Missing required receipt verification parameters.", 400);
  }

  const validSig = verifyReceiptQrSignature({
    schoolId,
    receiptNumber,
    issuedDate,
    cancelled: false,
    signature: sig,
    secret: process.env.AUTH_SECRET ?? "dev-receipt-verify-secret",
  });

  if (!validSig) {
    return errorResponse("INVALID_QR_SIGNATURE", "Invalid or tampered receipt verification signature.", 401);
  }

  const prisma = getPrismaClient();
  const receipt = await prisma.feeReceipt.findFirst({
    where: { schoolId, receiptNumber },
    select: {
      receiptNumber: true,
      issuedAt: true,
      cancelledAt: true,
      school: { select: { name: true } },
    },
  });
  if (!receipt) {
    return errorResponse("NOT_FOUND", "Receipt record not found.", 404);
  }

  return successResponse({
    verified: true,
    receiptNumber: receipt.receiptNumber,
    schoolName: receipt.school.name,
    issuedDate: receipt.issuedAt.toISOString().slice(0, 10),
    status: receipt.cancelledAt ? "CANCELLED" : "VALID",
  });
}
