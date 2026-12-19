import React from "react";
import { ArrowRight, Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ipcDownloadAndInstallUpdate, ipcOpenExternal, onUpdateProgress } from "@/lib/tauriApi";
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
      <div className="w-full max-w-[600px] overflow-hidden rounded-[16px] border border-border bg-card shadow-modal grid grid-cols-1 sm:grid-cols-[200px_1fr]">
        {/* Left: Calm mascot column */}
        <div className="flex flex-col items-center justify-center gap-3 bg-surface-recessed/55 dark:bg-surface-elevated/60 border-b sm:border-b-0 sm:border-r border-border-soft px-5 py-6">
          <img
            src="/oneueh-logo.png"
            alt="OneUEH"
            draggable={false}
            className="h-9 w-9 rounded-[9px] object-contain"
          />
          <img
            src="/zeen-mascot.png"
            alt="Linh vật củ cải Zeen của UEH"
            draggable={false}
            className="h-32 w-auto object-contain select-none pointer-events-none"
          />
          <p className="text-[11px] font-medium text-muted-foreground text-center leading-snug">
            Tự mở lại sau khi cài · Giữ nguyên phiên đăng nhập
          </p>
        </div>

        {/* Right: Clean action column */}
        <div className="flex flex-col justify-between p-6 space-y-5">
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C94E16] dark:text-[#F58B55]">
                Cập nhật bắt buộc
              </p>
              <h1 className="font-heading text-[20px] font-bold tracking-tight text-foreground leading-tight">
                Đã có OneUEH mới
              </h1>
              <div className="flex items-center gap-2 pt-0.5 text-[12.5px] font-mono">
                <span className="text-muted-foreground">v{update.currentVersion}</span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                <span className="font-bold text-primary">v{update.latestVersion}</span>
              </div>
            </div>

            <div className="border-t border-border-soft pt-3 space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground">Nội dung bản này</p>
              <p className="text-[12.5px] text-foreground/90 leading-relaxed whitespace-pre-line line-clamp-5">
                {summary}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {busy && statusMsg && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px] font-medium text-primary">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {statusMsg}
                  </span>
                  <span className="font-mono text-[11px]">
                    {stage === "installing" ? "2/2" : "1/2"}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-recessed">
                  <div
                    className={`h-full rounded-full bg-primary transition-all duration-300 ${
                      stage === "installing" ? "w-full" : "w-2/3 animate-pulse"
                    }`}
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="text-[11.5px] font-medium text-destructive leading-snug">
                {errorMsg}
              </p>
            )}

            <div className="space-y-2.5">
              <Button
                className="w-full h-10 text-[13px] font-semibold"
                disabled={busy}
                onClick={() => void handleUpdate()}
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {stage === "installing" ? "Đang cài đặt…" : "Đang tải về…"}
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    Cập nhật ngay
                  </>
                )}
              </Button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => void ipcOpenExternal(update.releaseUrl)}
                  className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  <span>Kiểm tra bản phát hành trên GitHub</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
