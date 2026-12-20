import React from "react";
import { Loader2, ExternalLink } from "lucide-react";
import { Toaster, toast } from "sonner";
import { AdaptiveRail } from "@/app/AdaptiveRail";
import { FloatingPopup } from "@/app/FloatingPopup";
import { TitleBar } from "@/app/TitleBar";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLockScreen } from "@/features/auth/AppLockScreen";
import { NewTabView } from "@/features/browser/NewTabView";
import { CatalogView } from "@/features/catalog/CatalogView";
import { CommandPalette } from "@/features/command-palette/CommandPalette";
import { ContactsView } from "@/features/contacts/ContactsView";
import { DownloadsView } from "@/features/downloads/DownloadsView";
import { LoginHubView } from "@/features/auth/LoginHubView";
import { HomeDashboard } from "@/features/launcher/HomeDashboard";
import {
  FirstRunOnboarding,
  ONBOARDING_STORAGE_KEY,
} from "@/features/onboarding/FirstRunOnboarding";
import {
  HomeSpotlightTour,
  HOME_TOUR_STORAGE_KEY,
} from "@/features/onboarding/HomeSpotlightTour";
import { CustomLinkDialog } from "@/features/personalize/CustomLinkDialog";
import { PersonalizeView } from "@/features/personalize/PersonalizeView";
import { SettingsView } from "@/features/settings/SettingsView";
import { LogoSplash } from "@/features/splash/LogoSplash";
import { UpdateGateScreen } from "@/features/update/UpdateGateScreen";
import {
  ipcGetAppLockStatus,
  ipcOpenDownloadedFile,
  ipcOpenFloatingPopup,
  ipcSetOverlayHidden,
  ipcUpdateLayoutInsets,
  isTauri,
  onAuthStatus,
  onDownloadEvent,
  onOpenUrlNewTab,
  onShellShortcut,
  onTabMeta,
  type AppLockStatus,
} from "@/lib/tauriApi";
import { flushPendingSave, useAppStore } from "@/store/useAppStore";
import { checkForAppUpdate, type UpdateInfo } from "@/lib/updater";

function AppContent() {
  const {
    initialized,
    config,
    route,
    tabs,
    activeTabId,
    commandOpen,
    customLinkModal,
    topAutoHidden,
    zenMode,
    init,
    applyTabMeta,
    applyAuthStatus,
    setCommandOpen,
    setRoute,
    closeTab,
    tabReload,
    toggleRailCollapsed,
    toggleTopAutoHidden,
    toggleZenMode,
    setZenMode,
    openActiveExternal,
  } = useAppStore();

  const [lockStatus, setLockStatus] = React.useState<AppLockStatus | null>(null);
  const [mandatoryUpdate, setMandatoryUpdate] = React.useState<UpdateInfo | null>(null);
  const [showOnboarding, setShowOnboarding] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const [showHomeTour, setShowHomeTour] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(HOME_TOUR_STORAGE_KEY) !== "1";
    } catch {
      return false;
    }
  });

  // Initialize config & App Lock status from Rust, plus post-update toast & mandatory update check
  React.useEffect(() => {
    void init();
    void ipcGetAppLockStatus().then(setLockStatus);
    void import("@/lib/tauriApi")
      .then((m) => m.ipcGetAppInfo())
      .then((info) => {
        if (!info.version || info.version.endsWith("-web")) return;
        const key = "oneueh_last_seen_version";
        const prev = localStorage.getItem(key);
        localStorage.setItem(key, info.version);
        if (prev && prev !== info.version) {
          toast.success(`Đã cập nhật thành công lên OneUEH v${info.version}!`, {
            duration: 6000,
          });
        }
      })
      .catch(() => {});
    if (!isTauri()) return;
    const t = window.setTimeout(() => {
      void checkForAppUpdate()
        .then((res) => {
          if (res.hasUpdate) {
            setMandatoryUpdate(res);
          }
        })
        .catch(() => {
          // ignore offline / rate-limit errors silently on startup
        });
    }, 1800);
    return () => window.clearTimeout(t);
  }, [init]);

  const isLocked = !!lockStatus && lockStatus.enabled && !lockStatus.unlocked;

  // Apply light/dark/system theme class
  React.useEffect(() => {
    const theme = config.preferences.theme;
    const root = document.documentElement;
    const apply = (dark: boolean) => root.classList.toggle("dark", dark);

    if (theme === "dark") {
      apply(true);
      return;
    }
    if (theme === "light") {
      apply(false);
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    apply(mq.matches);
    const handler = (e: MediaQueryListEvent) => apply(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [config.preferences.theme]);

  // Subscribe to Rust events (tab metadata, downloads, focused shortcuts)
  React.useEffect(() => {
    const unlisteners: Array<() => void> = [];

    void onTabMeta((ev) => applyTabMeta(ev)).then((fn) => unlisteners.push(fn));
    void onAuthStatus((ev) => applyAuthStatus(ev)).then((fn) => unlisteners.push(fn));
    void onOpenUrlNewTab((ev) => {
      if (ev?.url) void useAppStore.getState().openUrlInNewTab(ev.url);
    }).then((fn) => unlisteners.push(fn));

    if (isTauri()) {
      void import("@tauri-apps/api/event").then(({ listen }) =>
        listen<{ type: string; enabled?: boolean }>("popup-action", (ev) => {
          const payload = ev.payload;
          if (payload.type === "open-downloads") {
            useAppStore.getState().setRoute("downloads");
          } else if (payload.type === "toggle-adblock") {
            const next = !!payload.enabled;
            useAppStore.getState().updatePreferences({ adBlockEnabled: next });
            toast.success(
              next
                ? "Đã bật AdGuard AdBlocker (áp dụng khi mở lại app)."
                : "Đã tắt AdGuard AdBlocker (áp dụng khi mở lại app)."
            );
          }
        }).then((fn) => unlisteners.push(fn))
      );
    }

    void onDownloadEvent((ev) => {
      useAppStore.getState().recordDownloadEvent(ev);
      if (isTauri()) {
        void import("@tauri-apps/api/event").then(({ emit }) =>
          emit("downloads-updated")
        );
      }
      const showToast = useAppStore.getState().config.preferences.showDownloadToast ?? true;
      if (ev.status === "started") {
        if (isTauri()) {
          const btn = document.querySelector<HTMLElement>('[data-tour="titlebar-downloads"]');
          if (btn) {
            const rect = btn.getBoundingClientRect();
            void ipcOpenFloatingPopup("downloads", rect.right, rect.bottom, 320, 340, false);
          }
        } else {
          useAppStore.getState().setDownloadMenuOpen(true);
        }
        if (showToast) {
          toast.info(`Đang tải xuống: ${ev.fileName}`, {
            action: {
              label: "Xem",
              onClick: () => useAppStore.getState().setRoute("downloads"),
            },
          });
        }
      } else if (showToast && ev.status === "finished") {
        toast.success(`Đã tải xong: ${ev.fileName}`, {
          action: ev.path
            ? {
                label: "Mở tệp",
                onClick: () => void ipcOpenDownloadedFile(ev.path!),
              }
            : {
                label: "Xem tải xuống",
                onClick: () => useAppStore.getState().setRoute("downloads"),
              },
        });
      } else if (showToast) {
        toast.error(`Tải thất bại: ${ev.fileName}`);
      }
    }).then((fn) => unlisteners.push(fn));

    const handleAction = (action: string) => {
      if (isLocked) return;
      const s = useAppStore.getState();
      switch (action) {
        case "command-palette":
          s.setCommandOpen(!s.commandOpen);
          break;
        case "new-home":
          void s.openNewBrowserTab();
          break;
        case "close-tab":
          if (s.route === "tab" && s.activeTabId) void s.closeTab(s.activeTabId);
          break;
        case "open-settings":
          s.setRoute("settings");
          break;
        case "toggle-rail":
          s.toggleRailCollapsed();
          break;
        case "toggle-top":
          s.toggleTopAutoHidden();
          break;
        case "reload-tab":
          if (s.route === "tab") s.tabReload();
          break;
        case "toggle-zen":
          if (s.route === "tab") s.toggleZenMode();
          break;
      }
    };

    void onShellShortcut(handleAction).then((fn) => unlisteners.push(fn));

    // Also handle keyboard shortcuts directly inside shell webview (for browser preview & shell focus)
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLocked) return;
      if (e.key === "Escape" && useAppStore.getState().zenMode) {
        setZenMode(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "t") {
        e.preventDefault();
        void useAppStore.getState().openNewBrowserTab();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r") {
        e.preventDefault();
        if (route === "tab") tabReload();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (route === "tab" && activeTabId) void closeTab(activeTabId);
      } else if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        setRoute("settings");
      } else if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        toggleRailCollapsed();
      } else if (e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        toggleTopAutoHidden();
      } else if (e.key === "F11" && route === "tab") {
        e.preventDefault();
        toggleZenMode();
      } else if (e.key === "F5" && route === "tab") {
        e.preventDefault();
        tabReload();
      }
    };
    const handleBeforeUnload = () => {
      flushPendingSave();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      unlisteners.forEach((fn) => fn());
    };
  }, [
    applyTabMeta,
    applyAuthStatus,
    activeTabId,
    closeTab,
    commandOpen,
    route,
    setCommandOpen,
    setRoute,
    setZenMode,
    tabReload,
    toggleRailCollapsed,
    toggleTopAutoHidden,
    toggleZenMode,
    zenMode,
    isLocked,
  ]);

  const mainRef = React.useRef<HTMLElement | null>(null);
  const activeTab = route === "tab" ? tabs.find((t) => t.id === activeTabId) : null;
  const isNewTabActive = route === "tab" && activeTab?.url === "oneueh://newtab";
  const overlayHidden =
    !lockStatus ||
    isLocked ||
    !!mandatoryUpdate ||
    showOnboarding ||
    route !== "tab" ||
    isNewTabActive ||
    commandOpen ||
    customLinkModal.open;

  // Single source of truth for child WebView2 visibility (prevents ghost webviews over Home/modals)
  React.useEffect(() => {
    void ipcSetOverlayHidden(overlayHidden);
  }, [overlayHidden]);

  // Measure actual <main> bounding box and keep child WebView2 pixel-locked across rail collapse,
  // drawer toggles, compactRail changes, window maximize/resize, and Windows DPI scaling.
  // Dedup happens inside ipcUpdateLayoutInsets so zero redundant SetBounds calls ever occur.
  React.useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    let rafId: number | null = null;
    const pushBounds = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      void ipcUpdateLayoutInsets({
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        right: 0,
        bottom: 0,
      });
    };
    pushBounds();
    const ro = new ResizeObserver(() => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(pushBounds);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [
    zenMode,
    route,
    topAutoHidden,
    isLocked,
    config.preferences.railExpanded,
    config.preferences.compactRail,
  ]);

  if (!lockStatus) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (mandatoryUpdate) {
    return (
      <TooltipProvider delayDuration={260}>
        <UpdateGateScreen update={mandatoryUpdate} />
        <Toaster position="bottom-right" closeButton />
      </TooltipProvider>
    );
  }

  if (isLocked) {
    return (
      <TooltipProvider delayDuration={260}>
        <AppLockScreen
          initialCooldownSecs={lockStatus?.cooldownSecs ?? 0}
          onUnlocked={(status) => setLockStatus(status)}
        />
        <Toaster position="bottom-right" closeButton />
      </TooltipProvider>
    );
  }

  if (showOnboarding) {
    return (
      <TooltipProvider delayDuration={260}>
        <FirstRunOnboarding
          onFinish={(target) => {
            setShowOnboarding(false);
            if (target === "home") {
              setRoute("home");
            } else {
              void useAppStore.getState().startLoginFlow(target);
            }
          }}
        />
        <Toaster position="bottom-right" closeButton />
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={260}>
      <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
        <AdaptiveRail />

        <div className="flex flex-1 min-w-0 flex-col h-full overflow-hidden">
          <TitleBar />

          <div className="flex flex-1 min-h-0 overflow-hidden relative">
            <main ref={mainRef} className="flex-1 min-w-0 h-full overflow-hidden relative bg-background">
            {!initialized ? (
              <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                Đang khởi tạo OneUEH...
              </div>
            ) : route === "home" ? (
              <HomeDashboard />
            ) : route === "catalog" ? (
              <CatalogView />
            ) : route === "contacts" ? (
              <ContactsView />
            ) : route === "downloads" ? (
              <DownloadsView />
            ) : route === "login" ? (
              <LoginHubView />
            ) : route === "personalize" ? (
              <PersonalizeView />
            ) : route === "settings" ? (
              <SettingsView />
            ) : isNewTabActive && activeTab ? (
              <NewTabView tabId={activeTab.id} />
            ) : (
              /* Tab backdrop visible behind/while child WebView2 mounts (or in web preview) */
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                {activeTab ? (
                  <>
                    {activeTab.loading ? (
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    ) : (
                      <ExternalLink className="h-6 w-6 text-muted-foreground" />
                    )}
                    <div className="space-y-1">
                      <p className="font-sans text-base font-bold text-foreground">
                        {isTauri()
                          ? `Đang mở ${activeTab.title}...`
                          : `Chế độ xem trước web — ${activeTab.title}`}
                      </p>
                      <p className="text-xs font-mono text-muted-foreground">
                        {activeTab.url}
                      </p>
                      {!isTauri() && (
                        <p className="text-xs text-muted-foreground max-w-md pt-1">
                          Trong bản desktop Tauri v2, trang này hiển thị trực tiếp bên trong khung WebView2 dùng chung cookie SSO.
                        </p>
                      )}
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={openActiveExternal}
                      className="mt-2"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Mở bằng trình duyệt ngoài
                    </Button>
                  </>
                ) : null}
              </div>
            )}
            </main>
          </div>
        </div>

        <CommandPalette />
        <CustomLinkDialog />
        {initialized &&
          !showOnboarding &&
          showHomeTour &&
          route === "home" &&
          !commandOpen &&
          !customLinkModal.open && (
            <HomeSpotlightTour onDone={() => setShowHomeTour(false)} />
          )}
        <Toaster position="bottom-right" closeButton />
      </div>
    </TooltipProvider>
  );
}

/** Root: plays the logo splash on every launch (first run included), then hands over to the app. */
export function App() {
  const popupKind = React.useMemo(() => {
    const p = new URLSearchParams(window.location.search).get("popup");
    return p === "downloads" || p === "menu" ? p : null;
  }, []);
  const [splashActive, setSplashActive] = React.useState(!popupKind);
  const handleSplashDone = React.useCallback(() => setSplashActive(false), []);
  if (popupKind) {
    return <FloatingPopup kind={popupKind} />;
  }
  return (
    <>
      <AppContent />
      {splashActive && <LogoSplash onDone={handleSplashDone} />}
    </>
  );
}

export default App;
