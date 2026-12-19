import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed; // preserve non-http schemes so validation rejects them
  return `https://${trimmed}`;
}

export function getHostname(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./, "");
  } catch {
    return raw;
  }
}

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

/**
 * Resolves free browser omnibox input into a safe http(s) URL:
 * - Rejects dangerous schemes (`javascript:`, `file:`, `data:`, `vbscript:`, etc.) -> `null`.
 * - Domains / URLs (`youtube.com`, `localhost:3000`, `https://...`) -> direct URL.
 * - Search queries (`lich thi ueh`, `giai tich 1`) -> Google Search URL.
 */
export function resolveOmniboxInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return isValidHttpUrl(trimmed) ? trimmed : null;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^localhost:\d+/i.test(trimmed)) {
    return null; // block javascript:, file:, data:, etc.
  }

  const hasSpace = /\s/.test(trimmed);
  if (!hasSpace && /^localhost(:\d+)?(\/.*)?$/i.test(trimmed)) {
    const candidate = `http://${trimmed}`;
    return isValidHttpUrl(candidate) ? candidate : null;
  }
  if (!hasSpace && /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed)) {
    const candidate = `https://${trimmed}`;
    return isValidHttpUrl(candidate) ? candidate : null;
  }

  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}
