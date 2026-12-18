import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { QaControlCenterError } from "./qa-access";

export async function withQaApi(
  handler: (actor: NonNullable<Awaited<ReturnType<typeof getVerifiedPlatformActor>>>, request: Request) => Promise<unknown>,
  request: Request,
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const data = await handler(actor, request);
    if (data instanceof Response) return data;
    return NextResponse.json({ data, error: null }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof QaControlCenterError)
      return NextResponse.json({ data: null, error: { code: error.code, message: error.message } }, { status: error.status });
    if (error instanceof ZodError)
      return NextResponse.json({ data: null, error: { code: "INVALID_REQUEST", message: "The request did not match the expected shape." } }, { status: 400 });
    if (error instanceof SyntaxError)
      return NextResponse.json({ data: null, error: { code: "INVALID_JSON", message: "The request body is not valid JSON." } }, { status: 400 });
    return NextResponse.json({ data: null, error: { code: "QA_REQUEST_FAILED", message: "The QA request could not be completed." } }, { status: 500 });
  }
}

export function parseJsonRequest<T>(request: Request, schema: { parse: (value: unknown) => T }): Promise<T> {
  return request.json().then((value) => schema.parse(value));
}
