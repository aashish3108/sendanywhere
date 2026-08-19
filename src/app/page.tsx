import { Logo } from "@/components/Logo";
import { HomeClient } from "@/components/HomeClient";
import {
  ClockIcon,
  FolderIcon,
  KeyIcon,
  ShieldIcon,
  ZapIcon,
} from "@/components/icons";

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100">
      <BackgroundGlow />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-400 md:flex">
          <a href="#features" className="transition hover:text-white">
            Features
          </a>
          <a href="#how" className="transition hover:text-white">
            How it works
          </a>
          <a
            href="/receive/000000"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white transition hover:bg-white/10"
          >
            I have a key
          </a>
        </nav>
      </header>

      <HomeClient />

      {/* Features */}
      <section id="features" className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-24">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Built for frictionless file sharing
          </h2>
          <p className="mt-3 text-slate-400">
            Everything you need to move files between devices — nothing you
            don&apos;t.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="group rounded-3xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-indigo-400/30 hover:bg-white/[0.06]"
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 ring-1 ring-white/10 transition group-hover:scale-105">
                <Icon className="h-6 w-6 text-indigo-300" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-24">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            How it works
          </h2>
          <p className="mt-3 text-slate-400">
            From drop to download in four steps. No signups, no installs.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ step, title, body }) => (
            <div
              key={step}
              className="relative rounded-3xl border border-white/10 bg-white/[0.03] p-6"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-sm font-extrabold text-white shadow-lg shadow-indigo-500/25">
                {step}
              </span>
              <h3 className="mt-4 text-base font-bold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/5">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-slate-500 sm:flex-row">
          <Logo size="sm" />
          <p>SendAnywhere — instant file transfers with a 6-digit key.</p>
        </div>
      </footer>
    </div>
  );
}

const FEATURES = [
  {
    icon: KeyIcon,
    title: "6-digit transfer keys",
    body: "Every upload gets a short, memorable key. Share it over chat, phone, or a sticky note — the receiver just types it in.",
  },
  {
    icon: ZapIcon,
    title: "Streamed, not buffered",
    body: "Files are saved and served as streams, so even large transfers never blow up server memory — for you or for us.",
  },
  {
    icon: ClockIcon,
    title: "10-minute expiry",
    body: "Transfers automatically expire and are permanently deleted from storage after 10 minutes. No digital hoarding.",
  },
  {
    icon: FolderIcon,
    title: "Multi-file ZIP delivery",
    body: "Send up to 20 files at once. Receivers get a single click that packs everything into a ZIP on the fly.",
  },
  {
    icon: ShieldIcon,
    title: "Private by design",
    body: "No account, no address book, no feed. Only someone with the exact 6-digit key can see or download your files.",
  },
  {
    icon: ZapIcon,
    title: "Any device, any browser",
    body: "Zero-install: drag & drop from your laptop, and your phone needs nothing but a browser to pick the files up.",
  },
];

const STEPS = [
  {
    step: 1,
    title: "Drop your files",
    body: "Drag anything onto the drop zone — documents, photos, video, archives. Up to 20 files per transfer.",
  },
  {
    step: 2,
    title: "Get your key",
    body: "You instantly receive a 6-digit key plus a link and QR code for your files.",
  },
  {
    step: 3,
    title: "Share the key",
    body: "Text the key, scan the QR, or send the link to whoever needs the files.",
  },
  {
    step: 4,
    title: "Receiver downloads",
    body: "They enter the key and hit download. Files are removed automatically after 10 minutes.",
  },
];

function BackgroundGlow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[150px]" />
      <div className="absolute -right-40 top-1/4 h-[420px] w-[420px] rounded-full bg-fuchsia-600/10 blur-[130px]" />
      <div className="absolute -left-40 top-2/3 h-[360px] w-[360px] rounded-full bg-violet-600/10 blur-[120px]" />
      <div className="bg-grid absolute inset-0 opacity-[0.35]" />
    </div>
  );
}
