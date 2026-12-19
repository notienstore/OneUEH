import React from "react";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ipcDownloadAndInstallUpdate, ipcOpenExternal, onUpdateProgress } from "@/lib/tauriApi";
import type { UpdateInfo } from "@/lib/updater";

export function UpdateGateScreen({ update }: { update: UpdateInfo }) {
  const [busy, setBusy] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    let unlisten: (() => void) | undefined;
    void onUpdateProgress((ev) => {
      if (ev.stage === "error") {
        setErrorMsg(ev.message);
        setStatusMsg(null);
        setBusy(false);
      } else {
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
    setStatusMsg(`Đang tải OneUEH v${update.latestVersion}...`);
    try {
      await ipcDownloadAndInstallUpdate(update.latestVersion, update.downloadUrl);
    } catch (err) {
      setErrorMsg(String(err));
      setStatusMsg(null);
      setBusy(false);
    }
  };

  const summary =
    update.notes.trim() || "Cải thiện hiệu năng, sửa lỗi và nâng cấp trải nghiệm OneUEH.";

  return (
    <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-background px-6 py-10 select-none">
      <div className="w-full max-w-md rounded-[18px] border border-border bg-card p-7 shadow-modal text-center space-y-5">
        {/* App logo */}
        <div className="flex items-center justify-center gap-2.5">
          <img
            src="/oneueh-logo.png"
            alt="OneUEH"
            draggable={false}
            className="h-9 w-9 rounded-[9px] object-contain"
          />
          <span className="font-heading text-[18px] font-bold tracking-tight text-foreground">
            OneUEH
          </span>
        </div>

        {/* Official UEH radish mascot Zeen */}
        <div className="flex justify-center">
          <img
            src="/zeen-mascot.png"
            alt="Linh vật củ cải Zeen của UEH"
            draggable={false}
            className="h-36 w-auto object-contain select-none pointer-events-none"
          />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-heading text-[19px] font-bold tracking-tight text-foreground">
            Đã có phiên bản mới
          </h1>
          <p className="text-[12.5px] text-muted-foreground">
            v{update.currentVersion} →{" "}
            <strong className="font-mono font-semibold text-primary">
              v{update.latestVersion}
            </strong>{" "}
            · Vui lòng cập nhật để tiếp tục sử dụng.
          </p>
        </div>

        {/* Concise update summary */}
        <div className="rounded-[10px] border border-border-soft bg-surface-recessed/60 px-4 py-3 text-left">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
            Tóm tắt cập nhật
          </p>
          <p className="text-[12px] text-foreground/90 leading-relaxed whitespace-pre-line line-clamp-4">
            {summary}
          </p>
        </div>

        {statusMsg && (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2 text-[12px] font-medium text-primary">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{statusMsg}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-recessed">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-primary" />
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="text-[11.5px] font-medium text-destructive leading-snug">
            {errorMsg}
          </p>
        )}

        <div className="space-y-2.5 pt-1">
          <Button
            className="w-full h-10 text-[13.5px] font-semibold"
            disabled={busy}
            onClick={() => void handleUpdate()}
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang cập nhật…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Cập nhật ngay
              </>
            )}
          </Button>

          <button
            type="button"
            onClick={() => void ipcOpenExternal(update.releaseUrl)}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <span>Kiểm tra bản phát hành trên GitHub</span>
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
