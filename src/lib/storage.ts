import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { del, get, head, put } from "@vercel/blob";

const DEFAULT_STORAGE_DIR = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  "storage"
);

export function storageDir(): string {
  return process.env.STORAGE_DIR ?? DEFAULT_STORAGE_DIR;
}

/**
 * When `BLOB_READ_WRITE_TOKEN` is present (Vercel Blob store attached), files
 * are stored in Vercel Blob and `storedName` holds the blob URL. Otherwise we
 * use the local filesystem and `storedName` is a generated file name.
 */
export function isBlobBackend(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export async function ensureStorageDir(): Promise<void> {
  await mkdir(storageDir(), { recursive: true });
}

export function getFilePath(storedName: string): string {
  return path.join(storageDir(), storedName);
}

/** Save a web File and return the reference stored in the database. */
export async function saveFileStream(file: File): Promise<string> {
  if (isBlobBackend()) {
    const { url } = await put(
      `transfers/${randomUUID()}`,
      Readable.fromWeb(file.stream() as unknown as import("node:stream/web").ReadableStream),
      {
        access: "private",
        contentType: file.type || "application/octet-stream",
        addRandomSuffix: false,
      }
    );
    return url;
  }

  await ensureStorageDir();
  const storedName = randomUUID();
  const nodeStream = Readable.fromWeb(
    file.stream() as unknown as import("node:stream/web").ReadableStream
  );
  await new Promise<void>((resolve, reject) => {
    const write = createWriteStream(getFilePath(storedName));
    nodeStream.pipe(write);
    write.on("error", reject);
    write.on("finish", resolve);
    nodeStream.on("error", (err) => {
      write.destroy();
      reject(err);
    });
  });
  return storedName;
}

/** Open a stored file for reading. */
export async function openFileStream(storedName: string): Promise<Readable> {
  if (isBlobBackend()) {
    const result = await get(storedName, { access: "private" });
    if (!result || !result.stream) {
      throw new Error("Blob not found");
    }
    return Readable.fromWeb(
      result.stream as unknown as import("node:stream/web").ReadableStream
    );
  }
  return createReadStream(getFilePath(storedName));
}

/** Verify a stored reference exists and matches the expected size. */
export async function verifyStoredFile(
  storedName: string,
  expectedSize: number
): Promise<boolean> {
  try {
    if (isBlobBackend()) {
      const meta = await head(storedName);
      return meta.size === expectedSize;
    }
    const s = await stat(getFilePath(storedName));
    return s.size === expectedSize;
  } catch {
    return false;
  }
}

export async function deleteStoredFile(storedName: string): Promise<void> {
  try {
    if (isBlobBackend()) {
      await del(storedName);
      return;
    }
    await rm(getFilePath(storedName), { force: true });
  } catch {
    // Ignore missing files
  }
}
