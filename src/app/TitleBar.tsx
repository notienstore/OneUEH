import React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  ExternalLink,
  FileDown,
  FolderOpen,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCw,
  Search,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { PortalIcon } from "@/components/PortalIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { resolveAllModules } from "@/catalog/catalogUtils";
import type { LayoutModeOverride } from "@/catalog/types";
import { toast } from "sonner";
import {
  ipcOpenDownloadedFile,
  ipcOpenDownloadFolder,
  ipcRevealPath,
  ipcWindowClose,
  ipcWindowIsMaximized,
  ipcWindowMinimize,
  ipcWindowToggleMaximize,
  onWindowMaximized,
} from "@/lib/tauriApi";
import { cn, getHostname } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

export function TitleBar() {
  const {
    route,
    tabs,
    activeTabId,
    config,
    topAutoHidden,
    zenMode,
    authBannerTabId,
    downloads,
    hasUnreadDownload,
    setRoute,
    openNewBrowserTab,
    navigateTab,
    activateTab,
    closeTab,
    tabBack,
    tabForward,
    tabReload,
    adjustActiveZoom,
    setActiveZoom,
    openActiveExternal,
    setCommandOpen,
    toggleZenMode,
    setModuleLayoutMode,
  } = useAppStore();

  const [maximized, setMaximized] = React.useState(false);
  const [urlEditing, setUrlEditing] = React.useState(false);
  const [urlDraft, setUrlDraft] = React.useState("");
  const urlInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    void ipcWindowIsMaximized().then(setMaximized);
    let unlisten: (() => void) | undefined;
    void onWindowMaximized(setMaximized).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  if (zenMode) {
    return (
      <div className="fixed top-2.5 right-3 z-50 flex items-center gap-1.5 rounded-full bg-surface border border-border px-2 py-1 shadow-modal">
        <span className="text-[11px] font-medium text-muted-foreground pl-1.5">Tập trung</span>
        <button
          type="button"
          onClick={toggleZenMode}
          className="inline-flex h-6 items-center gap-1 rounded-full bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary-hover transition-colors cursor-pointer"
          title="Thoát chế độ tập trung (F11)"
        >
          <Minimize2 className="h-3 w-3" />
          Thoát
        </button>
      </div>
    );
  }

  const activeTab = route === "tab" ? tabs.find((t) => t.id === activeTabId) : null;
  const activeMod = activeTab
    ? resolveAllModules(config).find((m) => m.id === activeTab.moduleId)
    : null;
  const isNewTab = activeTab?.url === "oneueh://newtab";

  React.useEffect(() => {
    setUrlEditing(false);
    setUrlDraft(activeTab && !isNewTab ? activeTab.url : "");
  }, [activeTab?.id, activeTab?.url, isNewTab]);

  const routeLabel =
    route === "contacts"
      ? "Liên hệ phòng ban UEH"
      : route === "downloads"
        ? "Tải xuống"
        : route === "login"
          ? "Trung tâm Đăng nhập UEH"
          : route === "personalize"
            ? "Cá nhân hóa không gian"
            : route === "settings"
              ? "Cài đặt ứng dụng"
              : "Không gian UEH";
  const activeDownloadCount = downloads.filter((d) => d.status === "started").length;
  const showLoginHint =
    route === "tab" &&
    activeTab &&
    authBannerTabId === activeTab.id &&
    config.auth.autoDetectBanner;

  return (
    <header
      data-tauri-drag-region
      className={cn(
        "relative z-30 flex items-center justify-between select-none shrink-0 transition-all duration-150",
        tabs.length > 0 ? "oneueh-tab-strip" : "border-b border-border bg-surface",
        route === "tab" && topAutoHidden
          ? "h-[6px] overflow-hidden opacity-40 hover:h-[40px] hover:opacity-100"
          : "h-[40px]"
      )}
    >
      {/* Web Router & Open Tabs — starts cleanly at the content edge (right of the rail) */}
      <div
        data-tauri-drag-region
        className={cn(
          "flex items-center gap-1.5 pr-2 min-w-0 flex-1 overflow-hidden h-full",
          tabs.length > 0 ? "pl-3" : "pl-5"
        )}
      >
        {route === "tab" && activeTab ? (
          <div className="inline-flex h-[28px] items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={tabBack}
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground transition-colors cursor-pointer"
              title="Quay lại"
              aria-label="Quay lại"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={tabForward}
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground transition-colors cursor-pointer"
              title="Tiến tới"
              aria-label="Tiến tới"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={tabReload}
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground transition-colors cursor-pointer"
              title="Tải lại (F5)"
              aria-label="Tải lại"
            >
              <RotateCw className={cn("h-3 w-3", activeTab.loading && "animate-spin text-primary")} />
            </button>
          </div>
        ) : tabs.length === 0 ? (
          <div className="flex items-center gap-2 text-[12px] font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary/70 shrink-0" />
            <span className="truncate pointer-events-none">{routeLabel}</span>
            <button
              type="button"
              onClick={() => void openNewBrowserTab()}
              className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-pointer"
              title="Mở tab trình duyệt mới"
              aria-label="Mở tab trình duyệt mới"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Open tabs — attached white folder tab (Chrome style) with concave bottom fillets */}
        {tabs.length > 0 && (
          <div
            data-tauri-drag-region
            className="flex items-end overflow-x-auto scrollbar-hide flex-1 min-w-0 h-full px-2.5"
          >
            {tabs.map((tab, idx) => {
              const isActive = route === "tab" && activeTabId === tab.id;
              const nextIsActive =
                route === "tab" && idx < tabs.length - 1 && activeTabId === tabs[idx + 1].id;
              const showRightDivider = !isActive && !nextIsActive && idx < tabs.length - 1;
              return (
                <div
                  key={tab.id}
                  onClick={() => void activateTab(tab.id)}
                  className={cn(
                    "group relative flex max-w-[208px] min-w-[104px] shrink-0 items-center gap-2 px-3 text-[12px] transition-colors cursor-pointer",
                    isActive
                      ? "oneueh-tab-active h-[34px] text-foreground font-semibold"
                      : "h-[30px] mb-[2px] rounded-[8px] text-muted-foreground font-medium hover:bg-foreground/[0.06] hover:text-foreground"
                  )}
                  title={`${tab.title} — ${tab.url}`}
                >
                  <PortalIcon name={tab.icon} className="h-[15px] w-[15px] shrink-0" />
                  <span className="truncate flex-1">{tab.title}</span>
                  {tab.loading && (
                    <span className="h-1.5 w-1.5 rounded-full bg-ueh-orange animate-pulse shrink-0" />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void closeTab(tab.id);
                    }}
                    className={cn(
                      "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer",
                      isActive
                        ? "text-foreground/60 hover:bg-foreground/[0.08] hover:text-foreground"
                        : "opacity-0 group-hover:opacity-70 hover:!opacity-100 hover:bg-foreground/[0.09]"
                    )}
                    aria-label={`Đóng ${tab.title}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                  {showRightDivider && (
                    <span
                      className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-4 w-px bg-foreground/[0.14] group-hover:opacity-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => void openNewBrowserTab()}
              className="mb-[3px] ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-foreground/70 hover:bg-foreground/[0.08] hover:text-foreground transition-colors cursor-pointer"
              title="Mở tab trình duyệt mới"
              aria-label="Mở tab trình duyệt mới"
            >
              <Plus className="h-4 w-4 stroke-[1.75]" />
            </button>
          </div>
        )}
      </div>

      {/* Right: bare auth hint / domain / quick tools / window controls */}
      <div className="flex items-center gap-0.5 shrink-0 h-full">
        {showLoginHint && (
          <button
            type="button"
            onClick={() => setRoute("login")}
            className="hidden md:inline-flex items-center gap-1.5 px-2 h-6 rounded-[6px] text-[11px] font-semibold text-ueh-orange-text hover:bg-ueh-orange/10 transition-colors cursor-pointer mr-1"
            title="Cổng này đang chuyển hướng về trang đăng nhập UEH — bấm để mở Trung tâm Đăng nhập"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-ueh-orange shrink-0" />
            <span>Cần đăng nhập</span>
          </button>
        )}
        {route === "tab" && activeTab && (
          <>
            {urlEditing ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = urlDraft.trim();
                  setUrlEditing(false);
                  if (val) void navigateTab(activeTab.id, val);
                }}
                className="flex items-center mr-1.5"
              >
                <input
                  ref={urlInputRef}
                  autoFocus
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  onBlur={() => setUrlEditing(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setUrlEditing(false);
                      setUrlDraft(isNewTab ? "" : activeTab.url);
                    }
                  }}
                  placeholder="Nhập URL hoặc tìm kiếm..."
                  className="h-[26px] w-[230px] lg:w-[290px] rounded-[7px] border border-primary bg-surface px-2.5 text-[11.5px] font-mono text-foreground outline-none"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setUrlDraft(isNewTab ? "" : activeTab.url);
                  setUrlEditing(true);
                  window.setTimeout(() => urlInputRef.current?.select(), 0);
                }}
                className="hidden sm:inline-flex h-[26px] max-w-[200px] items-center rounded-[7px] px-2 mr-1 text-[11px] font-mono text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-text truncate"
                title="Bấm để nhập địa chỉ web hoặc tìm kiếm"
              >
                {isNewTab ? "Nhập URL hoặc tìm kiếm..." : getHostname(activeTab.url)}
              </button>
            )}

            {activeMod && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-pointer"
                    title="Bố cục thanh điều hướng cho trang này"
                    aria-label="Bố cục thanh điều hướng"
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Bố cục cho {activeMod.shortTitle}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuRadioGroup
                    value={activeMod.layoutMode}
                    onValueChange={(v) => setModuleLayoutMode(activeMod.id, v as LayoutModeOverride)}
                  >
                    <DropdownMenuRadioItem value="auto">
                      Tự thích ứng ({activeMod.layoutHint})
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="rail">Hiện thanh bên (Rail)</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="top-dock">Thu gọn thanh bên</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="zen">Toàn màn hình (Zen)</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                  <DropdownMenuSeparator />
                  <div className="flex items-center justify-between px-2.5 py-1.5">
                    <span className="text-xs text-muted-foreground">Thu phóng</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => adjustActiveZoom(-0.1)}
                        className="flex h-6 w-6 items-center justify-center rounded-[6px] hover:bg-surface-recessed cursor-pointer"
                        title="Thu nhỏ"
                      >
                        <ZoomOut className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveZoom(1)}
                        className="px-1 text-[11px] font-mono font-semibold hover:text-primary cursor-pointer"
                        title="Đặt lại 100%"
                      >
                        {Math.round(activeTab.zoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustActiveZoom(0.1)}
                        className="flex h-6 w-6 items-center justify-center rounded-[6px] hover:bg-surface-recessed cursor-pointer"
                        title="Phóng to"
                      >
                        <ZoomIn className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={openActiveExternal}
                  className="flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-pointer"
                  aria-label="Mở bằng trình duyệt ngoài"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent variant="white">Mở bằng trình duyệt mặc định</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleZenMode}
                  className="flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-pointer"
                  aria-label="Chế độ tập trung"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent variant="white">Chế độ tập trung (F11)</TooltipContent>
            </Tooltip>
          </>
        )}

        {/* Download manager button — Chrome-style dropdown popover */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                "relative flex h-7 w-7 items-center justify-center rounded-[6px] transition-colors cursor-pointer",
                route === "downloads"
                  ? "bg-primary-soft/80 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06]"
              )}
              title={
                activeDownloadCount > 0
                  ? `Đang tải ${activeDownloadCount} tệp…`
                  : "Tải xuống gần đây"
              }
              aria-label="Tải xuống"
            >
              <Download
                className={cn(
                  "h-3.5 w-3.5",
                  activeDownloadCount > 0 && "text-primary animate-pulse"
                )}
              />
              {(activeDownloadCount > 0 || hasUnreadDownload) && (
                <span
                  className={cn(
                    "absolute top-1 right-1 h-1.5 w-1.5 rounded-full",
                    activeDownloadCount > 0 ? "bg-primary animate-pulse" : "bg-success"
                  )}
                />
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[320px] p-0 overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border-soft">
              <span className="text-[12.5px] font-semibold text-foreground">
                Tải xuống gần đây
              </span>
              <button
                type="button"
                onClick={() => void ipcOpenDownloadFolder().catch((e) => toast.error(String(e)))}
                className="flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-recessed transition-colors cursor-pointer"
                title="Mở thư mục tải xuống"
                aria-label="Mở thư mục tải xuống"
              >
                <FolderOpen className="h-3.5 w-3.5" />
              </button>
            </div>

            {downloads.length === 0 ? (
              <div className="px-4 py-6 text-center text-[11.5px] text-muted-foreground">
                Chưa có tệp tải xuống nào.
              </div>
            ) : (
              <div className="divide-y divide-border-soft max-h-[260px] overflow-y-auto custom-scrollbar">
                {downloads.slice(0, 5).map((item) => {
                  const sizeLabel =
                    item.sizeBytes && item.sizeBytes > 0
                      ? item.sizeBytes < 1024 * 1024
                        ? `${(item.sizeBytes / 1024).toFixed(0)} KB`
                        : `${(item.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                      : null;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-surface-recessed/55 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
                          <p className="text-[12px] font-medium text-foreground truncate">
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
                      </div>
                      {item.status === "finished" && item.path && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void ipcOpenDownloadedFile(item.path!).catch((e) =>
                                toast.error(String(e))
                              )
                            }
                            className="h-6 px-1.5 rounded-[5px] text-[11px] font-medium text-primary hover:bg-primary-soft/70 cursor-pointer"
                          >
                            Mở
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void ipcRevealPath(item.path!).catch((e) => toast.error(String(e)))
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-[5px] text-muted-foreground hover:text-foreground hover:bg-surface-recessed cursor-pointer"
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
              onClick={() => setRoute("downloads")}
              className="w-full border-t border-border-soft px-3.5 py-2 text-center text-[11.5px] font-medium text-primary hover:bg-surface-recessed/60 transition-colors cursor-pointer"
            >
              Xem toàn bộ tải xuống →
            </button>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Bare command trigger — zero nested chip/kbd boxes */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="hidden sm:flex h-6 items-center gap-1.5 rounded-[6px] px-2 text-[11.5px] font-medium text-muted-foreground hover:text-foreground hover:bg-surface-recessed transition-colors cursor-pointer mr-1"
          title="Tìm nhanh (Ctrl+K)"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="font-mono text-[10.5px] opacity-80">Ctrl K</span>
        </button>

        <span className="h-3.5 w-px bg-border/70 mr-0.5" aria-hidden="true" />

        <div className="flex items-center h-full">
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
            onClick={() => void ipcWindowToggleMaximize().then(setMaximized)}
            className="flex h-full w-10 items-center justify-center text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-pointer"
            aria-label={maximized ? "Khôi phục" : "Phóng to"}
          >
            <Square className={cn("h-3 w-3", maximized && "stroke-[2.2]")} />
          </button>
          <button
            type="button"
            onClick={() => void ipcWindowClose(false)}
            className="flex h-full w-10 items-center justify-center text-muted-foreground hover:bg-destructive hover:text-white transition-colors cursor-pointer"
            aria-label="Đóng cửa sổ"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
