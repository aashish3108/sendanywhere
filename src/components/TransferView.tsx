"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { formatBytes, formatCode, formatRelativeTime } from "@/lib/client-utils";
import type { TransferMeta } from "@/lib/types";
import {
  CheckIcon,
  ClockIcon,
  CopyIcon,
  DeviceIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  LinkIcon,
} from "@/components/icons";

export function TransferView({ transfer }: { transfer: TransferMeta }) {
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const shareUrl = origin ? `${origin}/receive/${transfer.code}` : `/receive/${transfer.code}`;

  const msLeft = new Date(transfer.expiresAt).getTime() - now;
  const totalSeconds = Math.max(0, Math.floor(msLeft / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-up">
      {/* Header card */}
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500" />
        <div className="p-6 sm:p-8">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="text-center sm:text-left">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                Transfer key
              </p>
              <div className="mt-2 flex items-center justify-center gap-3 sm:justify-start">
                <span className="rounded-xl bg-gradient-to-r from-indigo-500/15 via-violet-500/15 to-fuchsia-500/15 px-4 py-2.5 font-mono text-4xl font-bold tracking-[0.25em] text-white ring-1 ring-white/15">
                  {formatCode(transfer.code)}
                </span>
                <button
                  onClick={copyLink}
                  className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                  aria-label="Copy share link"
                >
                  {copied ? (
                    <CheckIcon className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <LinkIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-400 sm:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <DeviceIcon className="h-3.5 w-3.5 text-indigo-400" />
                  Sent from {transfer.deviceName}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon className="h-3.5 w-3.5 text-amber-400" />
                  Expires in {hours > 0 ? `${hours}h ` : ""}
                  {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
                </span>
                {transfer.downloadCount > 0 && (
                  <span>Downloaded {transfer.downloadCount} time{transfer.downloadCount === 1 ? "" : "s"}</span>
                )}
              </div>
            </div>

            <div className="hidden rounded-xl border border-white/10 bg-slate-950/60 p-2.5 sm:block">
              <QRCodeSVG
                value={shareUrl}
                size={112}
                bgColor="transparent"
                fgColor="#e2e8f0"
                level="M"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Files card */}
      <div className="mt-5 rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <FolderIcon className="h-5 w-5 text-indigo-400" />
            {transfer.files.length} file{transfer.files.length === 1 ? "" : "s"}
            <span className="text-sm font-normal text-slate-500">
              · {formatBytes(transfer.totalSize)}
            </span>
          </h2>
        </div>

        <ul className="mt-4 divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40">
          {transfer.files.map((file) => (
            <li key={file.id} className="flex items-center gap-3.5 px-4 py-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-500/15 text-indigo-300 ring-1 ring-white/10">
                <FileIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{file.name}</p>
                <p className="text-xs text-slate-500">
                  {formatBytes(file.size)}
                  {file.mimeType !== "application/octet-stream" && file.mimeType
                    ? ` · ${file.mimeType.split("/")[1]?.toUpperCase() ?? file.mimeType}`
                    : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <a
          href={`/api/transfers/${transfer.code}/download`}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-6 py-4 text-base font-bold text-white shadow-xl shadow-indigo-500/30 transition hover:brightness-110 active:scale-[0.99]"
        >
          <DownloadIcon className="h-5 w-5" />
          Download {transfer.files.length > 1 ? `all ${transfer.files.length} files (ZIP)` : "file"}
        </a>
        <p className="mt-3 text-center text-xs text-slate-500">
          {transfer.files.length > 1
            ? "Files are packed into a single ZIP archive on the fly."
            : `Expires ${formatRelativeTime(transfer.expiresAt) !== "expired" ? "in " + formatRelativeTime(transfer.expiresAt) : "soon"}. No account needed.`}
        </p>
      </div>
    </div>
  );
}
