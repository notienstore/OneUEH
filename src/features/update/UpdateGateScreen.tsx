import React from "react";
import { ArrowRight, Download, ExternalLink, Loader2, Minus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ipcDownloadAndInstallUpdate,
  ipcOpenExternal,
  ipcWindowClose,
  ipcWindowDrag,
  ipcWindowMinimize,
  isDesktopHost,
  onUpdateProgress,
} from "@/lib/tauriApi";
import type { UpdateInfo } from "@/lib/updater";

export function UpdateGateScreen({ update }: { update: UpdateInfo }) {
  const [busy, setBusy] = React.useState(false);
  const [stage, setStage] = React.useState<"idle" | "downloading" | "installing">("idle");
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    let unlisten: (() => void) | undefined;
    void onUpdateProgress((ev) => {
      if (ev.stage === "error") {
        setErrorMsg(ev.message);
        setStatusMsg(null);
        setStage("idle");
        setBusy(false);
      } else {
        setStage(ev.stage === "installing" ? "installing" : "downloading");
        setStatusMsg(ev.message);
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  const handleUpdate = async () => {
    setErrorMsg(null);
    if (!update.downloadUrl) {
      await ipcOpenExternal(update.releaseUrl);
      return;
    }
    setBusy(true);
    setStage("downloading");
    setStatusMsg(`Đang tải OneUEH v${update.latestVersion}…`);
    try {
      await ipcDownloadAndInstallUpdate(update.latestVersion, update.downloadUrl);
    } catch (err) {
      setErrorMsg(String(err));
      setStatusMsg(null);
      setStage("idle");
      setBusy(false);
    }
  };

  const summary =
    update.notes.trim() || "Cải thiện hiệu năng, sửa lỗi và nâng cấp trải nghiệm OneUEH.";

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-background p-6 select-none">
      {isDesktopHost() && (
        <div
          onMouseDown={(e) => {
            if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
              void ipcWindowDrag();
            }
          }}
          className="fixed top-0 left-0 right-0 flex h-[38px] items-center justify-end z-10"
        >
          <button
            type="button"
            onClick={() => void ipcWindowMinimize()}
            className="flex h-full w-10 items-center justify-center text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-pointer"
            aria-label="Thu nhỏ"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void ipcWindowClose(true)}
            className="flex h-full w-10 items-center justify-center text-muted-foreground hover:bg-destructive hover:text-destructive-foreground transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="w-full max-w-[620px] overflow-hidden rounded-xl border border-border bg-card shadow-modal grid grid-cols-1 sm:grid-cols-[208px_1fr]">
        {/* Left: Calm mascot column */}
        <div className="flex flex-col items-center justify-center gap-3 bg-surface-recessed border-b sm:border-b-0 sm:border-r border-border px-5 py-7">
          <img
            src="/oneueh-logo.png"
            alt="OneUEH"
            draggable={false}
            className={`h-10 w-10 rounded-[10px] object-cover ring-1 ring-border shadow-sm transition-transform duration-150 ${
              busy ? "animate-pulse scale-105" : ""
            }`}
          />
          <img
            src="/zeen-mascot.png"
            alt="Linh vật củ cải Zeen của UEH"
            draggable={false}
            className="h-32 w-auto object-contain select-none pointer-events-none"
          />
          <div className="text-[11px] font-medium text-muted-foreground text-center leading-relaxed space-y-0.5 text-balance">
            <p>Tự mở lại sau khi cài</p>
            <p>Giữ nguyên phiên đăng nhập</p>
          </div>
        </div>

        {/* Right: Clean action column */}
        <div className="flex flex-col justify-between p-6 space-y-5">
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.03em] text-ueh-gold-text">
                Cập nhật bắt buộc
              </p>
              <h1 className="font-sans text-[20px] font-bold tracking-tight text-primary-text leading-tight">
                Đã có OneUEH mới
              </h1>
              <div className="flex items-center gap-2 pt-0.5 text-[12px] font-mono tabular-nums">
                <span className="text-muted-foreground">
                  v{update.currentVersion}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/70" />
                <span className="font-bold text-ueh-gold-text">
                  v{update.latestVersion}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-border-soft bg-surface-recessed px-3.5 py-2.5 space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground">
                Nội dung bản này
              </p>
              <p className="text-[12.5px] text-foreground/90 leading-relaxed whitespace-pre-line line-clamp-5">
                {summary}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {errorMsg && (
              <div className="rounded-md border border-destructive/25 bg-destructive-soft px-3 py-2 text-[11.5px] font-medium text-destructive-text leading-snug">
                {errorMsg}
              </div>
            )}

            {busy ? (
              <div className="rounded-lg border border-primary/20 bg-primary-soft px-4 py-3.5 text-center space-y-1">
                <div className="flex items-center justify-center gap-2 text-[12.5px] font-semibold text-primary-text leading-snug">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  <span className="whitespace-nowrap">
                    {stage === "installing"
                      ? `Đang cài đặt OneUEH v${update.latestVersion}…`
                      : statusMsg || `Đang tải OneUEH v${update.latestVersion}…`}
                  </span>
                </div>
                <p className="text-[11.5px] text-muted-foreground leading-snug text-balance">
                  {stage === "installing"
                    ? "Vui lòng chờ, app sẽ tự mở lại."
                    : "Tải xong app sẽ tự cài đặt và mở lại."}
                </p>
              </div>
            ) : (
              <Button
                className="w-full h-10 text-[13px] font-semibold"
                onClick={() => void handleUpdate()}
              >
                <Download className="h-4 w-4" />
                Cập nhật ngay
              </Button>
            )}

            <div className="text-center">
              <button
                type="button"
                onClick={() => void ipcOpenExternal(update.releaseUrl)}
                className="inline-flex items-center gap-1.5 rounded-md border border-transparent px-2.5 py-1 text-[11.5px] font-medium text-muted-foreground hover:bg-surface-recessed hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                <span>Kiểm tra bản phát hành trên GitHub</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
