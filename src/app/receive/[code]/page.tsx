import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { transferFiles, transfers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { deleteTransfer } from "@/lib/transfer";
import type { TransferMeta } from "@/lib/types";
import { Logo } from "@/components/Logo";
import { TransferView } from "@/components/TransferView";
import { AlertIcon, DownloadIcon, KeyIcon } from "@/components/icons";
import { ReceiveCodeInput } from "@/components/ReceiveCodeInput";

export const metadata: Metadata = {
  title: "Receive files · SendAnywhere",
  description: "Enter a 6-digit key to receive files sent via SendAnywhere.",
};

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ code: string }>;
}

export default async function ReceiveCodePage({ params }: Props) {
  const { code } = await params;
  const normalized = code.trim().toUpperCase();

  const valid = /^\d{6}$/.test(normalized);
  let transfer: TransferMeta | null = null;
  let expired = false;

  if (valid) {
    const [row] = await db
      .select()
      .from(transfers)
      .where(eq(transfers.code, normalized))
      .limit(1);

    if (row && row.expiresAt.getTime() >= Date.now()) {
      const files = await db
        .select()
        .from(transferFiles)
        .where(eq(transferFiles.transferId, row.id))
        .orderBy(transferFiles.createdAt);
      transfer = {
        code: row.code,
        deviceName: row.deviceName,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        downloadCount: row.downloadCount,
        files: files.map((f) => ({
          id: f.id,
          name: f.name,
          size: f.size,
          mimeType: f.mimeType,
        })),
        totalSize: files.reduce((sum, f) => sum + f.size, 0),
      };
    } else if (row) {
      expired = true;
      await deleteTransfer(row.id).catch(() => undefined);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100">
      <BackgroundGlow />
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-6">
        <Logo />
        <Link
          href="/"
          className="text-sm font-medium text-slate-400 transition hover:text-white"
        >
          ← Back to home
        </Link>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-5xl px-5 pb-24 pt-6">
        {transfer ? (
          <TransferView transfer={transfer} />
        ) : (
          <div className="mx-auto max-w-md animate-fade-up">
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center backdrop-blur-xl">
              <div
                className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ring-1 ${
                  expired
                    ? "bg-amber-500/15 ring-amber-400/40"
                    : "bg-rose-500/15 ring-rose-400/40"
                }`}
              >
                {expired ? (
                  <AlertIcon className="h-8 w-8 text-amber-400" />
                ) : (
                  <KeyIcon className="h-8 w-8 text-rose-400" />
                )}
              </div>
              <h1 className="mt-5 text-2xl font-bold text-white">
                {expired ? "This transfer has expired" : "Key not found"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {expired
                  ? "Transfers are available for 10 minutes. Ask the sender to send the files again."
                  : "We couldn't find a transfer for that key. Double-check the 6 digits and try again."}
              </p>
              {valid && (
                <p className="mt-3 font-mono text-lg font-bold tracking-[0.3em] text-slate-500">
                  {code}
                </p>
              )}
              <div className="mt-6">
                <ReceiveCodeInput />
              </div>
              <p className="mt-5 text-sm text-slate-500">
                or{" "}
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 font-medium text-indigo-300 hover:text-indigo-200"
                >
                  <DownloadIcon className="h-4 w-4" />
                  send your own files
                </Link>
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function BackgroundGlow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[140px]" />
      <div className="absolute -right-32 top-1/3 h-[380px] w-[380px] rounded-full bg-fuchsia-600/10 blur-[120px]" />
      <div className="absolute -left-32 bottom-0 h-[300px] w-[300px] rounded-full bg-violet-600/10 blur-[110px]" />
      <div className="bg-grid absolute inset-0 opacity-[0.35]" />
    </div>
  );
}
