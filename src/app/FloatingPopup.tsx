import React from "react";
import { emit } from "@tauri-apps/api/event";
import { FileDown, FolderOpen } from "lucide-react";
import {
  ipcCloseFloatingPopup,
  ipcLoadConfig,
  ipcOpenDownloadedFile,
  ipcOpenDownloadFolder,
  ipcRevealPath,
  onDownloadEvent,
} from "@/lib/tauriApi";
import { cn } from "@/lib/utils";

interface DownloadItem {
  id: string;
  fileName: string;
  path?: string;
  status: "started" | "finished" | "failed";
}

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

export function FloatingPopup({ kind }: { kind: "downloads" | "menu" }) {
  const [downloads, setDownloads] = React.useState<DownloadItem[]>(() => readDownloads());
  const [adBlockEnabled, setAdBlockEnabled] = React.useState<boolean>(true);

  React.useEffect(() => {
    void ipcLoadConfig()
      .then((cfg) => {
        if (cfg?.preferences && typeof cfg.preferences.adBlockEnabled === "boolean") {
          setAdBlockEnabled(cfg.preferences.adBlockEnabled);
        }
      })
      .catch(() => {});

    const unlisteners: Array<() => void> = [];
    void onDownloadEvent(() => {
      setDownloads(readDownloads());
    }).then((fn) => unlisteners.push(fn));

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void ipcCloseFloatingPopup();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlisteners.forEach((fn) => fn());
    };
  }, []);

  if (kind === "menu") {
    return (
      <div className="h-screen w-screen overflow-hidden bg-card border border-border p-1.5 flex flex-col">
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
          className="mt-1 flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-left hover:bg-surface-recessed transition-colors cursor-pointer"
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
    <div className="h-screen w-screen overflow-hidden bg-card border border-border flex flex-col">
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
          className="flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-recessed transition-colors cursor-pointer"
          title="Mở thư mục tải xuống"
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
        <div className="flex-1 overflow-y-auto divide-y divide-border-soft">
          {downloads.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-surface-recessed/60 transition-colors"
            >
              <FileDown
                className={cn(
                  "h-4 w-4 shrink-0",
                  item.status === "started"
                    ? "text-primary animate-pulse"
                    : item.status === "failed"
                      ? "text-destructive"
                      : "text-muted-foreground"
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-foreground">
                  {item.fileName}
                </p>
                <p className="text-[10.5px] text-muted-foreground">
                  {item.status === "started"
                    ? "Đang tải..."
                    : item.status === "failed"
                      ? "Thất bại"
                      : "Hoàn tất"}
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
                    className="rounded-[5px] px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary-soft transition-colors cursor-pointer"
                  >
                    Mở
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void ipcRevealPath(item.path!);
                      void ipcCloseFloatingPopup();
                    }}
                    className="rounded-[5px] p-1 text-muted-foreground hover:text-foreground hover:bg-surface-recessed transition-colors cursor-pointer"
                    title="Hiện trong thư mục"
                  >
                    <FolderOpen className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          void emit("popup-action", { type: "open-downloads" });
          void ipcCloseFloatingPopup();
        }}
        className="w-full shrink-0 border-t border-border-soft px-3.5 py-2 text-center text-[11.5px] font-medium text-primary hover:bg-surface-recessed/60 transition-colors cursor-pointer"
      >
        Xem toàn bộ tải xuống →
      </button>
    </div>
  );
}
