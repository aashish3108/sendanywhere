import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isBlobBackend } from "@/lib/storage";
import { BLOB_MAX_FILE_SIZE } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Vercel Blob client-upload endpoint. The `@vercel/blob/client` SDK calls
 * this route twice:
 *   1. Before the upload, to receive a constrained client token (the file
 *      then goes from the browser straight to Blob storage).
 *   2. After a multipart upload completes, so the server can react.
 *
 * The browser finalizes the transfer afterwards by POSTing the resulting
 * blob URLs to `/api/transfers`.
 */
export async function POST(request: Request) {
  if (!isBlobBackend()) {
    return Response.json(
      { error: "Blob storage is not configured for this deployment." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const jsonResponse = await handleUpload({
      request,
      body: body as HandleUploadBody,
      onBeforeGenerateToken: async () => ({
        maximumSizeInBytes: BLOB_MAX_FILE_SIZE,
        validUntil: Date.now() + 60 * 60 * 1000,
        addRandomSuffix: false,
        allowOverwrite: false,
      }),
      onUploadCompleted: async ({ blob }) => {
        console.log(`[blob] upload completed: ${blob.pathname}`);
      },
    });
    return Response.json(jsonResponse);
  } catch (err) {
    console.error("handleUpload failed", err);
    return Response.json(
      { error: "Upload could not be authorized." },
      { status: 400 }
    );
  }
}
