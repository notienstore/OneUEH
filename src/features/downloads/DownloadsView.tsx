import React from "react";
import { open as dialogOpen } from "@tauri-apps/plugin-dialog";
import { FileDown, FolderOpen, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeroHeader } from "@/components/ui/PageHeroHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  ipcGetDefaultDownloadDir,
  ipcOpenDownloadedFile,
  ipcOpenDownloadFolder,
  ipcRevealPath,
  isTauri,
} from "@/lib/tauriApi";
import { getHostname } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

function formatSize(bytes?: number): string | null {
  if (bytes === undefined || bytes === null || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

export function DownloadsView() {
  const {
    config,
    downloads,
    setRoute,
    updatePreferences,
    removeDownload,
    clearDownloadHistory,
  } = useAppStore();

  const [defaultDir, setDefaultDir] = React.useState("");

  React.useEffect(() => {
    void ipcGetDefaultDownloadDir().then(setDefaultDir);
  }, []);

  const currentDir = config.preferences.downloadDir?.trim() || defaultDir || "Downloads";

  const handlePickFolder = async () => {
    if (!isTauri()) {
      toast.info("Tính năng chọn thư mục hoạt động trên bản desktop Windows.");
      return;
    }
    try {
      const selected = await dialogOpen({
        directory: true,
        multiple: false,
        defaultPath: currentDir || undefined,
      });
      if (!selected || Array.isArray(selected)) return;
      updatePreferences({ downloadDir: selected });
      toast.success("Đã đổi thư mục lưu tệp tải xuống");
    } catch (err) {
      toast.error(`Không thể chọn thư mục: ${String(err)}`);
    }
  };

  return (
    <div className="h-full overflow-y-auto custom-scrollbar">
      <div className="mx-auto max-w-2xl px-6 pb-12 pt-4 space-y-8">
        <PageHeroHeader
          title="Tải xuống"
          breadcrumbs={[
            { label: "Trang chủ", onClick: () => setRoute("home") },
            { label: "Tải xuống" },
          ]}
          onHomeClick={() => setRoute("home")}
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => void ipcOpenDownloadFolder().catch((e) => toast.error(String(e)))}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Mở thư mục
          </Button>
          {downloads.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-destructive"
              onClick={clearDownloadHistory}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa lịch sử
            </Button>
          )}
        </PageHeroHeader>

        {/* Group 1: Recent downloads history */}
        <section className="space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            Tệp gần đây {downloads.length > 0 ? `(${downloads.length})` : ""}
          </h2>
          <Card className="divide-y divide-border-soft px-5">
            {downloads.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
                <FileDown className="h-6 w-6 text-muted-foreground/45" />
                <p className="text-[13px] font-medium text-foreground">Chưa có tệp tải xuống</p>
                <p className="text-[11.5px] text-muted-foreground">
                  Mọi tệp bạn tải trong các tab web sẽ tự động ghi nhận tại đây.
                </p>
              </div>
            ) : (
              downloads.map((item) => {
                const size = formatSize(item.sizeBytes);
                const when = formatDateTime(item.updatedAt);
                const host = item.url ? getHostname(item.url) : "";
                return (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <FileDown
                        className={`h-4 w-4 shrink-0 ${
                          item.status === "started"
                            ? "text-foreground animate-pulse"
                            : item.status === "failed"
                              ? "text-destructive"
                              : "text-muted-foreground"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-foreground truncate">
                          {item.fileName}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.status === "started" ? (
                            <span className="text-foreground font-medium">Đang tải xuống…</span>
                          ) : item.status === "failed" ? (
                            <span className="text-destructive font-medium">Tải thất bại</span>
                          ) : (
                            <span className="text-success font-medium">Hoàn tất</span>
                          )}
                          {size ? ` · ${size}` : ""}
                          {host ? ` · ${host}` : ""}
                          {when ? ` · ${when}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.status === "finished" && item.path && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void ipcOpenDownloadedFile(item.path!).catch((e) =>
                                toast.error(String(e))
                              )
                            }
                            className="h-7 px-2 rounded-md text-[11.5px] font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                          >
                            Mở
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void ipcRevealPath(item.path!).catch((e) => toast.error(String(e)))
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                            title="Hiện trong thư mục"
                            aria-label="Hiện trong thư mục"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => removeDownload(item.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 hover:text-foreground hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                        title="Xóa khỏi danh sách"
                        aria-label="Xóa khỏi danh sách"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </Card>
        </section>

        {/* Group 2: Basic download settings */}
        <section className="space-y-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            Cài đặt tải cơ bản
          </h2>
          <Card className="divide-y divide-border-soft px-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-foreground">Thư mục lưu tệp</p>
                <p
                  className="text-[11px] font-mono text-muted-foreground truncate mt-0.5"
                  data-selectable="true"
                >
                  {currentDir}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => void handlePickFolder()}>
                  Đổi thư mục
                </Button>
                {config.preferences.downloadDir?.trim() && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => {
                      updatePreferences({ downloadDir: "" });
                      toast.success("Đã đặt lại thư mục Downloads mặc định");
                    }}
                  >
                    Mặc định
                  </Button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-foreground">Thông báo khi tải</p>
                <p className="text-[11.5px] text-muted-foreground">
                  Hiện góc dưới phải khi bắt đầu và tải xong.
                </p>
              </div>
              <Switch
                checked={config.preferences.showDownloadToast ?? true}
                onCheckedChange={(v) => updatePreferences({ showDownloadToast: v })}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-foreground">Tự mở thư mục khi xong</p>
                <p className="text-[11.5px] text-muted-foreground">
                  Mở Windows Explorer trỏ đến tệp vừa tải.
                </p>
              </div>
              <Switch
                checked={!!config.preferences.autoOpenDownloadFolder}
                onCheckedChange={(v) => updatePreferences({ autoOpenDownloadFolder: v })}
              />
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
