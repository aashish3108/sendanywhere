"use client";

/** Guess a friendly device name from the user agent, like "Chrome on macOS". */
export function getDeviceName(): string {
  if (typeof navigator === "undefined") return "Unknown device";
  const ua = navigator.userAgent;
  const os = /Macintosh|Mac OS X/.test(ua)
    ? "macOS"
    : /Windows/.test(ua)
      ? "Windows"
      : /iPhone|iPad|iPod/.test(ua)
        ? "iOS"
        : /Android/.test(ua)
          ? "Android"
          : /CrOS/.test(ua)
            ? "ChromeOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "Unknown OS";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  return `${browser} on ${os}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatCode(code: string): string {
  const clean = code.replace(/\D/g, "");
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)} ${clean.slice(3)}`;
}

export function formatRelativeTime(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "expired";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "less than a minute";
  if (minutes < 60) return `${minutes} min${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${Math.floor(hours / 24)} day${Math.floor(hours / 24) === 1 ? "" : "s"}`;
}

export interface SentTransferRecord {
  code: string;
  name: string;
  size: number;
  fileCount: number;
  sentAt: string;
  expiresAt: string;
}

const HISTORY_KEY = "sendanywhere.sent";

export function loadSentHistory(): SentTransferRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSentHistory(records: SentTransferRecord[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, 12)));
  } catch {
    // Storage may be unavailable (private mode); silently ignore.
  }
}

export function addSentRecord(record: SentTransferRecord): SentTransferRecord[] {
  const next = [
    record,
    ...loadSentHistory().filter((r) => r.code !== record.code),
  ].slice(0, 12);
  saveSentHistory(next);
  return next;
}

export function removeSentRecord(code: string): SentTransferRecord[] {
  const next = loadSentHistory().filter((r) => r.code !== code);
  saveSentHistory(next);
  return next;
}
