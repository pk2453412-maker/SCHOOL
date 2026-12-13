import { NextResponse, type NextRequest } from "next/server";
import { requestPasswordRecovery } from "@arclivo/auth";
import { z } from "zod";

const recoverySchema = z.object({ email: z.email().max(254) }).strict();

export async function POST(request: NextRequest) {
  const parsed = recoverySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ accepted: true });
  }
  try {
    await requestPasswordRecovery(parsed.data);
  } catch {
    // Keep recovery responses indistinguishable from an account lookup miss.
  }
  return NextResponse.json({ accepted: true });
}
