import { isBlobBackend } from "@/lib/storage";
import {
  BLOB_MAX_FILE_SIZE,
  MAX_FILE_SIZE,
  MAX_FILES,
  MAX_TOTAL_SIZE,
  type UploadConfig,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tells the browser which upload backend to use. On Vercel (Blob store
 * attached) files are uploaded directly from the browser to Vercel Blob,
 * bypassing the serverless request body limit.
 */
export async function GET() {
  const blob = isBlobBackend();
  const config: UploadConfig = {
    backend: blob ? "blob" : "local",
    maxFileSize: blob ? BLOB_MAX_FILE_SIZE : MAX_FILE_SIZE,
    maxTotalSize: MAX_TOTAL_SIZE,
    maxFiles: MAX_FILES,
  };
  return Response.json(config);
}
