import "server-only";
import { z } from "zod";

// Gate only new sales. Existing grants, invoices and reductions remain valid.
export function storageSalesEnabled(schoolId: string, setting = process.env.SCHOOL_STORAGE_SALES) {
  if (setting === "all") return true;
  if (setting === undefined || setting === "off" || !setting.trim()) return false;
  const ids = setting.split(",").map((value) => value.trim().toLowerCase());
  return ids.every((id) => z.uuid().safeParse(id).success) && ids.includes(schoolId.toLowerCase());
}
