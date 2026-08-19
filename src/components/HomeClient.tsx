"use client";

import { useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { RecentSends } from "@/components/RecentSends";
import { ReceiveCodeInput } from "@/components/ReceiveCodeInput";

export function HomeClient() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <>
      {/* Hero */}
      <section className="relative z-10 mx-auto grid w-full max-w-6xl gap-12 px-5 pb-20 pt-12 lg:grid-cols-2 lg:items-center lg:gap-10 lg:pt-20">
        <div className="animate-fade-up text-center lg:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-indigo-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            No account · No size guilt · Just send it
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl xl:text-6xl">
            Send any file,{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
              anywhere
            </span>
            .
          </h1>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-slate-400 sm:text-lg lg:mx-0">
            Drop your files, get a 6-digit key, share it with anyone. The
            receiver types the key and downloads instantly — encrypted-free
            simplicity with a 10-minute shelf life.
          </p>
          <div className="mt-8">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Have a key? Receive files
            </p>
            <div className="flex justify-center lg:justify-start">
              <ReceiveCodeInput />
            </div>
          </div>
        </div>
        <FileDropzone onSent={() => setRefreshKey((k) => k + 1)} />
      </section>

      {/* Recent transfers */}
      <section className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-24">
        <div className="mb-6 flex items-center gap-3">
          <h2 className="text-xl font-bold text-white">Recent transfers</h2>
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
            saved on this device
          </span>
        </div>
        <RecentSends refreshKey={refreshKey} />
      </section>
    </>
  );
}
