import type { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse, errorResponse } from "@/server/api-response";
import { checkPublicRateLimit } from "@/server/marketing/rate-limiter";
import {
  getVisitorReceipt,
  answerVisitorTicket,
  followupInput,
  submitVisitorTicket,
  visitorInput,
} from "@/server/marketing/visitor-support.service";

import { visitorClient, visitorControls } from "@/server/marketing/visitor-controls";
import { reserveClient, VisitorLimit } from "@/server/marketing/visitor-usage.service";
function limited(error: VisitorLimit) {
  const response = errorResponse(
    error.bucket === "tickets" ? "DAILY_LIMIT" : "RATE_LIMITED",
    "Please try again later.",
    429,
  );
  response.headers.set("Retry-After", String(error.retry));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

const cookie = "arclivo_visitor_receipt";
const maxBytes = 12_000;

function guard(request: NextRequest) {
  const channel = request.headers.get("x-arclivo-host-category");
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const local = process.env.NODE_ENV === "development" && channel === "API";
  if (
    (channel !== "PLATFORM_MARKETING" && !local) ||
    !host ||
    (request.method !== "GET" &&
      origin !== "https://" + host &&
      !(process.env.NODE_ENV === "development" && origin === "http://" + host))
  ) {
    return errorResponse("FORBIDDEN", "Open the public website to submit a request.", 403);
  }
  const mode = visitorControls().mode;
  if (mode === "faq" || (request.method === "POST" && mode === "paused")) {
    return errorResponse("PAUSED", "Ticket service is paused. The FAQ remains available.", 503);
  }
  const address = visitorClient(request.headers);
  if (!address) return errorResponse("UNAVAILABLE", "Could not verify the request origin.", 503);
  const limit = checkPublicRateLimit(
    "visitor-ticket:" + request.method + ":" + address,
    request.method !== "GET" ? 6 : 20,
  );
  if (!limit.allowed) {
    const response = errorResponse("RATE_LIMITED", "Please retry shortly.", 429);
    response.headers.set("Retry-After", String(limit.retryAfterSeconds));
    return response;
  }
}

async function readInput(request: NextRequest) {
  if (Number(request.headers.get("content-length")) > maxBytes || !request.body) return;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return;
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode()) as unknown;
}

export async function POST(request: NextRequest) {
  const denied = guard(request);
  if (denied) return denied;
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json")
    return errorResponse("INVALID_FORMAT", "Expected JSON.", 415);
  const key = z.uuidv4().safeParse(request.headers.get("idempotency-key"));
  const input = visitorInput.safeParse(await readInput(request).catch(() => undefined));
  if (!key.success || !input?.success)
    return errorResponse("INVALID_INPUT", "Check your email, message and consent.", 400);
  try {
    await reserveClient("POST", visitorClient(request.headers)!);
    const result = await submitVisitorTicket(input.data, key.data);
    const response = successResponse(result.receipt, result.created ? 201 : 200);
    response.headers.set("Cache-Control", "private, no-store");
    response.cookies.set(cookie, result.requestHash, {
      path: "/api/v1/public/visitor-tickets",
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 86400,
    });
    return response;
  } catch (error) {
    if (error instanceof VisitorLimit) return limited(error);
    return errorResponse("UNAVAILABLE", "Could not confirm the ticket. Please retry.", 503);
  }
}

// Only the latest receipt in this browser is visible. A ticket number is not a credential.
export async function GET(request: NextRequest) {
  const denied = guard(request);
  if (denied) return denied;
  const proof = request.cookies.get(cookie)?.value;
  const missing = () => errorResponse("NOT_FOUND", "No recent ticket in this browser.", 404);
  if (!proof || !/^[a-f0-9]{64}$/.test(proof)) return missing();
  try {
    await reserveClient("GET", visitorClient(request.headers)!);
    const receipt = await getVisitorReceipt(proof);
    if (!receipt) return missing();
    const response = successResponse(receipt);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof VisitorLimit) return limited(error);
    return errorResponse("UNAVAILABLE", "Could not check the ticket.", 503);
  }
}

export async function PATCH(request: NextRequest) {
  const denied = guard(request);
  if (denied) return denied;
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json")
    return errorResponse("INVALID_FORMAT", "Expected JSON.", 415);
  const proof = request.cookies.get(cookie)?.value;
  if (!proof || !/^[a-f0-9]{64}$/.test(proof))
    return errorResponse("NOT_FOUND", "No recent ticket in this browser.", 404);
  const input = followupInput.safeParse(await readInput(request).catch(() => undefined));
  if (!input.success) return errorResponse("INVALID_INPUT", "Check your reply.", 400);
  try {
    await reserveClient("PATCH", visitorClient(request.headers)!);
    const result = await answerVisitorTicket(proof, input.data);
    if (!result) return errorResponse("CONFLICT", "Refresh the conversation before replying.", 409);
    const response = successResponse(result);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof VisitorLimit) return limited(error);
    return errorResponse("UNAVAILABLE", "Could not confirm the reply.", 503);
  }
}
