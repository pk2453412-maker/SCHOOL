import { NextResponse } from "next/server";

function toJsonSafeValue<T>(value: T): T {
  const serialized = JSON.stringify(value, (_key, currentValue: unknown) =>
    typeof currentValue === "bigint" ? currentValue.toString() : currentValue,
  );
  return (serialized === undefined ? value : JSON.parse(serialized)) as T;
}

export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json({ data: toJsonSafeValue(data), error: null }, { status });
}

export function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ data: null, error: { code, message } }, { status });
}
