import { NextResponse } from "next/server";
import { db } from "@/db";
import { transferFiles, transfers } from "@/db/schema";
import { isBlobBackend, saveFileStream, verifyStoredFile } from "@/lib/storage";
import {
  expiresAtFromNow,
  generateUniqueCode,
  purgeExpired,
} from "@/lib/transfer";
import {
  BLOB_MAX_FILE_SIZE,
  MAX_FILE_SIZE,
  MAX_FILES,
  MAX_TOTAL_SIZE,
  type BlobFinalizeRequest,
  type CreateTransferResponse,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return handleBlobFinalize(request);
  }
  return handleMultipartUpload(request);
}

/**
 * Vercel path: the browser already uploaded the files directly to Blob
 * storage (client tokens from /api/upload). This request only carries the
 * resulting blob URLs and metadata; we validate each blob and record it.
 */
async function handleBlobFinalize(request: Request) {
  if (!isBlobBackend()) {
    return NextResponse.json(
      { error: "Blob storage is not configured for this deployment." },
      { status: 400 }
    );
  }

  let body: BlobFinalizeRequest;
  try {
    body = (await request.json()) as BlobFinalizeRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const files = Array.isArray(body?.files) ? body.files : [];
  const deviceName =
    typeof body?.deviceName === "string" && body.deviceName
      ? body.deviceName.slice(0, 120)
      : "Unknown device";

  if (files.length === 0) {
    return NextResponse.json({ error: "No files were uploaded." }, { status: 400 });
  }
  if (files.length > MAX_FILES) {
    return NextResponse.json(
      { error: `You can send up to ${MAX_FILES} files at once.` },
      { status: 400 }
    );
  }
  for (const file of files) {
    if (
      typeof file.url !== "string" ||
      !/^https:\/\//.test(file.url) ||
      typeof file.name !== "string" ||
      !file.name ||
      typeof file.size !== "number" ||
      file.size <= 0
    ) {
      return NextResponse.json({ error: "Invalid file metadata." }, { status: 400 });
    }
    if (file.size > BLOB_MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Each file must be smaller than 500 MB." },
        { status: 413 }
      );
    }
  }
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  if (totalSize > MAX_TOTAL_SIZE) {
    return NextResponse.json(
      { error: "The total transfer size must be smaller than 2 GB." },
      { status: 413 }
    );
  }

  // Make sure every blob actually exists in our store with the stated size.
  for (const file of files) {
    const ok = await verifyStoredFile(file.url, file.size);
    if (!ok) {
      return NextResponse.json(
        { error: `Could not verify the uploaded file "${file.name}".` },
        { status: 400 }
      );
    }
  }

  return createTransfer(deviceName, files.map((f) => ({
    name: f.name,
    size: f.size,
    mimeType: f.mimeType || "application/octet-stream",
    storedName: f.url,
  })));
}

/** Local path: multipart form data with the raw files. */
async function handleMultipartUpload(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const rawFiles = form.getAll("files").filter((f): f is File => f instanceof File);
  const deviceNameField = form.get("deviceName");
  const deviceName =
    typeof deviceNameField === "string" ? deviceNameField.slice(0, 120) : "Unknown device";

  if (rawFiles.length === 0) {
    return NextResponse.json({ error: "No files were uploaded." }, { status: 400 });
  }
  if (rawFiles.length > MAX_FILES) {
    return NextResponse.json(
      { error: `You can send up to ${MAX_FILES} files at once.` },
      { status: 400 }
    );
  }
  if (rawFiles.some((f) => f.size === 0)) {
    return NextResponse.json({ error: "Empty files cannot be sent." }, { status: 400 });
  }
  if (rawFiles.some((f) => f.size > MAX_FILE_SIZE)) {
    return NextResponse.json(
      { error: "Each file must be smaller than 1 GB." },
      { status: 413 }
    );
  }
  const totalSize = rawFiles.reduce((sum, f) => sum + f.size, 0);
  if (totalSize > MAX_TOTAL_SIZE) {
    return NextResponse.json(
      { error: "The total transfer size must be smaller than 2 GB." },
      { status: 413 }
    );
  }

  try {
    const saved: {
      name: string;
      size: number;
      mimeType: string;
      storedName: string;
    }[] = [];
    for (const file of rawFiles) {
      const storedName = await saveFileStream(file);
      saved.push({
        name: file.name,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        storedName,
      });
    }
    return createTransfer(deviceName, saved);
  } catch (err) {
    console.error("Failed to create transfer", err);
    return NextResponse.json(
      { error: "Something went wrong while saving your files. Please try again." },
      { status: 500 }
    );
  }
}

async function createTransfer(
  deviceName: string,
  files: { name: string; size: number; mimeType: string; storedName: string }[]
) {
  // Opportunistic cleanup of long-expired transfers.
  void purgeExpired().catch(() => undefined);

  try {
    const code = await generateUniqueCode();
    const [transfer] = await db
      .insert(transfers)
      .values({
        code,
        deviceName: deviceName || "Unknown device",
        expiresAt: expiresAtFromNow(),
      })
      .returning();

    for (const file of files) {
      await db.insert(transferFiles).values({
        transferId: transfer.id,
        name: file.name,
        size: file.size,
        mimeType: file.mimeType,
        storedName: file.storedName,
      });
    }

    const body: CreateTransferResponse = {
      code,
      expiresAt: transfer.expiresAt.toISOString(),
      files: files.map((f) => ({ name: f.name, size: f.size })),
      downloadUrl: `/api/transfers/${code}/download`,
      shareUrl: `/receive/${code}`,
    };
    return NextResponse.json(body, { status: 201 });
  } catch (err) {
    console.error("Failed to create transfer", err);
    return NextResponse.json(
      { error: "Something went wrong while saving your files. Please try again." },
      { status: 500 }
    );
  }
}
