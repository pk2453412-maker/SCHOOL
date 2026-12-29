import "server-only";
import { unlink } from "node:fs/promises";
import type { Prisma, PrismaClient } from "../../generated/client/client";

type Transaction = Prisma.TransactionClient;
type FileChanges = { created: string[]; retired: string[] };
const changes = new WeakMap<Transaction, FileChanges>();

export function transactionFiles(tx: Transaction) {
  const files = changes.get(tx);
  if (!files) throw new Error("School file writes require a managed transaction.");
  return files;
}

async function discard(paths: string[]) {
  for (const path of paths) {
    try {
      await unlink(path);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") console.error("School file cleanup failed", code);
    }
  }
}

// A bulk operation can roll back one student's savepoint and commit the rest.
export function fileCheckpoint(tx: Transaction) {
  const files = transactionFiles(tx);
  const created = files.created.length;
  const retired = files.retired.length;
  return async () => {
    files.retired.length = retired;
    await discard(files.created.splice(created));
  };
}

export async function withFileTransaction<T>(
  prisma: PrismaClient,
  operation: (tx: Transaction) => Promise<T>,
  options?: { maxWait?: number; timeout?: number },
): Promise<T> {
  const files: FileChanges = { created: [], retired: [] };
  let result: T;
  try {
    result = await prisma.$transaction(async (tx) => {
      changes.set(tx, files);
      try {
        return await operation(tx);
      } finally {
        changes.delete(tx);
      }
    }, options);
  } catch (error) {
    await discard(files.created);
    throw error;
  }
  // Only remove the previous version after the new storage key has committed.
  await discard(files.retired);
  return result;
}
