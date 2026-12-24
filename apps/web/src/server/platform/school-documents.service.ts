import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { ensureStorageDirectory, getStorageRoot, resolveSafeStoragePath, sanitizeFilename } from "@arclivo/storage";
import { hasValidSupportAttachmentSignature } from "@arclivo/support";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { lockSchool, schoolControl } from "./school-control.service";
import { PlatformReportingError } from "./platform-reporting.service";

const MIME = ["application/pdf", "image/png", "image/jpeg"] as const;
export const schoolDocumentCategories = ["REGISTRATION", "AFFILIATION", "AGREEMENT", "CONTACT", "SETUP", "BRANDING", "FINANCE", "OTHER"] as const;
const metadata = z.object({
  category: z.enum(schoolDocumentCategories), reference: z.string().trim().max(120),
  issued: z.iso.date().or(z.literal("")), expires: z.iso.date().or(z.literal("")),
  replace: z.uuid().or(z.literal("")),
}).strict().refine(({ issued, expires }) => !issued || !expires || expires >= issued);

type DocumentRow = { id: string; category: string; reference: string; issued: Date | null; expires: Date | null;
  version: number; filename: string; verified_at: Date | null; superseded_at: Date | null; created_at: Date };

export function getSchoolControlDocuments(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.documents.manage", (tx, id) =>
    tx.$queryRaw<DocumentRow[]>`
      SELECT d.id, d.category, d.reference, d.issued, d.expires, d.version, a.original_filename AS filename,
        d.verified_at, d.superseded_at, d.created_at
      FROM company_school_documents d JOIN file_assets a ON a.id = d.asset_id AND a.school_id = d.school_id
      WHERE d.school_id = ${id}::uuid AND a.lifecycle_status = 'ACTIVE' ORDER BY d.created_at DESC, d.id DESC LIMIT 100
    `);
}

export async function uploadSchoolControlDocument(actor: VerifiedPlatformActor, schoolId: string, form: FormData) {
  const parsed = metadata.safeParse(Object.fromEntries(["category","reference","issued","expires","replace"].map((key) => [key, form.get(key) ?? ""])));
  const file = form.get("file");
  if (!parsed.success || !(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024 ||
      !MIME.some((mime) => mime === file.type)) {
    throw new PlatformReportingError("Choose a PDF, PNG or JPEG of up to 10 MB and enter valid document dates.", "INVALID_INPUT");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!hasValidSupportAttachmentSignature(file.type, bytes)) throw new PlatformReportingError("The file does not match its stated format.", "INVALID_INPUT");
  const input = parsed.data;
  let written: string | undefined;
  try {
    return await schoolControl(actor, schoolId, "platform.schools.documents.manage", async (tx, id, member) => {
      const school = await lockSchool(tx, id);
      if (school.status === "ARCHIVED") throw new PlatformReportingError("Restore the school before uploading documents.", "INVALID_INPUT");
      const [current] = input.replace ? await tx.$queryRaw<Array<{ family_id: string; version: number; category: string }>>`
        SELECT family_id, version, category FROM company_school_documents
        WHERE id = ${input.replace}::uuid AND school_id = ${id}::uuid AND superseded_at IS NULL
      ` : [undefined];
      if (input.replace && (!current || current.category !== input.category)) {
        throw new PlatformReportingError("Choose a current document in this school and category to replace.", "INVALID_INPUT");
      }
      const assetId = randomUUID();
      const documentId = randomUUID();
      const root = getStorageRoot();
      const storageKey = "private/schools/" + id + "/company-documents/" + assetId;
      const dir = resolveSafeStoragePath(root, "private", "schools", id, "company-documents");
      await ensureStorageDirectory(dir, root);
      const target = resolveSafeStoragePath(root, ...storageKey.split("/"));
      await writeFile(target, bytes, { flag: "wx", mode: 0o600 });
      written = target;
      await tx.fileAsset.create({ data: {
        id: assetId, schoolId: id, storageKey, originalFilename: sanitizeFilename(file.name).slice(0, 255) || "document",
        visibility: "PRIVATE", category: "DOCUMENTS", lifecycleStatus: "ACTIVE", mimeType: file.type, sizeBytes: BigInt(bytes.length),
        checksumSha256: createHash("sha256").update(bytes).digest("hex"),
      } });
      if (current) await tx.$executeRaw`UPDATE company_school_documents SET superseded_at = CURRENT_TIMESTAMP WHERE id = ${input.replace}::uuid AND school_id = ${id}::uuid`;
      await tx.$executeRaw`
        INSERT INTO company_school_documents(id, school_id, asset_id, family_id, version, category, reference, issued, expires)
        VALUES (${documentId}::uuid, ${id}::uuid, ${assetId}::uuid, ${current?.family_id ?? documentId}::uuid, ${(current?.version ?? 0) + 1},
          ${input.category}, ${input.reference}, ${input.issued || null}::date, ${input.expires || null}::date)
      `;
      await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: member }, {
        action: current ? "school.document.replaced" : "school.document.uploaded", entityType: "School", entityId: id,
        metadata: { documentId, category: input.category, version: (current?.version ?? 0) + 1 },
      });
      return { id: documentId };
    });
  } catch (error) {
    if (written) await unlink(written).catch(() => undefined);
    throw error;
  }
}

export function getSchoolDocumentDownload(actor: VerifiedPlatformActor, schoolId: string, documentId: string) {
  if (!z.uuid().safeParse(documentId).success) throw new PlatformReportingError("Invalid document.", "INVALID_INPUT");
  return schoolControl(actor, schoolId, "platform.schools.documents.manage", async (tx, id) => {
    const [asset] = await tx.$queryRaw<Array<{ id: string; filename: string; mime: string }>>`
      SELECT a.id, a.original_filename AS filename, a.mime_type AS mime FROM company_school_documents d
      JOIN file_assets a ON a.id = d.asset_id AND a.school_id = d.school_id
      WHERE d.id = ${documentId}::uuid AND d.school_id = ${id}::uuid AND a.visibility = 'PRIVATE' AND a.lifecycle_status = 'ACTIVE'
    `;
    if (!asset || !MIME.some((mime) => mime === asset.mime)) return null;
    const bytes = await readFile(resolveSafeStoragePath(getStorageRoot(), "private", "schools", id, "company-documents", asset.id)).catch(() => null);
    return bytes ? { ...asset, bytes } : null;
  });
}

export async function verifySchoolDocument(actor: VerifiedPlatformActor, schoolId: string, documentId: string) {
  if (!z.uuid().safeParse(documentId).success) throw new PlatformReportingError("Invalid document.", "INVALID_INPUT");
  return schoolControl(actor, schoolId, "platform.schools.documents.manage", async (tx, id, member) => {
    const count = await tx.$executeRaw`
      UPDATE company_school_documents SET verified_at = CURRENT_TIMESTAMP
      WHERE id = ${documentId}::uuid AND school_id = ${id}::uuid AND superseded_at IS NULL AND verified_at IS NULL
    `;
    if (count) await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: member }, {
      action: "school.document.verified", entityType: "School", entityId: id, metadata: { documentId },
    });
    return { verified: !!count };
  });
}
