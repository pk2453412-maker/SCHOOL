import { z } from "zod";
import type { MobileApiClient } from "../../api/client";

const publicSchoolSchema = z.object({
  name: z.string(),
  schoolCode: z.string(),
  logoUrl: z.string().url().nullable(),
  supportedLoginMethods: z.array(z.enum(["school-code", "school-domain", "email"])),
});

const discoveryResponseSchema = z.object({
  school: publicSchoolSchema.nullable(),
});

const discoveryInputSchema = z.object({
  schoolCode: z.string().trim().min(1).max(32),
});

export type PublicSchool = z.infer<typeof publicSchoolSchema>;

export async function discoverSchool(
  api: MobileApiClient,
  input: unknown,
  options?: { signal?: AbortSignal },
): Promise<PublicSchool | null> {
  const parsedInput = discoveryInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new Error("Enter a valid school code.");
  }
  const result = await api.post("/api/auth/discover", parsedInput.data, discoveryResponseSchema, {
    ...options,
    allowNotFound: true,
  });
  return result.school;
}
