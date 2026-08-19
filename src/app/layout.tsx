import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SendAnywhere — Send any file, anywhere",
    template: "%s · SendAnywhere",
  },
  description:
    "Instant file transfers with a 6-digit key. No account needed — drop your files, share the key, and the receiver downloads in one click.",
  keywords: ["file transfer", "file sharing", "send files", "6-digit key", "sendanywhere"],
  openGraph: {
    title: "SendAnywhere — Send any file, anywhere",
    description:
      "Instant file transfers with a 6-digit key. No account needed.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
