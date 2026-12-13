import type { PublicFormFieldDefinition } from "../types";
import { assertSafeAdmissionFormFields } from "../policies";

export interface PublicFormValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  sanitizedValues: Record<string, string | boolean>;
}

const RATE_BUCKETS = new Map<string, { count: number; resetAt: number }>();

export function checkPublicSubmissionRateLimit(
  bucketKey: string,
  maxRequests = 12,
  windowMs = 60_000,
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = RATE_BUCKETS.get(bucketKey);
  if (!existing || now > existing.resetAt) {
    const next = { count: 1, resetAt: now + windowMs };
    RATE_BUCKETS.set(bucketKey, next);
    return { allowed: true, remaining: maxRequests - 1, resetAt: next.resetAt };
  }
  if (existing.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return { allowed: true, remaining: maxRequests - existing.count, resetAt: existing.resetAt };
}

export function assertHoneypotEmpty(honeypotValue: unknown): boolean {
  if (honeypotValue === undefined || honeypotValue === null) return true;
  return String(honeypotValue).trim().length === 0;
}

export function validateDynamicFormFields(
  fields: readonly PublicFormFieldDefinition[],
  values: Record<string, unknown>,
): PublicFormValidationResult {
  const safety = assertSafeAdmissionFormFields(fields.map((f) => f.key));
  if (!safety.safe) {
    return {
      valid: false,
      errors: {
        _form: `Restricted sensitive field key(s) blocked by privacy policy: ${safety.blockedKeys.join(", ")}`,
      },
      sanitizedValues: {},
    };
  }

  const errors: Record<string, string> = {};
  const sanitizedValues: Record<string, string | boolean> = {};

  for (const field of fields) {
    const raw = values[field.key];
    if (field.type === "checkbox") {
      const checked = Boolean(raw);
      if (field.required && !checked) {
        errors[field.key] = `${field.label} is required`;
      } else {
        sanitizedValues[field.key] = checked;
      }
      continue;
    }

    const str = typeof raw === "string" ? raw.trim() : typeof raw === "number" ? String(raw) : "";
    if (!str) {
      if (field.required) {
        errors[field.key] = `${field.label} is required`;
      }
      continue;
    }

    if (/<script|javascript\s*:/i.test(str)) {
      errors[field.key] = `${field.label} contains disallowed markup`;
      continue;
    }

    const maxLen = field.maxLength ?? (field.type === "textarea" ? 2000 : 250);
    if (str.length > maxLen) {
      errors[field.key] = `${field.label} exceeds ${maxLen} characters`;
      continue;
    }

    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
      errors[field.key] = `Enter a valid email for ${field.label}`;
      continue;
    }

    if (field.type === "phone" && !/^[+0-9()\s-]{6,25}$/.test(str)) {
      errors[field.key] = `Enter a valid phone number for ${field.label}`;
      continue;
    }

    if ((field.type === "select" || field.type === "radio") && field.options && field.options.length > 0) {
      if (!field.options.includes(str)) {
        errors[field.key] = `Select a valid option for ${field.label}`;
        continue;
      }
    }

    sanitizedValues[field.key] = str;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitizedValues,
  };
}
