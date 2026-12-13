import { NextResponse, type NextRequest } from "next/server";
import { confirmPasswordRecovery } from "@arclivo/auth";
import { z } from "zod";

const confirmationSchema = z.object({
  token: z.string().trim().min(32).max(256),
  newPassword: z.string().min(12).max(1024),
}).strict();

export async function POST(request: NextRequest) {
  const parsed = confirmationSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid recovery details" }, { status: 400 });
  }
  try {
    await confirmPasswordRecovery(parsed.data);
    return NextResponse.json({ updated: true });
  } catch {
    return NextResponse.json({ error: "Invalid or expired recovery link" }, { status: 400 });
  }
}
