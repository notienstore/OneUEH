import { ipcGetAppInfo, ipcOpenExternal, isTauri } from "@/lib/tauriApi";

export const GITHUB_REPO = "notienstore/OneUEH";
export const GITHUB_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases/latest`;

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  downloadUrl: string | null;
  notes: string;
  publishedAt: string | null;
}

function parseSemver(v: string): [number, number, number] {
  const clean = v.trim().replace(/^v/i, "").split("-")[0];
  const parts = clean.split(".").map((n) => parseInt(n, 10) || 0);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function isNewerVersion(current: string, latest: string): boolean {
  const [cMaj, cMin, cPat] = parseSemver(current);
  const [lMaj, lMin, lPat] = parseSemver(latest);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleasePayload {
  tag_name?: string;
  html_url?: string;
  body?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

export async function checkForAppUpdate(): Promise<UpdateInfo> {
  const info = await ipcGetAppInfo();
  const currentVersion = info.version.replace(/-web$/i, "");

  // 1) Prefer Supabase `app_releases` when configured (public read-only RLS)
  const sbUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, "");
  const sbKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (sbUrl && sbKey) {
    try {
      const sbRes = await fetch(
        `${sbUrl}/rest/v1/app_releases?select=version,download_url,release_url,notes,published_at&is_latest=eq.true&limit=1`,
        {
          headers: {
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
          },
        }
      );
      if (sbRes.ok) {
        const rows = (await sbRes.json()) as Array<{
          version?: string;
          download_url?: string;
          release_url?: string;
          notes?: string;
          published_at?: string;
        }>;
        const latest = rows[0];
        if (latest?.version) {
          const latestVersion = latest.version.replace(/^v/i, "");
          return {
            currentVersion,
            latestVersion,
            hasUpdate: isNewerVersion(currentVersion, latestVersion),
            releaseUrl: latest.release_url ?? GITHUB_RELEASES_PAGE,
            downloadUrl: latest.download_url ?? null,
            notes: (latest.notes ?? "").trim(),
            publishedAt: latest.published_at ?? null,
          };
        }
      }
    } catch {
      // fall through to GitHub Releases
    }
  }

  // 2) Fallback: GitHub Releases latest
  const res = await fetch(GITHUB_RELEASES_API, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = (await res.json()) as GitHubReleasePayload;
  const latestVersion = (data.tag_name ?? "").replace(/^v/i, "") || currentVersion;
  const setupAsset = (data.assets ?? []).find(
    (a) => typeof a.name === "string" && a.name.toLowerCase().endsWith(".exe")
  );

  return {
    currentVersion,
    latestVersion,
    hasUpdate: isNewerVersion(currentVersion, latestVersion),
    releaseUrl: data.html_url ?? GITHUB_RELEASES_PAGE,
    downloadUrl: setupAsset?.browser_download_url ?? null,
    notes: (data.body ?? "").trim(),
    publishedAt: data.published_at ?? null,
  };
}

export async function openUpdateDownload(update: UpdateInfo): Promise<void> {
  const target = update.downloadUrl ?? update.releaseUrl;
  if (isTauri()) {
    await ipcOpenExternal(target);
  } else {
    window.open(target, "_blank", "noopener,noreferrer");
  }
}
