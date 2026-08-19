"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  formatBytes,
  formatCode,
  loadSentHistory,
  removeSentRecord,
  type SentTransferRecord,
} from "@/lib/client-utils";
import { CopyIcon, FileIcon, KeyIcon, XIcon } from "@/components/icons";

export function RecentSends({ refreshKey }: { refreshKey: number }) {
  const [items, setItems] = useState<SentTransferRecord[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setItems(loadSentHistory());
  }, [refreshKey]);

  if (!mounted) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.03]"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-10 text-center">
        <p className="text-sm text-slate-500">
          Nothing sent from this browser yet. Drop some files above to get your
          first transfer key.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const expired = new Date(item.expiresAt).getTime() < Date.now();
        return (
          <div
            key={item.code}
            className={`group relative rounded-2xl border bg-white/[0.03] p-4 transition hover:bg-white/[0.06] ${
              expired ? "border-white/5 opacity-60" : "border-white/10"
            }`}
          >
            <button
              onClick={() => setItems(removeSentRecord(item.code))}
              className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-md text-slate-600 opacity-0 transition hover:bg-white/10 hover:text-white group-hover:opacity-100"
              aria-label="Remove from history"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
            <Link href={`/receive/${item.code}`} className="block">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500/15 text-indigo-300 ring-1 ring-white/10">
                  <FileIcon className="h-4 w-4" />
                </span>
                <p className="truncate text-sm font-semibold text-white">{item.name}</p>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 font-mono text-sm font-bold tracking-[0.15em] text-indigo-300 ring-1 ring-white/10">
                  <KeyIcon className="h-3.5 w-3.5" />
                  {formatCode(item.code)}
                </span>
                <span className="text-xs text-slate-500">
                  {formatBytes(item.size)}
                </span>
              </div>
              <p className="mt-2.5 text-xs text-slate-500">
                {expired ? "Expired" : `Expires ${new Date(item.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                {item.fileCount > 1 ? ` · ${item.fileCount} files` : ""}
              </p>
            </Link>
          </div>
        );
      })}
    </div>
  );
}

export function CopyableCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // ignore
        }
      }}
      className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"
      aria-label="Copy code"
    >
      <CopyIcon className="h-3.5 w-3.5" />
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}
