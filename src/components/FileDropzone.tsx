"use client";

import { useCallback, useRef, useState } from "react";
import type { DragEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { upload } from "@vercel/blob/client";
import {
  addSentRecord,
  formatBytes,
  formatCode,
  getDeviceName,
} from "@/lib/client-utils";
import {
  MAX_FILE_SIZE,
  MAX_FILES,
  MAX_TOTAL_SIZE,
  type CreateTransferResponse,
  type UploadConfig,
} from "@/lib/types";
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  FileIcon,
  KeyIcon,
  LinkIcon,
  RefreshIcon,
  UploadIcon,
  XIcon,
} from "@/components/icons";

interface PendingFile {
  id: string;
  file: File;
}

type Phase = "idle" | "uploading" | "done" | "error";

let configCache: UploadConfig | null = null;

async function getUploadConfig(): Promise<UploadConfig> {
  if (configCache) return configCache;
  try {
    const res = await fetch("/api/upload-config", { cache: "no-store" });
    if (!res.ok) throw new Error("config unavailable");
    configCache = (await res.json()) as UploadConfig;
  } catch {
    configCache = {
      backend: "local",
      maxFileSize: MAX_FILE_SIZE,
      maxTotalSize: MAX_TOTAL_SIZE,
      maxFiles: MAX_FILES,
    };
  }
  return configCache;
}

/** Local backend: POST everything as multipart form data via XHR (progress). */
function uploadFilesLocal(
  files: File[],
  deviceName: string,
  onProgress: (fraction: number) => void
): Promise<CreateTransferResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/transfers");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.code) {
        resolve(xhr.response as CreateTransferResponse);
      } else {
        const msg =
          (xhr.response as { error?: string } | null)?.error ??
          `Upload failed (${xhr.status}). Please try again.`;
        reject(new Error(msg));
      }
    };
    xhr.onerror = () => reject(new Error("Network error while uploading. Please try again."));
    xhr.ontimeout = () => reject(new Error("The upload timed out. Please try again."));
    xhr.timeout = 10 * 60 * 1000;

    const form = new FormData();
    for (const file of files) form.append("files", file, file.name);
    form.append("deviceName", deviceName);
    xhr.send(form);
  });
}

/**
 * Vercel backend: stream every file straight from the browser to Vercel Blob
 * (multipart, with progress), then finalize the transfer with a tiny JSON
 * request containing the blob URLs.
 */
async function uploadFilesBlob(
  files: File[],
  deviceName: string,
  onProgress: (fraction: number) => void
): Promise<CreateTransferResponse> {
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const progressByFile = new Map<File, { loaded: number }>();
  files.forEach((f) => progressByFile.set(f, { loaded: 0 }));

  const update = () => {
    let loaded = 0;
    progressByFile.forEach((p) => (loaded += p.loaded));
    onProgress(totalBytes > 0 ? Math.min(1, loaded / totalBytes) : 0);
  };

  const results: { url: string; name: string; size: number; mimeType: string }[] = [];
  let cursor = 0;
  const workerCount = Math.min(3, files.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const file = files[cursor++];
      if (!file) break;
      try {
        const res = await upload(`transfers/${crypto.randomUUID()}`, file, {
          access: "private",
          handleUploadUrl: "/api/upload",
          multipart: true,
          clientPayload: file.name,
          onUploadProgress: ({ loaded, total }) => {
            progressByFile.set(file, {
              loaded: total > 0 ? loaded : file.size,
            });
            update();
          },
        });
        results.push({
          url: res.url,
          name: file.name,
          size: file.size,
          mimeType: file.type || "application/octet-stream",
        });
      } catch (err) {
        throw new Error(
          `Uploading "${file.name}" failed. Please try again.`
        );
      }
    }
  });
  await Promise.all(workers);

  const res = await fetch("/api/transfers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deviceName, files: results }),
  });
  const data = (await res.json().catch(() => null)) as
    | (CreateTransferResponse & { error?: string })
    | null;
  if (!res.ok || !data?.code) {
    throw new Error(data?.error ?? "Could not create the transfer. Please try again.");
  }
  return data;
}

export function FileDropzone({ onSent }: { onSent?: () => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateTransferResponse | null>(null);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const totalBytes = pending.reduce((sum, f) => sum + f.file.size, 0);

  const addFiles = useCallback((list: FileList | File[]) => {
    setError(null);
    const incoming = Array.from(list);
    if (incoming.length === 0) return;
    setPending((prev) => {
      const next = [...prev];
      for (const file of incoming) {
        if (next.length >= MAX_FILES) {
          setError(`You can send up to ${MAX_FILES} files at once.`);
          break;
        }
        next.push({ id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file });
      }
      return next;
    });
  }, []);

  const removeFile = (id: string) => {
    setPending((prev) => prev.filter((f) => f.id !== id));
  };

  const startUpload = useCallback(async () => {
    if (pending.length === 0) return;
    const files = pending.map((f) => f.file);

    const config = await getUploadConfig();
    if (files.some((f) => f.size === 0)) {
      setError("Empty files cannot be sent.");
      return;
    }
    if (files.some((f) => f.size > config.maxFileSize)) {
      setError(
        `Each file must be smaller than ${formatBytes(config.maxFileSize)}.`
      );
      return;
    }
    const total = files.reduce((s, f) => s + f.size, 0);
    if (total > config.maxTotalSize) {
      setError(
        `The total transfer size must be smaller than ${formatBytes(config.maxTotalSize)}.`
      );
      return;
    }

    setPhase("uploading");
    setProgress(0);
    setError(null);
    try {
      const res =
        config.backend === "blob"
          ? await uploadFilesBlob(files, getDeviceName(), setProgress)
          : await uploadFilesLocal(files, getDeviceName(), setProgress);
      addSentRecord({
        code: res.code,
        name: files.length === 1 ? files[0].name : `${files.length} files`,
        size: files.reduce((s, f) => s + f.size, 0),
        fileCount: files.length,
        sentAt: new Date().toISOString(),
        expiresAt: res.expiresAt,
      });
      onSent?.();
      setResult(res);
      setPending([]);
      setPhase("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
      setPhase("error");
    }
  }, [pending, onSent]);

  const reset = () => {
    setPhase("idle");
    setPending([]);
    setProgress(0);
    setError(null);
    setResult(null);
    setCopied(null);
  };

  const copy = async (kind: "code" | "link", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard unavailable; ignore.
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    if (phase === "idle" || phase === "error") {
      addFiles(e.dataTransfer.files);
    }
  };

  /* ---------- done state ---------- */
  if (phase === "done" && result) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const shareUrl = `${origin}${result.shareUrl}`;
    return (
      <div className="animate-fade-up">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-400/40">
              <CheckIcon className="h-7 w-7 text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-white">Your files are ready!</h3>
            <p className="mt-1 text-sm text-slate-400">
              {result.files.length} file{result.files.length === 1 ? "" : "s"} ·{" "}
              {formatBytes(result.files.reduce((s, f) => s + f.size, 0))}
            </p>

            <div className="mt-6 flex w-full flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                <QRCodeSVG
                  value={shareUrl}
                  size={140}
                  bgColor="transparent"
                  fgColor="#e2e8f0"
                  level="M"
                />
              </div>
              <div className="flex flex-col items-center gap-3 sm:items-start">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Transfer key
                </p>
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-gradient-to-r from-indigo-500/15 via-violet-500/15 to-fuchsia-500/15 px-4 py-2 font-mono text-3xl font-bold tracking-[0.2em] text-white ring-1 ring-white/15">
                    {formatCode(result.code)}
                  </span>
                  <button
                    onClick={() => copy("code", result.code)}
                    className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                    aria-label="Copy transfer key"
                  >
                    {copied === "code" ? (
                      <CheckIcon className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <CopyIcon className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Or use the link / scan the QR code
                </p>
                <button
                  onClick={() => copy("link", shareUrl)}
                  className="mt-1 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <LinkIcon className="h-3.5 w-3.5" />
                  {copied === "link" ? "Link copied!" : "Copy link"}
                </button>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ClockChip expiresAt={result.expiresAt} />
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 text-center">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <RefreshIcon className="h-4 w-4" />
            Send more files
          </button>
        </div>
      </div>
    );
  }

  /* ---------- uploading state ---------- */
  if (phase === "uploading") {
    const percent = Math.min(100, Math.round(progress * 100));
    return (
      <div className="animate-fade-up rounded-2xl border border-white/10 bg-white/[0.04] p-10 backdrop-blur-xl">
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-indigo-500/15 ring-1 ring-indigo-400/40">
            <UploadIcon className="h-7 w-7 animate-bounce-slow text-indigo-400" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Sending your files…</h3>
            <p className="mt-1 text-sm text-slate-400">
              {percent < 100 ? "Do not close this tab until the upload finishes." : "Finishing up…"}
            </p>
          </div>
          <div className="w-full max-w-sm">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 transition-[width] duration-200"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-xs text-slate-400">{percent}%</p>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- idle / error / file list ---------- */
  return (
    <div className="animate-fade-up rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:p-8">
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepth.current += 1;
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          dragDepth.current -= 1;
          if (dragDepth.current <= 0) setDragOver(false);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        className={`group relative flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all duration-200 ${
          dragOver
            ? "border-fuchsia-400/70 bg-fuchsia-500/10 scale-[1.01]"
            : "border-white/15 bg-white/[0.03] hover:border-indigo-400/60 hover:bg-white/[0.06]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div
          className={`mb-4 grid h-16 w-16 place-items-center rounded-2xl transition-all duration-300 ${
            dragOver
              ? "bg-fuchsia-500/20 ring-1 ring-fuchsia-400/50 scale-110"
              : "bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 ring-1 ring-white/10 group-hover:scale-105"
          }`}
        >
          <UploadIcon
            className={`h-8 w-8 ${
              dragOver ? "text-fuchsia-300" : "text-indigo-300"
            }`}
          />
        </div>
        <p className="text-lg font-semibold text-white">
          {dragOver ? "Drop it here!" : "Drag & drop your files"}
        </p>
        <p className="mt-1 text-sm text-slate-400">
          or <span className="font-medium text-indigo-300 underline underline-offset-4">browse your computer</span> — up to {MAX_FILES} files, 500 MB each
        </p>
        {error && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-300">
            <AlertIcon className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
      </div>

      {pending.length > 0 && (
        <div className="mt-5">
          <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {pending.map(({ id, file }) => (
              <li
                key={id}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-500/15 text-indigo-300 ring-1 ring-white/10">
                  <FileIcon className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{file.name}</p>
                  <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(id);
                  }}
                  className="grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-white/10 hover:text-white"
                  aria-label={`Remove ${file.name}`}
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              {pending.length} file{pending.length === 1 ? "" : "s"} · {formatBytes(totalBytes)}
            </p>
            <button
              onClick={startUpload}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110 active:scale-[0.98]"
            >
              <PaperPlaneMini />
              Send {pending.length > 1 ? `${pending.length} files` : "file"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PaperPlaneMini() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4Z" />
    </svg>
  );
}

function ClockChip({ expiresAt }: { expiresAt: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-400">
      <KeyIcon className="h-3.5 w-3.5 text-amber-400" />
      Expires at {new Date(expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
    </span>
  );
}
