import { db } from "@/db";
import { transferFiles, transfers } from "@/db/schema";
import { eq, inArray, lt, sql } from "drizzle-orm";
import { deleteStoredFile } from "@/lib/storage";
import { TRANSFER_TTL_MINUTES } from "@/lib/types";

/** Generate a random 6-digit code that does not collide with an existing one. */
export async function generateUniqueCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const existing = await db
      .select({ id: transfers.id })
      .from(transfers)
      .where(eq(transfers.code, code))
      .limit(1);
    if (existing.length === 0) return code;
  }
  throw new Error("Could not generate a unique transfer code");
}

export function expiresAtFromNow(): Date {
  return new Date(Date.now() + TRANSFER_TTL_MINUTES * 60 * 1000);
}

/** Permanently remove a transfer (and its files) from the database and disk. */
export async function deleteTransfer(transferId: string): Promise<void> {
  const files = await db
    .select({ storedName: transferFiles.storedName })
    .from(transferFiles)
    .where(eq(transferFiles.transferId, transferId));
  await db.delete(transfers).where(eq(transfers.id, transferId));
  await Promise.all(files.map((f) => deleteStoredFile(f.storedName)));
}

/**
 * Purge transfers that expired more than `olderThanHours` ago (plus any
 * files still sitting on disk or in Blob storage). Called opportunistically
 * after uploads.
 */
export async function purgeExpired(olderThanHours = 1): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
    const stale = await db
      .select({
        id: transfers.id,
        code: transfers.code,
        files: transferFiles.storedName,
      })
      .from(transfers)
      .leftJoin(transferFiles, eq(transferFiles.transferId, transfers.id))
      .where(lt(transfers.expiresAt, cutoff));

    const ids = Array.from(new Set(stale.map((s) => s.id).filter(Boolean)));
    const storedNames = stale.map((s) => s.files).filter((f): f is string => Boolean(f));

    if (ids.length > 0) {
      await db.delete(transfers).where(inArray(transfers.id, ids));
    }
    await Promise.all(storedNames.map((name) => deleteStoredFile(name)));
  } catch (err) {
    console.error("purgeExpired failed", err);
  }
}

/** Make sure every entry inside a zip archive has a unique name. */
export function uniqueZipNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const key = name.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count === 0) return name;
    const dot = name.lastIndexOf(".");
    if (dot > 0) {
      return `${name.slice(0, dot)} (${count + 1})${name.slice(dot)}`;
    }
    return `${name} (${count + 1})`;
  });
}

export function contentDisposition(filename: string): string {
  const fallback = filename.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(filename);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export async function incrementDownloadCount(transferId: string): Promise<void> {
  try {
    await db
      .update(transfers)
      .set({ downloadCount: sql`${transfers.downloadCount} + 1` })
      .where(eq(transfers.id, transferId));
  } catch (err) {
    console.error("incrementDownloadCount failed", err);
  }
}
