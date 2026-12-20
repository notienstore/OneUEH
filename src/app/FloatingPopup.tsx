import React from "react";
import { emit, listen } from "@tauri-apps/api/event";
import { FileDown, FolderOpen } from "lucide-react";
import type { DownloadItem } from "@/catalog/types";
import {
  ipcCloseFloatingPopup,
  ipcLoadConfig,
  ipcOpenDownloadedFile,
  ipcOpenDownloadFolder,
  ipcRevealPath,
  onDownloadEvent,
} from "@/lib/tauriApi";
import { cn } from "@/lib/utils";

const DOWNLOADS_KEY = "oneueh_downloads_v1";

function readDownloads(): DownloadItem[] {
  try {
    const raw = localStorage.getItem(DOWNLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function applyTheme(theme: string | undefined) {
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else if (theme === "light") {
    root.classList.remove("dark");
  } else {
    root.classList.toggle("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
  }
}

function formatSize(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FloatingPopup({ kind }: { kind: "downloads" | "menu" }) {
  const [currentKind, setCurrentKind] = React.useState<"downloads" | "menu">(kind);
  const [downloads, setDownloads] = React.useState<DownloadItem[]>(() => readDownloads());
  const [adBlockEnabled, setAdBlockEnabled] = React.useState<boolean>(true);

  const syncFromStore = React.useCallback(() => {
    setDownloads(readDownloads());
    void ipcLoadConfig()
      .then((cfg) => {
        if (cfg?.preferences) {
          applyTheme(cfg.preferences.theme);
          if (typeof cfg.preferences.adBlockEnabled === "boolean") {
            setAdBlockEnabled(cfg.preferences.adBlockEnabled);
          }
        }
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    syncFromStore();

    const unlisteners: Array<() => void> = [];
    void onDownloadEvent(() => {
      window.setTimeout(() => setDownloads(readDownloads()), 40);
    }).then((fn) => unlisteners.push(fn));

    void listen<string>("floating-popup-kind", (ev) => {
      const next = ev.payload === "menu" ? "menu" : "downloads";
      setCurrentKind(next);
      syncFromStore();
    }).then((fn) => unlisteners.push(fn));

    void listen("downloads-updated", () => {
      setDownloads(readDownloads());
    }).then((fn) => unlisteners.push(fn));

    const onStorage = (e: StorageEvent) => {
      if (e.key === DOWNLOADS_KEY) {
        setDownloads(readDownloads());
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void ipcCloseFloatingPopup();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("keydown", onKey);
      unlisteners.forEach((fn) => fn());
    };
  }, [syncFromStore]);

  if (currentKind === "menu") {
    return (
      <div className="h-screen w-screen overflow-hidden bg-card border border-border p-1.5 flex flex-col select-none">
        <div className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border-soft">
          Tiện ích trình duyệt
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !adBlockEnabled;
            setAdBlockEnabled(next);
            void emit("popup-action", { type: "toggle-adblock", enabled: next });
            void ipcCloseFloatingPopup();
          }}
          className="mt-1 flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <img
              src={adBlockEnabled ? "/adguard-on.png" : "/adguard-off.png"}
              alt="AdGuard"
              draggable={false}
              className="h-5 w-5 shrink-0 object-contain"
            />
            <span className="min-w-0">
              <span className="block text-[12.5px] font-semibold text-foreground leading-tight">
                AdGuard AdBlocker
              </span>
              <span className="block text-[11px] text-muted-foreground leading-tight">
                Chặn quảng cáo & tracker
              </span>
            </span>
          </span>
          <span
            className={cn(
              "text-[11px] font-semibold shrink-0",
              adBlockEnabled ? "text-success" : "text-muted-foreground"
            )}
          >
            {adBlockEnabled ? "Bật" : "Tắt"}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-card border border-border flex flex-col select-none">
      <div className="flex items-center justify-between border-b border-border-soft px-3.5 py-2.5 shrink-0">
        <span className="text-[12.5px] font-semibold text-foreground">
          Tải xuống gần đây
        </span>
        <button
          type="button"
          onClick={() => {
            void ipcOpenDownloadFolder();
            void ipcCloseFloatingPopup();
          }}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
          title="Mở thư mục tải xuống"
          aria-label="Mở thư mục tải xuống"
        >
          <FolderOpen className="h-3.5 w-3.5" />
        </button>
      </div>

      {downloads.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-1.5 text-center px-4">
          <FileDown className="h-5 w-5 text-muted-foreground/45" />
          <p className="text-[12px] text-muted-foreground">Chưa có tệp tải xuống nào.</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-border-soft custom-scrollbar">
          {downloads.slice(0, 6).map((item) => {
            const sizeLabel = formatSize(item.sizeBytes);
            return (
              <div
                key={item.id}
                className="flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-surface-recessed/60 transition-colors"
              >
                <FileDown
                  className={cn(
                    "h-4 w-4 shrink-0",
                    item.status === "started"
                      ? "text-foreground animate-pulse"
                      : item.status === "failed"
                        ? "text-destructive"
                        : "text-muted-foreground"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-foreground">
                    {item.fileName}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground truncate">
                    {item.status === "started"
                      ? "Đang tải xuống…"
                      : item.status === "failed"
                        ? "Tải thất bại"
                        : "Hoàn tất"}
                    {sizeLabel ? ` · ${sizeLabel}` : ""}
                  </p>
                </div>
                {item.path && item.status === "finished" && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void ipcOpenDownloadedFile(item.path!);
                        void ipcCloseFloatingPopup();
                      }}
                      className="rounded-md px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                    >
                      Mở
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void ipcRevealPath(item.path!);
                        void ipcCloseFloatingPopup();
                      }}
                      className="rounded-md p-1 text-muted-foreground hover:text-foreground hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                      title="Hiện trong thư mục"
                      aria-label="Hiện trong thư mục"
                    >
                      <FolderOpen className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          void emit("popup-action", { type: "open-downloads" });
          void ipcCloseFloatingPopup();
        }}
        className="w-full shrink-0 border-t border-border-soft px-3.5 py-2 text-center text-[11.5px] font-medium text-primary hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring transition-colors cursor-pointer"
      >
        Xem toàn bộ tải xuống →
      </button>
    </div>
  );
}
