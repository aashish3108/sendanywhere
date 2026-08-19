import Link from "next/link";
import { PaperPlaneIcon } from "@/components/icons";

export function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-500/30 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-105">
        <PaperPlaneIcon className="h-5 w-5 text-white" strokeWidth={2.4} />
      </span>
      <span
        className={`font-extrabold tracking-tight text-white ${
          size === "sm" ? "text-lg" : "text-xl"
        }`}
      >
        Send<span className="bg-gradient-to-r from-indigo-400 to-fuchsia-400 bg-clip-text text-transparent">Anywhere</span>
      </span>
    </Link>
  );
}
