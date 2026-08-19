"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DownloadIcon } from "@/components/icons";

export function ReceiveCodeInput() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = value.trim();
    if (!/^\d{6}$/.test(code)) {
      setError(true);
      return;
    }
    router.push(`/receive/${code}`);
  };

  return (
    <form onSubmit={submit} className="w-full max-w-md">
      <div
        className={`flex items-center gap-2 rounded-2xl border bg-slate-950/70 p-1.5 pl-4 backdrop-blur-xl transition ${
          error ? "border-rose-500/60" : "border-white/15 focus-within:border-indigo-400/70"
        }`}
      >
        <DownloadIcon className="h-5 w-5 shrink-0 text-slate-500" />
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value.replace(/\D/g, "").slice(0, 6));
            setError(false);
          }}
          inputMode="numeric"
          placeholder="Enter the 6-digit key"
          aria-label="Enter the 6-digit transfer key"
          className="w-full bg-transparent py-2.5 font-mono text-lg font-semibold tracking-[0.35em] text-white placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none"
        />
        <button
          type="submit"
          className="shrink-0 rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 active:scale-[0.98]"
        >
          Receive
        </button>
      </div>
      {error && (
        <p className="mt-2 pl-2 text-sm text-rose-400">
          That doesn&apos;t look like a valid key — it should be 6 digits.
        </p>
      )}
    </form>
  );
}
