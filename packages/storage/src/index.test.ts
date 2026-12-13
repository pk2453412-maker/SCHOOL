import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  assertUploadSize,
  createExaminationsPrivateStorageKey,
  createFinancePrivateStorageKey,
  createPayrollPrivateStorageKey,
  createSchoolStorageKey,
  createWebsiteCmsPrivateStorageKey,
  ensureSchoolStorageDirectories,
  getSchoolStorageDirectory,
  inspectUploadedFileSignature,
  resolveExaminationsPrivateStoragePath,
  resolveFinancePrivateStoragePath,
  resolvePayrollPrivateStoragePath,
  resolveSchoolStorageKey,
  resolveSafeStoragePath,
  resolveWebsiteCmsPrivateStoragePath,
  sanitizeFilename,
} from "./index";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

async function createTemporaryRoot() {
  const root = await mkdtemp(join(tmpdir(), "arclivo-storage-"));
  temporaryDirectories.push(root);
  return root;
}

describe("storage path safety", () => {
  it("rejects traversal and absolute path segments", async () => {
    const root = await createTemporaryRoot();
    expect(() => resolveSafeStoragePath(root, "..", "outside.txt")).toThrow(/escapes/);
    expect(() => resolveSafeStoragePath(root, "safe", "..", "..", "outside.txt")).toThrow(/escapes/);
    expect(() => resolveSafeStoragePath(root, "C:\\outside.txt")).toThrow(/relative/);
  });

  it("accepts only scoped school categories", async () => {
    const root = await createTemporaryRoot();
    const schoolId = "62b5f211-2177-4e84-9d99-a138a4d94c82";
    expect(getSchoolStorageDirectory(root, "private", schoolId, "students")).toBe(
      join(root, "private", "schools", schoolId, "students"),
    );
    expect(getSchoolStorageDirectory(root, "private", schoolId, "teachers")).toBe(
      join(root, "private", "schools", schoolId, "teachers"),
    );
    expect(() =>
      getSchoolStorageDirectory(root, "private", "..\\outside", "documents"),
    ).toThrow(/UUID/);
  });

  it("creates opaque tenant storage keys and resolves them only within the configured root", async () => {
    const root = await createTemporaryRoot();
    const schoolId = "62b5f211-2177-4e84-9d99-a138a4d94c82";
    const key = createSchoolStorageKey("private", schoolId, "documents");
    const fileId = key.split("/").pop() ?? "";

    expect(key).toMatch(/^private\/schools\/[0-9a-f-]+\/documents\/[0-9a-f-]+$/i);
    expect(fileId).toBeTruthy();
    expect(
      resolveSchoolStorageKey(root, "private", schoolId, "documents", fileId),
    ).toContain(join("private", "schools", schoolId, "documents"));
    expect(() =>
      resolveSchoolStorageKey(root, "private", schoolId, "documents", ".."),
    ).toThrow(/randomized file UUID/);
  });

  it("initializes school directories idempotently and validates the school identifier", async () => {
    const root = await createTemporaryRoot();
    const schoolId = "62b5f211-2177-4e84-9d99-a138a4d94c82";

    await ensureSchoolStorageDirectories(root, schoolId);
    await ensureSchoolStorageDirectories(root, schoolId);

    if (process.platform !== "win32") {
      expect((await stat(join(root, "private"))).mode & 0o077).toBe(0);
    }
    await expect(ensureSchoolStorageDirectories(root, "..")).rejects.toThrow(/UUID/);
  });
});

describe("storage input safety", () => {
  it("sanitizes filenames and checks configured upload limits", () => {
    expect(sanitizeFilename("../../private\\report?.pdf")).toBe("report_.pdf");
    expect(sanitizeFilename("...")).toBe("file");
    expect(() => assertUploadSize(21 * 1024 * 1024, 20)).toThrow(/size limit/);
    expect(() => assertUploadSize(-1, 20)).toThrow(/non-negative/);
    expect(() => assertUploadSize(1024, 20)).not.toThrow();
  });

  it("enforces website-cms private bucket scoping and rejects disguised executables", async () => {
    const root = await createTemporaryRoot();
    const schoolId = "62b5f211-2177-4e84-9d99-a138a4d94c82";
    const { storageKey, fileId } = createWebsiteCmsPrivateStorageKey(schoolId, "admission-applications");

    expect(storageKey).toBe(`private/schools/${schoolId}/website-cms/admission-applications/${fileId}`);
    expect(resolveWebsiteCmsPrivateStoragePath(root, schoolId, "admission-applications", fileId)).toContain(
      join("private", "schools", schoolId, "website-cms", "admission-applications", fileId),
    );
    expect(inspectUploadedFileSignature("application/pdf", new Uint8Array([0x4d, 0x5a, 0x90, 0x00])).valid).toBe(false);
    expect(inspectUploadedFileSignature("application/pdf", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])).valid).toBe(true);
    expect(inspectUploadedFileSignature("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).valid).toBe(true);
    expect(inspectUploadedFileSignature("text/csv", new Uint8Array([0x64, 0x61, 0x74, 0x65])).valid).toBe(true);
    expect(inspectUploadedFileSignature("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", new Uint8Array([0x50, 0x4b, 0x03, 0x04])).valid).toBe(true);

    const finKey = createFinancePrivateStorageKey(schoolId, "receipts");
    expect(finKey.storageKey).toBe(`private/schools/${schoolId}/finance/receipts/${finKey.fileId}`);
    expect(resolveFinancePrivateStoragePath(root, schoolId, "receipts", finKey.fileId)).toContain(
      join("private", "schools", schoolId, "finance", "receipts", finKey.fileId),
    );

    const exmKey = createExaminationsPrivateStorageKey(schoolId, "report-cards");
    expect(exmKey.storageKey).toBe(`private/schools/${schoolId}/examinations/report-cards/${exmKey.fileId}`);
    expect(resolveExaminationsPrivateStoragePath(root, schoolId, "report-cards", exmKey.fileId)).toContain(
      join("private", "schools", schoolId, "examinations", "report-cards", exmKey.fileId),
    );

    const payKey = createPayrollPrivateStorageKey(schoolId, "payslips");
    expect(payKey.storageKey).toBe(`private/schools/${schoolId}/payroll/payslips/${payKey.fileId}`);
    expect(resolvePayrollPrivateStoragePath(root, schoolId, "payslips", payKey.fileId)).toContain(
      join("private", "schools", schoolId, "payroll", "payslips", payKey.fileId),
    );

    const { createLmsPrivateStorageKey, resolveLmsPrivateStoragePath, createCommunicationPrivateStorageKey, resolveCommunicationPrivateStoragePath } = await import("./index");
    const lmsKey = createLmsPrivateStorageKey(schoolId, "videos");
    expect(lmsKey.storageKey).toBe(`private/schools/${schoolId}/lms/videos/${lmsKey.fileId}`);
    expect(resolveLmsPrivateStoragePath(root, schoolId, "videos", lmsKey.fileId)).toContain(
      join("private", "schools", schoolId, "lms", "videos", lmsKey.fileId),
    );
    const commKey = createCommunicationPrivateStorageKey(schoolId, "attachments");
    expect(commKey.storageKey).toBe(`private/schools/${schoolId}/communication/attachments/${commKey.fileId}`);
    expect(resolveCommunicationPrivateStoragePath(root, schoolId, "attachments", commKey.fileId)).toContain(
      join("private", "schools", schoolId, "communication", "attachments", commKey.fileId),
    );
    expect(inspectUploadedFileSignature("audio/mpeg", new Uint8Array([0x49, 0x44, 0x33, 0x03])).valid).toBe(true);
    expect(inspectUploadedFileSignature("video/webm", new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])).valid).toBe(true);
  });
});
