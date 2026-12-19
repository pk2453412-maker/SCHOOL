export type MarksValidationResult =
  | { valid: true; value: number }
  | { valid: false; message: string };

export function validateMarkInput(raw: string, maxMarks: number, label = "Marks"): MarksValidationResult {
  const text = raw.trim();
  if (!text) {
    return { valid: false, message: `Enter ${label.toLowerCase()}.` };
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    return { valid: false, message: `${label} must be a non-negative number with at most two decimal places.` };
  }

  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) {
    return { valid: false, message: `Enter valid ${label.toLowerCase()}.` };
  }
  if (value > maxMarks) {
    return { valid: false, message: `${label} cannot exceed ${maxMarks}.` };
  }
  return { valid: true, value };
}
