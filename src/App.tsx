import React from "react";
import { MotionConfig, motion } from "framer-motion";
import { Loader2, ExternalLink } from "lucide-react";
import { Toaster, toast } from "sonner";
import { AdaptiveRail } from "@/app/AdaptiveRail";
import { TitleBar } from "@/app/TitleBar";
import { getPinnedIds, resolveAllModules } from "@/catalog/catalogUtils";
import type { LayoutModeOverride } from "@/catalog/types";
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
  ipcGetAppInfo,
  ipcGetAppLockStatus,
  ipcOpenDownloadedFile,
  ipcSetFullscreenShell,
  ipcSetOverlayHidden,
  ipcSyncShellState,
  isDesktopHost,
  onAuthStatus,
  onDownloadEvent,
  onOpenUrlNewTab,
  onShellAction,
  onShellShortcut,
  onTabMeta,
  type AppLockStatus,
} from "@/lib/tauriApi";
import { flushPendingSave, useAppStore, type ShellRoute } from "@/store/useAppStore";
import { checkForAppUpdate, type UpdateInfo } from "@/lib/updater";

const THEME_CYCLE = ["light", "dark", "system"] as const;
const RAIL_EXPANDED_LABELS: Record<string, string> = {
  dsa: "Chăm sóc SV (DSA)",
  youth: "Đoàn – Hội UEH",
};

function getRouteLabel(route: ShellRoute): string {
  switch (route) {
    case "catalog":
      return "Ngăn danh mục UEH";
    case "contacts":
      return "Liên hệ phòng ban UEH";
    case "downloads":
      return "Tải xuống";
    case "login":
      return "Trung tâm Đăng nhập UEH";
    case "personalize":
      return "Cá nhân hóa không gian";
    case "settings":
      return "Cài đặt ứng dụng";
    default:
      return "Không gian UEH";
  }
}

function AppContent({ splashActive }: { splashActive: boolean }) {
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
    authState,
    downloads,
    hasUnreadDownload,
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

  const isEmbedded = React.useMemo(() => {
    if (!isDesktopHost()) return false;
    return new URLSearchParams(window.location.search).get("embedded") === "1";
  }, []);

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

  // Initialize config & App Lock status from desktop host, plus post-update toast & mandatory update check
  React.useEffect(() => {
    void init();
    void ipcGetAppLockStatus().then(setLockStatus);
    void ipcGetAppInfo()
      .then((info) => {
        if (!info.version || info.version.endsWith("-web")) return;
        const key = "oneueh_last_seen_version";
        const prev = localStorage.getItem(key);
        localStorage.setItem(key, info.version);
        if (prev && prev !== info.version) {
          toast.success(`Đã cập nhật lên OneUEH v${info.version}!`, {
            duration: 6000,
          });
        }
      })
      .catch(() => {});
    if (!isDesktopHost()) return;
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
  const fullscreenShell =
    splashActive || !lockStatus || isLocked || !!mandatoryUpdate || showOnboarding;

  const [shellChromeSettled, setShellChromeSettled] = React.useState(!isEmbedded);

  React.useEffect(() => {
    if (!isEmbedded) {
      setShellChromeSettled(true);
      return;
    }
    if (fullscreenShell) {
      setShellChromeSettled(false);
    }
    let cancelled = false;
    void ipcSetFullscreenShell(fullscreenShell).then(() => {
      if (!cancelled && !fullscreenShell) {
        window.requestAnimationFrame(() => {
          if (!cancelled) setShellChromeSettled(true);
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isEmbedded, fullscreenShell]);

  const tourRunning =
    initialized &&
    !fullscreenShell &&
    shellChromeSettled &&
    showHomeTour &&
    route === "home" &&
    !commandOpen &&
    !customLinkModal.open;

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

  // Push resolved shell state to native WPF chrome (Left Rail, Tab Strip, Popups)
  React.useEffect(() => {
    if (!isEmbedded || !initialized) return;
    const allModules = resolveAllModules(config);
    const pinnedIds = getPinnedIds(config);
    const pinnedModules = pinnedIds
      .map((id) => allModules.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => !!m && !m.hidden)
      .map((mod) => ({
        id: mod.id,
        title: mod.title,
        shortTitle: mod.shortTitle,
        expandedLabel: RAIL_EXPANDED_LABELS[mod.id] ?? mod.title,
        icon: mod.icon,
        isActive: route === "tab" && tabs.some((t) => t.id === activeTabId && t.moduleId === mod.id),
        isOpen: tabs.some((t) => t.moduleId === mod.id),
      }));

    const anySignedIn =
      authState.ueh === "signed-in" ||
      authState.google === "signed-in" ||
      authState.microsoft === "signed-in";
    const needsLogin = authState.ueh === "needs-login" && !anySignedIn;
    const authTitle =
      config.auth.accountLabel?.trim() || (anySignedIn ? "Tài khoản UEH" : "Đăng nhập UEH");
    const authStatusText = anySignedIn
      ? "Đã nhận diện phiên"
      : needsLogin
        ? "Cần đăng nhập lại"
        : "UEH · SSO · Teams";

    const activeTabObj = route === "tab" ? tabs.find((t) => t.id === activeTabId) : null;
    const activeModObj = activeTabObj
      ? allModules.find((m) => m.id === activeTabObj.moduleId)
      : null;

    void ipcSyncShellState({
      route,
      routeLabel: getRouteLabel(route),
      activeTabId,
      theme: config.preferences.theme,
      railExpanded: config.preferences.railExpanded ?? true,
      compactRail: !!config.preferences.compactRail,
      zenMode,
      topAutoHidden,
      adBlockEnabled: config.preferences.adBlockEnabled ?? true,
      authTitle,
      authStatusText,
      anySignedIn,
      needsLogin,
      hasUnreadDownload,
      pinnedModules,
      tabs: tabs.map((t) => ({
        id: t.id,
        moduleId: t.moduleId,
        title: t.title,
        url: t.url,
        icon: t.icon,
        loading: t.loading,
        zoom: t.zoom,
        isBrowser: !!t.isBrowser,
      })),
      activeModule: activeModObj
        ? {
            id: activeModObj.id,
            shortTitle: activeModObj.shortTitle,
            layoutHint: activeModObj.layoutHint,
            layoutMode: activeModObj.layoutMode,
          }
        : null,
      downloads: downloads.slice(0, 8).map((d) => ({
        id: d.id,
        fileName: d.fileName,
        url: d.url,
        path: d.path ?? null,
        status: d.status,
        sizeBytes: d.sizeBytes ?? null,
      })),
    });
  }, [
    isEmbedded,
    initialized,
    config,
    route,
    tabs,
    activeTabId,
    authState,
    downloads,
    hasUnreadDownload,
    zenMode,
    topAutoHidden,
  ]);

  // Subscribe to desktop host events (tab metadata, downloads, shortcuts, native chrome actions)
  React.useEffect(() => {
    const unlisteners: Array<() => void> = [];

    void onTabMeta((ev) => applyTabMeta(ev)).then((fn) => unlisteners.push(fn));
    void onAuthStatus((ev) => applyAuthStatus(ev)).then((fn) => unlisteners.push(fn));
    void onOpenUrlNewTab((ev) => {
      if (ev?.url) void useAppStore.getState().openUrlInNewTab(ev.url);
    }).then((fn) => unlisteners.push(fn));

    void onShellAction((act) => {
      if (isLocked) return;
      const s = useAppStore.getState();
      switch (act.type) {
        case "set-route":
          if (act.route) s.setRoute(act.route as Exclude<ShellRoute, "tab">);
          break;
        case "toggle-catalog":
          s.toggleCatalog();
          break;
        case "open-module": {
          if (!act.id) break;
          const mod = resolveAllModules(s.config).find((m) => m.id === act.id);
          if (mod) void s.openModule(mod);
          break;
        }
        case "open-new-tab":
          void s.openNewBrowserTab();
          break;
        case "open-url-new-tab":
          if (act.url) void s.openUrlInNewTab(act.url);
          break;
        case "navigate-tab":
          if (act.tabId && act.url) void s.navigateTab(act.tabId, act.url);
          break;
        case "activate-tab":
          if (act.tabId) void s.activateTab(act.tabId);
          break;
        case "close-tab":
          if (act.tabId) void s.closeTab(act.tabId);
          break;
        case "close-other-tabs": {
          if (!act.tabId) break;
          const keepId = act.tabId;
          const toClose = s.tabs.filter((t) => t.id !== keepId).map((t) => t.id);
          void (async () => {
            for (const id of toClose) {
              await useAppStore.getState().closeTab(id);
            }
            await useAppStore.getState().activateTab(keepId);
          })();
          break;
        }
        case "close-tabs-right": {
          if (!act.tabId) break;
          const idx = s.tabs.findIndex((t) => t.id === act.tabId);
          if (idx < 0) break;
          const toClose = s.tabs.slice(idx + 1).map((t) => t.id);
          void (async () => {
            for (const id of toClose) {
              await useAppStore.getState().closeTab(id);
            }
          })();
          break;
        }
        case "copied-url":
          toast.success("Đã sao chép địa chỉ liên kết");
          break;
        case "reorder-tabs":
          if (act.fromId && act.toId) s.reorderTabs(act.fromId, act.toId);
          break;
        case "tab-back":
          s.tabBack();
          break;
        case "tab-forward":
          s.tabForward();
          break;
        case "tab-reload":
          s.tabReload();
          break;
        case "open-custom-link":
          s.openCustomLinkModal(null);
          break;
        case "cycle-theme": {
          const cur = s.config.preferences.theme;
          const next = THEME_CYCLE[(THEME_CYCLE.indexOf(cur) + 1) % THEME_CYCLE.length];
          s.updatePreferences({ theme: next });
          break;
        }
        case "toggle-rail-expanded":
          s.toggleRailExpandedMode();
          break;
        case "open-command-palette":
          s.setCommandOpen(true);
          break;
        case "toggle-zen":
          s.toggleZenMode();
          break;
        case "set-zen":
          s.setZenMode(!!act.zen);
          break;
        case "toggle-adblock": {
          const next = !!act.enabled;
          s.updatePreferences({ adBlockEnabled: next });
          toast.success(
            next
              ? "Đã bật AdGuard AdBlocker."
              : "Đã tắt AdGuard AdBlocker."
          );
          break;
        }
        case "open-external":
          s.openActiveExternal();
          break;
        case "adjust-zoom":
          if (typeof act.delta === "number") s.adjustActiveZoom(act.delta);
          break;
        case "set-zoom":
          if (typeof act.zoom === "number") s.setActiveZoom(act.zoom);
          break;
        case "set-layout-mode":
          if (act.id && act.mode) {
            s.setModuleLayoutMode(act.id, act.mode as LayoutModeOverride);
          }
          break;
        case "unsafe-drop":
          toast.error("Chỉ hỗ trợ thả liên kết http:// hoặc https://.");
          break;
      }
    }).then((fn) => unlisteners.push(fn));

    void onDownloadEvent((ev) => {
      useAppStore.getState().recordDownloadEvent(ev);
      const showToast = useAppStore.getState().config.preferences.showDownloadToast ?? true;
      if (ev.status === "started") {
        if (!isDesktopHost()) {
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
        case "focus-search":
          window.dispatchEvent(new CustomEvent("oneueh:focus-search"));
          break;
        case "cycle-tab-next":
          window.dispatchEvent(new CustomEvent("oneueh:cycle-tab", { detail: 1 }));
          break;
        case "cycle-tab-prev":
          window.dispatchEvent(new CustomEvent("oneueh:cycle-tab", { detail: -1 }));
          break;
        default:
          if (action.startsWith("tab-index-")) {
            const idx = Number(action.slice("tab-index-".length));
            if (!Number.isNaN(idx)) {
              window.dispatchEvent(new CustomEvent("oneueh:switch-tab-index", { detail: idx }));
            }
          }
          break;
      }
    };

    void onShellShortcut(handleAction).then((fn) => unlisteners.push(fn));

    const onReplayTour = () => {
      try {
        localStorage.removeItem(HOME_TOUR_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      setRoute("home");
      setShowHomeTour(true);
    };
    const onFocusSearch = () => {
      const target = document.querySelector<HTMLInputElement>('[data-search-input="true"]');
      if (target) {
        target.focus();
        target.select();
      } else {
        setCommandOpen(true);
      }
    };
    const onSwitchTabIndex = (ev: Event) => {
      const idx = (ev as CustomEvent<number>).detail;
      const list = useAppStore.getState().tabs;
      if (list.length === 0) return;
      const target = idx === 8 ? list[list.length - 1] : list[idx];
      if (target) void useAppStore.getState().activateTab(target.id);
    };
    const onCycleTab = (ev: Event) => {
      const delta = (ev as CustomEvent<number>).detail;
      const s = useAppStore.getState();
      if (s.tabs.length === 0) return;
      const cur = s.tabs.findIndex((t) => t.id === s.activeTabId);
      const next = (cur + delta + s.tabs.length) % s.tabs.length;
      void s.activateTab(s.tabs[next].id);
    };

    window.addEventListener("oneueh:replay-tour", onReplayTour);
    window.addEventListener("oneueh:focus-search", onFocusSearch);
    window.addEventListener("oneueh:switch-tab-index", onSwitchTabIndex);
    window.addEventListener("oneueh:cycle-tab", onCycleTab);

    // Also handle keyboard shortcuts directly inside shell webview
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLocked || tourRunning) return;
      if (e.key === "Escape" && useAppStore.getState().zenMode) {
        setZenMode(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        const target = document.querySelector<HTMLInputElement>('[data-search-input="true"]');
        if (target) {
          e.preventDefault();
          target.focus();
          target.select();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Tab") {
        const list = useAppStore.getState().tabs;
        if (list.length > 0) {
          e.preventDefault();
          const cur = list.findIndex((t) => t.id === useAppStore.getState().activeTabId);
          const delta = e.shiftKey ? -1 : 1;
          void useAppStore.getState().activateTab(list[(cur + delta + list.length) % list.length].id);
        }
      } else if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
        const list = useAppStore.getState().tabs;
        if (list.length > 0) {
          e.preventDefault();
          const n = Number(e.key);
          const target = n === 9 ? list[list.length - 1] : list[n - 1];
          if (target) void useAppStore.getState().activateTab(target.id);
        }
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
      window.removeEventListener("oneueh:replay-tour", onReplayTour);
      window.removeEventListener("oneueh:focus-search", onFocusSearch);
      window.removeEventListener("oneueh:switch-tab-index", onSwitchTabIndex);
      window.removeEventListener("oneueh:cycle-tab", onCycleTab);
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
    tourRunning,
  ]);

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

  // Single source of truth for external WebView2 tab visibility
  React.useEffect(() => {
    void ipcSetOverlayHidden(overlayHidden);
  }, [overlayHidden]);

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
        {!isEmbedded && <AdaptiveRail />}

        <div className="flex flex-1 min-w-0 flex-col h-full overflow-hidden">
          {!isEmbedded && <TitleBar />}

          <div className="flex flex-1 min-h-0 overflow-hidden relative">
            <main className="flex-1 min-w-0 h-full overflow-hidden relative bg-background">
              {!initialized ? (
                <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  Đang khởi tạo OneUEH...
                </div>
              ) : (
                <motion.div
                  key={route === "tab" ? `tab-${activeTabId}` : route}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.14, ease: "easeOut" }}
                  className="h-full w-full"
                >
                  {route === "home" ? (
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
                              {isDesktopHost()
                                ? `Đang mở ${activeTab.title}...`
                                : `Chế độ xem trước web — ${activeTab.title}`}
                            </p>
                            <p className="text-xs font-mono text-muted-foreground">
                              {activeTab.url}
                            </p>
                            {!isDesktopHost() && (
                              <p className="text-xs text-muted-foreground max-w-md pt-1">
                                Trong bản desktop OneUEH (.NET 10 WPF + WebView2), trang này hiển thị trực tiếp bên trong khung WebView2 dùng chung cookie SSO.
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
                </motion.div>
              )}
            </main>
          </div>
        </div>

        <CommandPalette />
        <CustomLinkDialog />
        {tourRunning && (
          <HomeSpotlightTour
            isEmbedded={isEmbedded}
            onDone={() => setShowHomeTour(false)}
          />
        )}
        <Toaster position="bottom-right" closeButton />
      </div>
    </TooltipProvider>
  );
}

/** Root: plays the logo splash on every launch (first run included), then hands over to the app. */
export function App() {
  const [splashActive, setSplashActive] = React.useState(true);
  const handleSplashDone = React.useCallback(() => setSplashActive(false), []);
  return (
    <MotionConfig reducedMotion="user">
      <AppContent splashActive={splashActive} />
      {splashActive && <LogoSplash onDone={handleSplashDone} />}
    </MotionConfig>
  );
}

export default App;
