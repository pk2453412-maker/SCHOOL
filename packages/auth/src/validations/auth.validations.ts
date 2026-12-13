import { z } from "zod";

export const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .max(254);

export const normalizedIdentifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(254);

export const loginInputSchema = z
  .object({
    context: z.enum(["platform", "school"]),
    schoolCode: z.string().trim().max(32).optional(),
    identifier: normalizedIdentifierSchema,
    password: z.string().min(8).max(1024),
    schoolSlug: z.string().trim().max(80).optional(),
    hostname: z.string().trim().max(253).optional(),
    deviceType: z.enum(["WEB", "ANDROID", "IOS"]).default("WEB"),
    deviceName: z.string().trim().max(100).optional(),
    deviceKeyId: z.string().trim().min(16).max(128).optional(),
  })
  .strict();

export const discoveryInputSchema = z
  .object({
    schoolCode: z.string().trim().max(32).optional(),
    hostname: z.string().trim().max(253).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.schoolCode || value.hostname));

export const challengeVerificationSchema = z
  .object({
    challengeToken: z.string().trim().min(32).max(256),
    code: z.string().trim().regex(/^[0-9]{6}$|^[A-Za-z0-9]{8,10}$/),
  })
  .strict();

export const passwordPolicySchema = z
  .string()
  .min(12)
  .max(1024)
  .refine((value) => value.trim().length >= 12, "Use at least 12 characters")
  .refine((value) => !/\s{3,}/.test(value), "Avoid excessive whitespace");

export const mobileRefreshSchema = z
  .object({
    refreshToken: z.string().trim().min(32).max(512),
    deviceKeyId: z.string().trim().min(16).max(128).optional(),
  })
  .strict();

export const mobileLogoutSchema = z
  .object({
    allDevices: z.boolean().default(false),
    deviceKeyId: z.string().trim().min(16).max(128).optional(),
  })
  .strict();

export const mobileInvitationAcceptSchema = z
  .object({
    token: z.string().trim().min(32).max(256),
    password: passwordPolicySchema,
    displayName: z.string().trim().min(2).max(200).optional(),
  })
  .strict();
