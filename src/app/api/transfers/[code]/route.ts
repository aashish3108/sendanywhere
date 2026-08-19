import { NextResponse } from "next/server";
import { db } from "@/db";
import { transferFiles, transfers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { deleteTransfer } from "@/lib/transfer";
import type { TransferMeta } from "@/lib/types";

export const runtime = "nodejs";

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
    // Expired — clean it up and tell the client.
    await deleteTransfer(transfer.id).catch(() => undefined);
    return NextResponse.json(
      { error: "This transfer has expired." },
      { status: 410 }
    );
  }

  const files = await db
    .select()
    .from(transferFiles)
    .where(eq(transferFiles.transferId, transfer.id))
    .orderBy(transferFiles.createdAt);

  const body: TransferMeta = {
    code: transfer.code,
    deviceName: transfer.deviceName,
    createdAt: transfer.createdAt.toISOString(),
    expiresAt: transfer.expiresAt.toISOString(),
    downloadCount: transfer.downloadCount,
    files: files.map((f) => ({
      id: f.id,
      name: f.name,
      size: f.size,
      mimeType: f.mimeType,
    })),
    totalSize: files.reduce((sum, f) => sum + f.size, 0),
  };

  return NextResponse.json(body);
}
