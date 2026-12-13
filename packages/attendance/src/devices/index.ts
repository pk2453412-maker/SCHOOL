import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type {
  AttendanceDeviceAdapter,
  DeviceHealthStatus,
  EmployeePunchEventType,
  NormalizedAttendanceEvent,
  VerifiedDeviceEvent,
} from "../types/index";

export function hashDeviceApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

export function verifyDeviceApiKey(rawKey: string, storedHash: string): boolean {
  const computed = Buffer.from(hashDeviceApiKey(rawKey), "utf8");
  const target = Buffer.from(storedHash, "utf8");
  if (computed.length !== target.length) return false;
  return timingSafeEqual(computed, target);
}

const simulatedRawEventSchema = z.object({
  deviceCode: z.string().trim().min(2).max(48),
  sourceEventId: z.string().trim().min(4).max(120),
  employeeCode: z.string().trim().min(2).max(48),
  eventType: z.enum(["CHECK_IN", "CHECK_OUT", "BREAK_START", "BREAK_END"]),
  deviceRecordedAt: z.string().datetime(),
}).strict();

/**
 * Development-only simulated attendance terminal adapter.
 * Blocked strictly when NODE_ENV === "production".
 */
export class SimulatedDevAttendanceDeviceAdapter implements AttendanceDeviceAdapter {
  constructor(private readonly deviceCode: string) {}

  async verifyEvent(input: unknown): Promise<VerifiedDeviceEvent> {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Simulated attendance device adapters are disabled in production.");
    }
    const parsed = simulatedRawEventSchema.parse(input);
    if (parsed.deviceCode !== this.deviceCode) {
      throw new Error("Device code mismatch on incoming hardware payload.");
    }
    return {
      verified: true,
      deviceCode: parsed.deviceCode,
      sourceEventId: parsed.sourceEventId,
      employeeCode: parsed.employeeCode,
      eventType: parsed.eventType as EmployeePunchEventType,
      deviceRecordedAt: parsed.deviceRecordedAt,
      isSimulated: true,
    };
  }

  normalizeEvent(input: unknown): NormalizedAttendanceEvent {
    const parsed = simulatedRawEventSchema.parse(input);
    return {
      employeeCode: parsed.employeeCode,
      eventType: parsed.eventType as EmployeePunchEventType,
      occurredAt: parsed.deviceRecordedAt,
      source: "SIMULATED_DEVICE",
      sourceEventId: parsed.sourceEventId,
    };
  }

  async getHealthStatus(): Promise<DeviceHealthStatus> {
    return {
      deviceCode: this.deviceCode,
      healthy: process.env.NODE_ENV !== "production",
      isSimulated: true,
      message: "Development simulator only; physical hardware gateway not attached.",
      checkedAt: new Date().toISOString(),
    };
  }
}
