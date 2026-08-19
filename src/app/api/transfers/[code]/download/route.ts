import { NextResponse } from "next/server";
import { PassThrough } from "node:stream";
import { Readable } from "node:stream";
import { ZipArchive } from "archiver";
import { db } from "@/db";
import { transferFiles, transfers } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  contentDisposition,
  deleteTransfer,
  incrementDownloadCount,
  uniqueZipNames,
} from "@/lib/transfer";
import { openFileStream } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const normalized = code.trim().toUpperCase();

  if (!/^\d{6}$/.test(normalized)) {
    return NextResponse.json({ error: "Invalid transfer key." }, { status: 400 });
  }

  const [transfer] = await db
    .select()
    .from(transfers)
    .where(eq(transfers.code, normalized))
    .limit(1);

  if (!transfer) {
    return NextResponse.json({ error: "This key does not exist." }, { status: 404 });
  }

  if (transfer.expiresAt.getTime() < Date.now()) {
    await deleteTransfer(transfer.id).catch(() => undefined);
    return NextResponse.json({ error: "This transfer has expired." }, { status: 410 });
  }

  const files = await db
    .select()
    .from(transferFiles)
    .where(eq(transferFiles.transferId, transfer.id))
    .orderBy(transferFiles.createdAt);

  if (files.length === 0) {
    await deleteTransfer(transfer.id).catch(() => undefined);
    return NextResponse.json({ error: "No files found for this transfer." }, { status: 404 });
  }

  void incrementDownloadCount(transfer.id);

  try {
    if (files.length === 1) {
      const file = files[0];
      const stream = await openFileStream(file.storedName);
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        headers: {
          "Content-Type": file.mimeType || "application/octet-stream",
          "Content-Length": String(file.size),
          "Content-Disposition": contentDisposition(file.name),
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // Multiple files -> stream a zip archive.
    const zipNames = uniqueZipNames(files.map((f) => f.name));
    const archive = new ZipArchive({ zlib: { level: 1 } });
    const pass = new PassThrough();
    archive.pipe(pass);

    for (let i = 0; i < files.length; i++) {
      archive.append(await openFileStream(files[i].storedName), {
        name: zipNames[i],
      });
    }

    archive.on("error", (err: Error) => {
      console.error("archiver error", err);
      if (!pass.destroyed) pass.destroy(err);
    });
    void archive.finalize().catch((err: Error) => {
      if (!pass.destroyed) pass.destroy(err);
    });

    const zipName = `SendAnywhere-${transfer.code}.zip`;
    return new Response(Readable.toWeb(pass) as ReadableStream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": contentDisposition(zipName),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("Failed to open stored files", err);
    return NextResponse.json(
      { error: "The stored files could not be read. Please ask the sender to resend." },
      { status: 404 }
    );
  }
}
