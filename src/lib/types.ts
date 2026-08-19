export interface FileMeta {
  id: string;
  name: string;
  size: number;
  mimeType: string;
}

export interface TransferMeta {
  code: string;
  deviceName: string;
  createdAt: string;
  expiresAt: string;
  downloadCount: number;
  files: FileMeta[];
  totalSize: number;
}

export interface CreateTransferResponse {
  code: string;
  expiresAt: string;
  files: { name: string; size: number }[];
  downloadUrl: string;
  shareUrl: string;
}

export interface ApiError {
  error: string;
}

/** Limits for the local/multipart backend. */
export const MAX_FILE_SIZE = 1_000_000_000; // 1 GB per file
export const MAX_TOTAL_SIZE = 2_000_000_000; // 2 GB per transfer
export const MAX_FILES = 20;

/** Vercel Blob caps a single client upload at 500 MB. */
export const BLOB_MAX_FILE_SIZE = 500_000_000;

/** Transfers stay available for this many minutes after creation. */
export const TRANSFER_TTL_MINUTES = 10;

/**
 * Tells the browser which upload backend to use.
 * - "blob": files go directly from the browser to Vercel Blob (via client
 *   tokens issued by `/api/upload`), bypassing the 4.5 MB serverless body
 *   limit. The transfer is finalized with a small JSON request.
 * - "local": files are POSTed as multipart form data (local deployments).
 */
export interface UploadConfig {
  backend: "blob" | "local";
  maxFileSize: number;
  maxTotalSize: number;
  maxFiles: number;
}

/** JSON body sent to POST /api/transfers after direct-to-blob uploads. */
export interface BlobFinalizeRequest {
  deviceName?: string;
  files: {
    url: string;
    name: string;
    size: number;
    mimeType: string;
  }[];
}
