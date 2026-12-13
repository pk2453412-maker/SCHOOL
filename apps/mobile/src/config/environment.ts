import { z } from "zod";

const publicEnvironmentSchema = z.object({
  apiBaseUrl: z.string().url(),
  appName: z.string().trim().min(1).default("Arclivo School Cloud"),
  appEnvironment: z.enum(["development", "preview", "production"]).default("development"),
});

export type PublicEnvironment = z.infer<typeof publicEnvironmentSchema>;

export function readPublicEnvironment(
  values: Record<string, string | undefined>,
): PublicEnvironment {
  const parsed = publicEnvironmentSchema.safeParse({
    apiBaseUrl: values.EXPO_PUBLIC_API_BASE_URL,
    appName: values.EXPO_PUBLIC_APP_NAME,
    appEnvironment: values.EXPO_PUBLIC_APP_ENV,
  });
  if (!parsed.success) {
    throw new Error("Mobile API configuration is missing or invalid.");
  }

  const apiUrl = new URL(parsed.data.apiBaseUrl);
  const localDevelopmentHost = ["localhost", "127.0.0.1"].includes(apiUrl.hostname);
  if (
    apiUrl.username ||
    apiUrl.password ||
    apiUrl.search ||
    apiUrl.hash ||
    (parsed.data.appEnvironment === "production" && apiUrl.protocol !== "https:") ||
    (apiUrl.protocol !== "https:" &&
      !(parsed.data.appEnvironment === "development" && localDevelopmentHost))
  ) {
    throw new Error("Mobile API configuration must use a secure HTTPS origin.");
  }

  return parsed.data;
}

export function getPublicEnvironment(): PublicEnvironment {
  return readPublicEnvironment({
    EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
    EXPO_PUBLIC_APP_NAME: process.env.EXPO_PUBLIC_APP_NAME,
    EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  });
}
