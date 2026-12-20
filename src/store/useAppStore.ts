import { create } from "zustand";
import { toast } from "sonner";
import {
  computeChromeInsets,
  createDefaultConfig,
  getHiddenCategoryIds,
  getOrderedCategories,
  getPinnedIds,
  matchModuleForUrl,
  resolveAllModules,
} from "@/catalog/catalogUtils";
import type {
  AppConfig,
  AuthProvider,
  AuthSettings,
  CatalogItemOverride,
  CustomLink,
  DownloadItem,
  LayoutHint,
  LayoutModeOverride,
  LoginMethod,
  OpenTab,
  ResolvedModule,
  ScopeFilter,
  SortMode,
  UserPreferences,
  ViewMode,
} from "@/catalog/types";
import {
  ipcActivateTab,
  ipcCheckAuthSessions,
  ipcClearWebviewData,
  ipcCloseTab,
  ipcLoadConfig,
  ipcOpenExternal,
  ipcOpenTab,
  ipcResetConfig,
  ipcSaveConfig,
  ipcSetOverlayHidden,
  ipcTabBack,
  ipcTabForward,
  ipcTabNavigate,
  ipcTabReload,
  ipcTabSetZoom,
  ipcUpdateLayoutInsets,
  resetChromeIpcCache,
  type AuthStatusEvent,
  type DownloadToastEvent,
  type TabMetaEvent,
} from "@/lib/tauriApi";
import { getHostname, isValidHttpUrl, resolveOmniboxInput } from "@/lib/utils";

export type ShellRoute =
  | "home"
  | "catalog"
  | "contacts"
  | "downloads"
  | "login"
  | "personalize"
  | "settings"
  | "tab";

const DOWNLOADS_STORAGE_KEY = "oneueh_downloads_v1";

function loadSavedDownloads(): DownloadItem[] {
  try {
    const raw = localStorage.getItem(DOWNLOADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch {
    return [];
  }
}

function persistDownloads(items: DownloadItem[]) {
  try {
    localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore storage quota errors
  }
}

export type AuthProviderState = "unknown" | "signed-in" | "needs-login";

export const LOGIN_FLOW_META: Record<
  LoginMethod,
  { tabId: string; url: string; title: string; shortTitle: string; icon: string; provider: AuthProvider }
> = {
  default: {
    tabId: "auth-default",
    url: "https://loginst.ueh.edu.vn/signin",
    title: "Đăng nhập UEH (mặc định)",
    shortTitle: "Đăng nhập UEH",
    icon: "ShieldCheck",
    provider: "ueh",
  },
  sso: {
    tabId: "auth-sso",
    url: "https://loginst.ueh.edu.vn/signin-with-google",
    title: "UEH Single Sign-On (SSO / Google)",
    shortTitle: "UEH SSO",
    icon: "Mail",
    provider: "google",
  },
  microsoft: {
    tabId: "auth-microsoft",
    url: "https://loginst.ueh.edu.vn/signin-with-microsoft",
    title: "Microsoft Teams / 365 (@ueh.edu.vn)",
    shortTitle: "MS Teams",
    icon: "Users",
    provider: "microsoft",
  },
};

let saveTimer: number | null = null;
let navSeq = 0;
let tabSeq = 0;
let lastAuthProbeAt = 0;
let authProbeInFlight = false;

function scheduleSave(getCfg: () => AppConfig) {
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    void ipcSaveConfig(getCfg()).catch((err) => {
      console.error("Failed to save config:", err);
      toast.error("Không thể lưu cấu hình cục bộ");
    });
  }, 220);
}

export function flushPendingSave() {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  const st = useAppStore.getState();
  if (st.initialized) {
    void ipcSaveConfig(st.config);
  }
}

function deriveInitialAuthState(
  lastSignedInAt: Partial<Record<AuthProvider, string>>
): Record<AuthProvider, AuthProviderState> {
  // Persist recognized login state indefinitely across restarts and app updates
  // until the user explicitly logs out/clears data or the server redirects to /signin.
  const pick = (p: AuthProvider): AuthProviderState => {
    const iso = lastSignedInAt[p];
    if (!iso) return "unknown";
    return Number.isNaN(Date.parse(iso)) ? "unknown" : "signed-in";
  };
  return {
    ueh: pick("ueh"),
    google: pick("google"),
    microsoft: pick("microsoft"),
  };
}

interface AppState {
  initialized: boolean;
  config: AppConfig;
  route: ShellRoute;
  previousRouteBeforeCatalog: ShellRoute | null;
  tabs: OpenTab[];
  activeTabId: string | null;
  commandOpen: boolean;
  titlebarMenuOffset: number;
  downloadMenuOpen: boolean;
  drawerOpen: boolean;
  zenMode: boolean;
  railCollapsed: boolean;
  topAutoHidden: boolean;
  searchQuery: string;
  scopeFilter: ScopeFilter;
  categoryFilter: string;
  customLinkModal: { open: boolean; editing?: CustomLink | null };
  authState: Record<AuthProvider, AuthProviderState>;
  authBannerTabId: string | null;
  authLastCheckedAt: string | null;
  authLiveChecked: boolean;
  downloads: DownloadItem[];
  hasUnreadDownload: boolean;

  // Actions
  init: () => Promise<void>;
  syncInsets: () => void;
  setRoute: (route: Exclude<ShellRoute, "tab">) => void;
  toggleCatalog: () => void;
  closeCatalog: () => void;
  setSearchQuery: (q: string) => void;
  setScopeFilter: (scope: ScopeFilter) => void;
  setCategoryFilter: (catId: string) => void;
  setViewMode: (mode: ViewMode) => void;
  setSortMode: (mode: SortMode) => void;
  resetHomeFilters: () => void;
  setCommandOpen: (open: boolean) => void;
  setTitlebarMenuOffset: (offset: number) => void;
  setDownloadMenuOpen: (open: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleZenMode: () => void;
  setZenMode: (zen: boolean) => void;
  toggleRailCollapsed: () => void;
  toggleRailExpandedMode: () => void;
  toggleTopAutoHidden: () => void;
  openCustomLinkModal: (editing?: CustomLink | null) => void;
  closeCustomLinkModal: () => void;

  // Tab actions
  openModule: (mod: ResolvedModule) => Promise<void>;
  openNewBrowserTab: (initialInput?: string) => Promise<void>;
  openUrlInNewTab: (rawUrl: string) => Promise<void>;
  navigateTab: (tabId: string, rawInput: string) => Promise<void>;
  activateTab: (tabId: string) => Promise<void>;
  closeTab: (tabId: string) => Promise<void>;
  reorderTabs: (fromId: string, toId: string) => void;
  tabBack: () => void;
  tabForward: () => void;
  tabReload: () => void;
  adjustActiveZoom: (delta: number) => void;
  setActiveZoom: (zoom: number) => void;
  openActiveExternal: () => void;
  applyTabMeta: (event: TabMetaEvent) => void;

  // Personalization actions
  togglePin: (id: string) => void;
  setPinnedOrder: (ids: string[]) => void;
  toggleModuleHidden: (id: string) => void;
  setModuleOverride: (id: string, patch: Partial<CatalogItemOverride>) => void;
  setModuleLayoutMode: (id: string, mode: LayoutModeOverride) => void;
  toggleCategoryHidden: (categoryId: string) => void;
  setCategoryOrder: (ids: string[]) => void;
  setItemOrderForCategory: (categoryId: string, ids: string[]) => void;
  addCustomLink: (input: {
    title: string;
    url: string;
    description?: string;
    categoryId: string;
    icon: string;
    layoutHint: LayoutHint;
    openExternal: boolean;
  }) => boolean;
  updateCustomLink: (
    id: string,
    input: Partial<Omit<CustomLink, "id" | "createdAt">>
  ) => boolean;
  deleteCustomLink: (id: string) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  updateAuthSettings: (patch: Partial<AuthSettings>) => void;
  startLoginFlow: (method: LoginMethod) => Promise<void>;
  applyAuthStatus: (ev: AuthStatusEvent) => void;
  refreshAuthSessions: () => Promise<boolean>;
  recordDownloadEvent: (ev: DownloadToastEvent) => void;
  removeDownload: (id: string) => void;
  clearDownloadHistory: () => void;
  importConfigJson: (jsonText: string) => boolean;
  exportConfigJson: () => string;
  resetAllConfig: () => Promise<void>;
  clearBrowserSession: () => Promise<void>;
}

function isOverlayActive(s: Pick<AppState, "commandOpen" | "customLinkModal" | "route">) {
  return s.commandOpen || s.customLinkModal.open || s.route !== "tab";
}

function applyAdaptiveChrome(
  layoutHint: LayoutHint,
  layoutMode: LayoutModeOverride,
  _adaptiveEnabled: boolean
): { railCollapsed: boolean; topAutoHidden: boolean; zenMode: boolean } {
  if (layoutMode === "zen") {
    return { railCollapsed: true, topAutoHidden: true, zenMode: true };
  }
  // Never auto-hide or auto-shrink the left rail (per user preference):
  // Always stays expanded (216px) unless the student explicitly toggles compact (74px/62px).
  return {
    railCollapsed: false,
    topAutoHidden: false,
    zenMode: layoutMode === "auto" && layoutHint === "canvas" ? false : false,
  };
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  config: createDefaultConfig(),
  route: "home",
  previousRouteBeforeCatalog: null,
  tabs: [],
  activeTabId: null,
  commandOpen: false,
  titlebarMenuOffset: 0,
  downloadMenuOpen: false,
  drawerOpen: false,
  zenMode: false,
  railCollapsed: false,
  topAutoHidden: false,
  searchQuery: "",
  scopeFilter: "all",
  categoryFilter: "all",
  customLinkModal: { open: false, editing: null },
  authState: { ueh: "unknown", google: "unknown", microsoft: "unknown" },
  authBannerTabId: null,
  authLastCheckedAt: null,
  authLiveChecked: false,
  downloads: loadSavedDownloads(),
  hasUnreadDownload: false,

  init: async () => {
    const loaded = await ipcLoadConfig();
    const defaults = createDefaultConfig();
    const cfg: AppConfig = loaded
      ? {
          ...defaults,
          ...loaded,
          usageCounts: loaded.usageCounts ?? {},
          preferences: {
            ...defaults.preferences,
            ...(loaded.preferences ?? {}),
            viewMode: loaded.preferences?.viewMode ?? "icons",
            sortMode: loaded.preferences?.sortMode ?? "manual",
            showCardAccentStrip: loaded.preferences?.showCardAccentStrip ?? true,
            railExpanded: loaded.preferences?.railExpanded ?? true,
            downloadDir: loaded.preferences?.downloadDir ?? "",
            autoOpenDownloadFolder: loaded.preferences?.autoOpenDownloadFolder ?? false,
            showDownloadToast: loaded.preferences?.showDownloadToast ?? true,
            adBlockEnabled: loaded.preferences?.adBlockEnabled ?? true,
          },
          auth: {
            ...defaults.auth,
            ...(loaded.auth ?? {}),
            lastSignedInAt: loaded.auth?.lastSignedInAt ?? {},
          },
        }
      : defaults;
    // One-time migration from schema v1 (100% default web zoom) to schema v2 (90% default web zoom)
    if (cfg.schemaVersion < 2) {
      if (Math.abs((cfg.preferences.defaultZoom ?? 1) - 1) < 0.001) {
        cfg.preferences.defaultZoom = 0.9;
      }
      for (const ov of Object.values(cfg.catalogOverrides ?? {})) {
        if (typeof ov?.zoomFactor === "number" && Math.abs(ov.zoomFactor - 1) < 0.001) {
          delete ov.zoomFactor;
        }
      }
      cfg.schemaVersion = 2;
    }
    // Keep Phase 2 Supabase flags disabled in MVP
    cfg.preferences.communityEnabled = false;
    cfg.preferences.messagingEnabled = false;
    cfg.preferences.cloudSyncEnabled = false;

    const restoredTabs: OpenTab[] = cfg.preferences.restoreLastTabs
      ? (cfg.lastOpenTabs ?? [])
          .filter((t) => isValidHttpUrl(t.url))
          .slice(0, 8)
          .map((t) => {
            const mod = resolveAllModules(cfg).find((m) => m.id === t.moduleId);
            const isBrowser = t.moduleId === "browser" || t.id.startsWith("browser-");
            return {
              id: t.id,
              moduleId: t.moduleId,
              title: mod?.shortTitle ?? t.title,
              url: t.url,
              icon: mod?.icon ?? "Globe",
              layoutHint: mod?.layoutHint ?? "top-nav",
              loading: false,
              evicted: true, // lazy load when user clicks the tab
              zoom: mod?.zoomFactor ?? cfg.preferences.defaultZoom ?? 0.9,
              isBrowser,
            };
          })
      : [];

    set({
      initialized: true,
      config: cfg,
      tabs: restoredTabs,
      authState: deriveInitialAuthState(cfg.auth.lastSignedInAt ?? {}),
    });
    void ipcSetOverlayHidden(true);
  },

  syncInsets: () => {
    const s = get();
    const insets = computeChromeInsets({
      isHomeOrInternal: false,
      zenMode: s.zenMode,
      railCollapsed: s.railCollapsed,
      railExpanded: s.config.preferences.railExpanded ?? true,
      drawerOpen: s.drawerOpen,
      topAutoHidden: s.topAutoHidden,
      compactRail: s.config.preferences.compactRail,
    });
    // Always keep Rust insets synced (even when overlay is hidden) so tabs never reopen at stale widths
    void ipcUpdateLayoutInsets(insets);
    void ipcSetOverlayHidden(isOverlayActive(s));
  },

  setRoute: (route) => {
    navSeq += 1;
    set((s) => ({
      route,
      previousRouteBeforeCatalog: route === "catalog" ? s.previousRouteBeforeCatalog : null,
      drawerOpen: false,
      hasUnreadDownload: route === "downloads" ? false : s.hasUnreadDownload,
    }));
    void ipcSetOverlayHidden(true);
  },

  toggleCatalog: () => {
    const s = get();
    if (s.route === "catalog") {
      s.closeCatalog();
      return;
    }
    navSeq += 1;
    set({
      route: "catalog",
      previousRouteBeforeCatalog: s.route,
      drawerOpen: false,
    });
    void ipcSetOverlayHidden(true);
  },

  closeCatalog: () => {
    const s = get();
    if (s.route !== "catalog") return;
    const prev = s.previousRouteBeforeCatalog;
    if (prev === "tab" && s.activeTabId && s.tabs.some((t) => t.id === s.activeTabId)) {
      set({ previousRouteBeforeCatalog: null });
      void s.activateTab(s.activeTabId);
      return;
    }
    const targetRoute: Exclude<ShellRoute, "tab"> =
      prev && prev !== "catalog" && prev !== "tab" ? prev : "home";
    navSeq += 1;
    set({ route: targetRoute, previousRouteBeforeCatalog: null, drawerOpen: false });
    void ipcSetOverlayHidden(true);
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  setScopeFilter: (scopeFilter) => {
    navSeq += 1;
    set({ scopeFilter, route: "home", drawerOpen: false });
    void ipcSetOverlayHidden(true);
  },

  setCategoryFilter: (categoryFilter) => {
    navSeq += 1;
    set({ categoryFilter, route: "home", drawerOpen: false });
    void ipcSetOverlayHidden(true);
  },

  setViewMode: (viewMode) => {
    get().updatePreferences({ viewMode });
  },

  setSortMode: (sortMode) => {
    get().updatePreferences({ sortMode });
  },

  resetHomeFilters: () => {
    set({ searchQuery: "", scopeFilter: "all", categoryFilter: "all" });
  },

  setCommandOpen: (commandOpen) => {
    navSeq += 1;
    set({ commandOpen });
    if (commandOpen) {
      void ipcSetOverlayHidden(true);
    } else {
      get().syncInsets();
    }
  },

  setTitlebarMenuOffset: (titlebarMenuOffset) => {
    set({ titlebarMenuOffset });
  },
  setDownloadMenuOpen: (downloadMenuOpen) => {
    set({ downloadMenuOpen, titlebarMenuOffset: downloadMenuOpen ? 380 : 0 });
  },
  reorderTabs: (fromId, toId) => {
    if (fromId === toId) return;
    set((s) => {
      const fromIdx = s.tabs.findIndex((t) => t.id === fromId);
      const toIdx = s.tabs.findIndex((t) => t.id === toId);
      if (fromIdx === -1 || toIdx === -1) return s;
      const next = [...s.tabs];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { tabs: next };
    });
  },

  setDrawerOpen: (drawerOpen) => {
    set({ drawerOpen });
    get().syncInsets();
  },

  toggleZenMode: () => {
    const next = !get().zenMode;
    set({ zenMode: next, drawerOpen: false });
    get().syncInsets();
    if (next) {
      toast.info("Chế độ tập trung — nhấn F11 hoặc Esc để thoát", { duration: 2400 });
    }
  },

  setZenMode: (zenMode) => {
    set({ zenMode, drawerOpen: false });
    get().syncInsets();
  },

  toggleRailCollapsed: () => {
    // Toggle between 216px expanded and 74px/62px compact labeled (never hide to 6px via Alt+S)
    get().toggleRailExpandedMode();
  },

  toggleRailExpandedMode: () => {
    const s = get();
    const cur = s.config.preferences.railExpanded ?? true;
    s.updatePreferences({ railExpanded: !cur });
  },

  toggleTopAutoHidden: () => {
    set((s) => ({ topAutoHidden: !s.topAutoHidden }));
    get().syncInsets();
  },

  openCustomLinkModal: (editing = null) => {
    navSeq += 1;
    set({ customLinkModal: { open: true, editing } });
    void ipcSetOverlayHidden(true);
  },

  closeCustomLinkModal: () => {
    navSeq += 1;
    set({ customLinkModal: { open: false, editing: null } });
    get().syncInsets();
  },

  openModule: async (mod) => {
    if (mod.kind === "internal-app") {
      toast.info("Tính năng này sẽ được mở ở Phase 2 (Supabase).");
      return;
    }
    const url = mod.url ?? "";
    if (!isValidHttpUrl(url)) {
      toast.error("Liên kết không hợp lệ (chỉ hỗ trợ http/https).");
      return;
    }

    if (mod.openExternal || mod.requiresExternalBrowser) {
      try {
        await ipcOpenExternal(url);
        toast.success(`Đã mở ${mod.shortTitle} bằng trình duyệt ngoài`);
      } catch (err) {
        toast.error(String(err));
      }
      return;
    }

    const state = get();
    const existing = state.tabs.find((t) => t.moduleId === mod.id);
    const tabId =
      existing?.id ??
      (state.tabs.some((t) => t.id === mod.id)
        ? `${mod.id}-${Date.now().toString(36)}`
        : mod.id);
    const targetUrl = existing?.url ?? url;
    const targetZoom = mod.zoomFactor || state.config.preferences.defaultZoom || 0.9;

    const adaptive = applyAdaptiveChrome(
      mod.layoutHint,
      mod.layoutMode,
      state.config.preferences.adaptiveLayout
    );

    const nextTabs = existing
      ? state.tabs.map((t) => (t.id === tabId ? { ...t, evicted: false, loading: t.evicted } : t))
      : [
          ...state.tabs,
          {
            id: tabId,
            moduleId: mod.id,
            title: mod.shortTitle,
            url: targetUrl,
            icon: mod.icon,
            layoutHint: mod.layoutHint,
            loading: true,
            evicted: false,
            zoom: targetZoom,
          },
        ];

    const recentIds = [mod.id, ...state.config.recentIds.filter((id) => id !== mod.id)].slice(0, 12);
    const usageCounts = {
      ...(state.config.usageCounts ?? {}),
      [mod.id]: (state.config.usageCounts?.[mod.id] ?? 0) + 1,
    };
    const nextConfig: AppConfig = {
      ...state.config,
      recentIds,
      usageCounts,
      lastOpenTabs: nextTabs
        .filter((t) => !t.id.startsWith("auth-") && t.url !== "oneueh://newtab")
        .map((t) => ({
          id: t.id,
          moduleId: t.moduleId,
          title: t.title,
          url: t.url,
        })),
    };

    const seq = ++navSeq;
    // Keep user's exact railExpanded preference (default true = always expanded unless user collapses!)
    set({
      route: "tab",
      tabs: nextTabs,
      activeTabId: tabId,
      drawerOpen: false,
      commandOpen: false,
      config: nextConfig,
      ...adaptive,
    });
    scheduleSave(() => get().config);

    const insets = computeChromeInsets({
      isHomeOrInternal: false,
      zenMode: adaptive.zenMode,
      railCollapsed: adaptive.railCollapsed,
      railExpanded: nextConfig.preferences.railExpanded ?? true,
      drawerOpen: false,
      topAutoHidden: adaptive.topAutoHidden,
      compactRail: nextConfig.preferences.compactRail,
    });
    await ipcUpdateLayoutInsets(insets);
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
      return;
    }
    await ipcSetOverlayHidden(false);

    try {
      await ipcOpenTab({
        tabId,
        url: targetUrl,
        title: mod.title,
        zoom: targetZoom,
      });
    } catch (err) {
      toast.error(`Không thể mở ${mod.title}: ${String(err)}`);
    }
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
    }
  },

  openNewBrowserTab: async (initialInput) => {
    const state = get();
    const tabId = `browser-${Date.now().toString(36)}-${++tabSeq}`;
    const target = initialInput?.trim() || "https://www.google.com";
    const newTab: OpenTab = {
      id: tabId,
      moduleId: "browser",
      title: initialInput?.trim() ? "Tab mới" : "Google",
      url: "oneueh://newtab",
      icon: "Globe",
      layoutHint: "top-nav",
      loading: true,
      evicted: false,
      zoom: state.config.preferences.defaultZoom || 0.9,
      isBrowser: true,
    };
    navSeq += 1;
    set({
      route: "tab",
      tabs: [...state.tabs, newTab],
      activeTabId: tabId,
      drawerOpen: false,
      commandOpen: false,
      zenMode: false,
      railCollapsed: false,
      topAutoHidden: false,
    });
    await get().navigateTab(tabId, target);
  },

  openUrlInNewTab: async (rawUrl) => {
    const targetUrl = rawUrl.trim();
    if (!isValidHttpUrl(targetUrl)) {
      toast.error("Chỉ hỗ trợ mở liên kết http:// hoặc https://.");
      return;
    }
    const state = get();
    const allModules = resolveAllModules(state.config);
    const matched = matchModuleForUrl(targetUrl, allModules);
    const matchedAlreadyOpen =
      !!matched && state.tabs.some((t) => t.moduleId === matched.id);

    const useModule = !!matched && !matchedAlreadyOpen;
    const baseId = useModule
      ? state.tabs.some((t) => t.id === matched.id)
        ? `${matched.id}-${Date.now().toString(36)}-${++tabSeq}`
        : matched.id
      : `browser-${Date.now().toString(36)}-${++tabSeq}`;

    const newTab: OpenTab = {
      id: baseId,
      moduleId: useModule ? matched.id : "browser",
      title: useModule ? matched.shortTitle : getHostname(targetUrl),
      url: targetUrl,
      icon: useModule ? matched.icon : "Globe",
      layoutHint: useModule ? matched.layoutHint : "top-nav",
      loading: true,
      evicted: false,
      zoom: useModule
        ? matched.zoomFactor || state.config.preferences.defaultZoom || 0.9
        : state.config.preferences.defaultZoom || 0.9,
      isBrowser: !useModule,
    };

    const nextTabs = [...state.tabs, newTab];
    const nextConfig: AppConfig = {
      ...state.config,
      lastOpenTabs: nextTabs
        .filter((t) => !t.id.startsWith("auth-") && t.url !== "oneueh://newtab")
        .map((t) => ({ id: t.id, moduleId: t.moduleId, title: t.title, url: t.url })),
    };

    const seq = ++navSeq;
    set({
      route: "tab",
      tabs: nextTabs,
      activeTabId: baseId,
      config: nextConfig,
      drawerOpen: false,
      commandOpen: false,
      zenMode: false,
      railCollapsed: false,
      topAutoHidden: false,
    });
    scheduleSave(() => get().config);

    const insets = computeChromeInsets({
      isHomeOrInternal: false,
      zenMode: false,
      railCollapsed: false,
      railExpanded: nextConfig.preferences.railExpanded ?? true,
      drawerOpen: false,
      topAutoHidden: false,
      compactRail: nextConfig.preferences.compactRail,
    });
    await ipcUpdateLayoutInsets(insets);
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
      return;
    }
    await ipcSetOverlayHidden(false);

    try {
      await ipcOpenTab({
        tabId: baseId,
        url: targetUrl,
        title: newTab.title,
        zoom: newTab.zoom,
      });
    } catch (err) {
      toast.error(`Không thể mở liên kết: ${String(err)}`);
    }
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
    }
  },

  navigateTab: async (tabId, rawInput) => {
    const targetUrl = resolveOmniboxInput(rawInput);
    if (!targetUrl) {
      toast.error("Địa chỉ không hợp lệ (chỉ hỗ trợ http://, https:// hoặc từ khóa tìm kiếm).");
      return;
    }
    const state = get();
    const tab = state.tabs.find((t) => t.id === tabId);
    if (!tab) return;
    if (targetUrl === tab.url) {
      set({ route: "tab", activeTabId: tabId, drawerOpen: false, commandOpen: false });
      return;
    }
    const wasNewTab = tab.url === "oneueh://newtab";
    const allModules = resolveAllModules(state.config);
    const matchedMod = matchModuleForUrl(targetUrl, allModules);
    const matchedAlreadyOpen =
      !!matchedMod && state.tabs.some((t) => t.id !== tabId && t.moduleId === matchedMod.id);

    let nextModuleId = tab.moduleId;
    let nextTitle = tab.title;
    let nextIcon = tab.icon;
    let nextLayoutHint = tab.layoutHint;
    let nextIsBrowser = !!tab.isBrowser;
    let nextZoom = tab.zoom;

    if (matchedMod && matchedMod.id === tab.moduleId && !tab.isBrowser) {
      // Navigating within the same catalog module (e.g. drs.ueh.edu.vn/subpage)
      nextTitle = matchedMod.shortTitle;
      nextIcon = matchedMod.icon;
    } else if (matchedMod && !matchedAlreadyOpen) {
      // Explicit navigation to another catalog module not yet open in another tab
      nextModuleId = matchedMod.id;
      nextTitle = matchedMod.shortTitle;
      nextIcon = matchedMod.icon;
      nextLayoutHint = matchedMod.layoutHint;
      nextIsBrowser = false;
      nextZoom = matchedMod.zoomFactor || state.config.preferences.defaultZoom || 0.9;
    } else {
      // Detach to a free browser tab so sidebar module link & title never get stuck
      nextModuleId = "browser";
      nextTitle = getHostname(targetUrl);
      nextIcon = "Globe";
      nextLayoutHint = "top-nav";
      nextIsBrowser = true;
    }

    const displayTitle = nextTitle;
    const nextTabs = state.tabs.map((t) =>
      t.id === tabId
        ? {
            ...t,
            moduleId: nextModuleId,
            url: targetUrl,
            title: displayTitle,
            icon: nextIcon,
            layoutHint: nextLayoutHint,
            isBrowser: nextIsBrowser,
            zoom: nextZoom,
            loading: true,
            evicted: false,
          }
        : t
    );
    const nextConfig: AppConfig = {
      ...state.config,
      lastOpenTabs: nextTabs
        .filter((t) => !t.id.startsWith("auth-") && t.url !== "oneueh://newtab")
        .map((t) => ({ id: t.id, moduleId: t.moduleId, title: t.title, url: t.url })),
    };

    const seq = ++navSeq;
    set({
      route: "tab",
      tabs: nextTabs,
      activeTabId: tabId,
      config: nextConfig,
      drawerOpen: false,
      commandOpen: false,
    });
    scheduleSave(() => get().config);

    const insets = computeChromeInsets({
      isHomeOrInternal: false,
      zenMode: get().zenMode,
      railCollapsed: get().railCollapsed,
      railExpanded: nextConfig.preferences.railExpanded ?? true,
      drawerOpen: false,
      topAutoHidden: get().topAutoHidden,
      compactRail: nextConfig.preferences.compactRail,
    });
    await ipcUpdateLayoutInsets(insets);
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
      return;
    }
    await ipcSetOverlayHidden(false);

    try {
      if (wasNewTab || tab.evicted) {
        await ipcOpenTab({ tabId, url: targetUrl, title: displayTitle, zoom: tab.zoom });
      } else {
        const navigated = await ipcTabNavigate(tabId, targetUrl);
        if (!navigated) {
          await ipcOpenTab({ tabId, url: targetUrl, title: displayTitle, zoom: tab.zoom });
        }
      }
    } catch (err) {
      toast.error(`Không thể mở trang: ${String(err)}`);
    }
  },

  activateTab: async (tabId) => {
    const state = get();
    const tab = state.tabs.find((t) => t.id === tabId);
    if (!tab) return;
    if (tab.url === "oneueh://newtab") {
      navSeq += 1;
      set({
        route: "tab",
        activeTabId: tabId,
        drawerOpen: false,
        commandOpen: false,
        zenMode: false,
      });
      void ipcSetOverlayHidden(true);
      return;
    }
    const mod = resolveAllModules(state.config).find((m) => m.id === tab.moduleId);
    const adaptive = applyAdaptiveChrome(
      tab.layoutHint,
      mod?.layoutMode ?? "auto",
      state.config.preferences.adaptiveLayout
    );

    const seq = ++navSeq;
    set({
      route: "tab",
      activeTabId: tabId,
      drawerOpen: false,
      commandOpen: false,
      ...adaptive,
    });

    const insets = computeChromeInsets({
      isHomeOrInternal: false,
      zenMode: adaptive.zenMode,
      railCollapsed: adaptive.railCollapsed,
      railExpanded: state.config.preferences.railExpanded ?? true,
      drawerOpen: false,
      topAutoHidden: adaptive.topAutoHidden,
      compactRail: state.config.preferences.compactRail,
    });
    await ipcUpdateLayoutInsets(insets);
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
      return;
    }
    await ipcSetOverlayHidden(false);

    if (tab.evicted) {
      set((s) => ({
        tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, loading: true, evicted: false } : t)),
      }));
      await ipcOpenTab({ tabId, url: tab.url, title: tab.title, zoom: tab.zoom });
    } else {
      await ipcActivateTab(tabId);
    }
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
    }
  },

  closeTab: async (tabId) => {
    await ipcCloseTab(tabId);
    const state = get();
    const idx = state.tabs.findIndex((t) => t.id === tabId);
    const nextTabs = state.tabs.filter((t) => t.id !== tabId);
    const nextConfig: AppConfig = {
      ...state.config,
      lastOpenTabs: nextTabs.map((t) => ({
        id: t.id,
        moduleId: t.moduleId,
        title: t.title,
        url: t.url,
      })),
    };

    if (state.activeTabId === tabId) {
      const fallback = nextTabs[Math.min(idx, nextTabs.length - 1)] ?? null;
      if (fallback) {
        set({ tabs: nextTabs, config: nextConfig });
        scheduleSave(() => get().config);
        await get().activateTab(fallback.id);
      } else {
        set({
          tabs: nextTabs,
          activeTabId: null,
          route: "home",
          zenMode: false,
          railCollapsed: false,
          topAutoHidden: false,
          config: nextConfig,
        });
        void ipcSetOverlayHidden(true);
        scheduleSave(() => get().config);
      }
    } else {
      set({ tabs: nextTabs, config: nextConfig });
      scheduleSave(() => get().config);
    }
  },

  tabBack: () => {
    const id = get().activeTabId;
    if (id) void ipcTabBack(id).catch(() => {});
  },

  tabForward: () => {
    const id = get().activeTabId;
    if (id) void ipcTabForward(id).catch(() => {});
  },

  tabReload: () => {
    const id = get().activeTabId;
    if (id) {
      set((s) => ({
        tabs: s.tabs.map((t) => (t.id === id ? { ...t, loading: true } : t)),
      }));
      void ipcTabReload(id).catch(() => {});
    }
  },

  adjustActiveZoom: (delta) => {
    const s = get();
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    if (!tab) return;
    const next = Math.round(Math.min(1.5, Math.max(0.7, tab.zoom + delta)) * 100) / 100;
    s.setActiveZoom(next);
  },

  setActiveZoom: (zoom) => {
    const s = get();
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    if (!tab) return;
    const clamped = Math.round(Math.min(1.5, Math.max(0.7, zoom)) * 100) / 100;
    const shouldSaveModuleZoom = !tab.isBrowser && tab.moduleId !== "browser";
    set({
      tabs: s.tabs.map((t) => (t.id === tab.id ? { ...t, zoom: clamped } : t)),
      config: shouldSaveModuleZoom
        ? {
            ...s.config,
            catalogOverrides: {
              ...s.config.catalogOverrides,
              [tab.moduleId]: {
                ...s.config.catalogOverrides[tab.moduleId],
                zoomFactor: clamped,
              },
            },
          }
        : s.config,
    });
    void ipcTabSetZoom(tab.id, clamped).catch(() => {});
    if (shouldSaveModuleZoom) scheduleSave(() => get().config);
  },

  openActiveExternal: () => {
    const s = get();
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    if (!tab) return;
    void ipcOpenExternal(tab.url).then(
      () => toast.success("Đã mở trang bằng trình duyệt mặc định"),
      (e) => toast.error(String(e))
    );
  },

  applyTabMeta: (event) => {
    let shouldPersistTabs = false;
    set((s) => {
      const idx = s.tabs.findIndex((t) => t.id === event.tabId);
      if (idx === -1) return s;
      const cur = s.tabs[idx];
      const nextUrl = event.url ?? cur.url;
      // Browser tabs update title from web page; UEH catalog tabs keep crisp catalog short names!
      const nextTitle =
        cur.isBrowser && event.title && event.title.trim()
          ? event.title.trim().slice(0, 28)
          : cur.title;
      const next: OpenTab = {
        ...cur,
        url: nextUrl,
        title: nextTitle,
        loading: event.loading ?? cur.loading,
        evicted: event.evicted ?? cur.evicted,
      };
      const nextTabs = [...s.tabs];
      nextTabs[idx] = next;
      const metaChanged = nextUrl !== cur.url || nextTitle !== cur.title;
      if (
        !cur.id.startsWith("auth-") &&
        nextUrl !== "oneueh://newtab" &&
        metaChanged
      ) {
        shouldPersistTabs = true;
        return {
          tabs: nextTabs,
          config: {
            ...s.config,
            lastOpenTabs: nextTabs
              .filter((t) => !t.id.startsWith("auth-") && t.url !== "oneueh://newtab")
              .map((t) => ({ id: t.id, moduleId: t.moduleId, title: t.title, url: t.url })),
          },
        };
      }
      return { tabs: nextTabs };
    });
    if (shouldPersistTabs) {
      scheduleSave(() => get().config);
    }
    // Refresh live WebView2 cookie metadata once a tab finishes loading (throttled to avoid blocking main thread)
    if (event.loading === false && !authProbeInFlight) {
      const now = Date.now();
      if (now - lastAuthProbeAt > 8000) {
        lastAuthProbeAt = now;
        authProbeInFlight = true;
        void get()
          .refreshAuthSessions()
          .finally(() => {
            authProbeInFlight = false;
          });
      }
    }
  },

  togglePin: (id) => {
    const s = get();
    const current = getPinnedIds(s.config);
    const exists = current.includes(id);
    const nextPinned = exists ? current.filter((x) => x !== id) : [...current, id];
    set({ config: { ...s.config, pinnedIds: nextPinned } });
    scheduleSave(() => get().config);
    toast.success(exists ? "Đã bỏ ghim khỏi thanh điều hướng" : "Đã ghim lên thanh điều hướng");
  },

  setPinnedOrder: (ids) => {
    set((s) => ({ config: { ...s.config, pinnedIds: ids } }));
    scheduleSave(() => get().config);
  },

  toggleModuleHidden: (id) => {
    const s = get();
    const mod = resolveAllModules(s.config).find((m) => m.id === id);
    if (!mod) return;
    const nextHidden = !mod.homeHidden;
    set({
      config: {
        ...s.config,
        catalogOverrides: {
          ...s.config.catalogOverrides,
          [id]: { ...s.config.catalogOverrides[id], hidden: nextHidden },
        },
      },
    });
    scheduleSave(() => get().config);
  },

  setModuleOverride: (id, patch) => {
    set((s) => ({
      config: {
        ...s.config,
        catalogOverrides: {
          ...s.config.catalogOverrides,
          [id]: { ...s.config.catalogOverrides[id], ...patch },
        },
      },
    }));
    scheduleSave(() => get().config);
  },

  setModuleLayoutMode: (id, mode) => {
    get().setModuleOverride(id, { layoutMode: mode });
    const s = get();
    const active = s.tabs.find((t) => t.id === s.activeTabId);
    if (active && active.moduleId === id && s.route === "tab") {
      const adaptive = applyAdaptiveChrome(
        active.layoutHint,
        mode,
        s.config.preferences.adaptiveLayout
      );
      set({ ...adaptive });
      get().syncInsets();
    }
    toast.success("Đã cập nhật chế độ thanh điều hướng cho trang này");
  },

  toggleCategoryHidden: (categoryId) => {
    const s = get();
    const hidden = getHiddenCategoryIds(s.config);
    const next = hidden.includes(categoryId)
      ? hidden.filter((id) => id !== categoryId)
      : [...hidden, categoryId];
    set({ config: { ...s.config, hiddenCategoryIds: next } });
    scheduleSave(() => get().config);
  },

  setCategoryOrder: (ids) => {
    set((s) => ({ config: { ...s.config, categoryOrder: ids } }));
    scheduleSave(() => get().config);
  },

  setItemOrderForCategory: (categoryId, ids) => {
    set((s) => ({
      config: {
        ...s.config,
        itemOrder: { ...s.config.itemOrder, [categoryId]: ids },
      },
    }));
    scheduleSave(() => get().config);
  },

  addCustomLink: (input) => {
    if (!input.title.trim()) {
      toast.error("Vui lòng nhập tên trang.");
      return false;
    }
    if (!isValidHttpUrl(input.url)) {
      toast.error("URL không hợp lệ (chỉ chấp nhận https:// hoặc http://).");
      return false;
    }
    const newLink: CustomLink = {
      id: `custom-${Date.now()}`,
      title: input.title.trim(),
      url: input.url.trim(),
      description: input.description?.trim() || undefined,
      categoryId: input.categoryId,
      icon: input.icon || "Globe",
      layoutHint: input.layoutHint,
      openExternal: input.openExternal,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({
      config: { ...s.config, customLinks: [...s.config.customLinks, newLink] },
    }));
    scheduleSave(() => get().config);
    toast.success(`Đã thêm liên kết "${newLink.title}"`);
    return true;
  },

  updateCustomLink: (id, input) => {
    if (input.url !== undefined && !isValidHttpUrl(input.url)) {
      toast.error("URL không hợp lệ (chỉ chấp nhận https:// hoặc http://).");
      return false;
    }
    set((s) => ({
      config: {
        ...s.config,
        customLinks: s.config.customLinks.map((l) => (l.id === id ? { ...l, ...input } : l)),
      },
    }));
    scheduleSave(() => get().config);
    toast.success("Đã cập nhật liên kết cá nhân");
    return true;
  },

  deleteCustomLink: (id) => {
    const s = get();
    const nextPinned = getPinnedIds(s.config).filter((pid) => pid !== id);
    const nextOverrides = { ...s.config.catalogOverrides };
    delete nextOverrides[id];
    set({
      config: {
        ...s.config,
        customLinks: s.config.customLinks.filter((l) => l.id !== id),
        pinnedIds: nextPinned,
        catalogOverrides: nextOverrides,
      },
    });
    scheduleSave(() => get().config);
    const matchingTabs = s.tabs.filter((t) => t.moduleId === id);
    for (const t of matchingTabs) {
      void get().closeTab(t.id);
    }
    toast.success("Đã xóa liên kết cá nhân");
  },

  updatePreferences: (patch) => {
    set((s) => ({
      config: {
        ...s.config,
        preferences: {
          ...s.config.preferences,
          ...patch,
          // Keep Phase 2 flags locked false in MVP
          communityEnabled: false,
          messagingEnabled: false,
          cloudSyncEnabled: false,
        },
      },
    }));
    scheduleSave(() => get().config);
    get().syncInsets();
  },

  updateAuthSettings: (patch) => {
    set((s) => ({
      config: {
        ...s.config,
        auth: {
          ...s.config.auth,
          ...patch,
          lastSignedInAt: patch.lastSignedInAt ?? s.config.auth.lastSignedInAt,
        },
      },
    }));
    scheduleSave(() => get().config);
  },

  startLoginFlow: async (method) => {
    const meta = LOGIN_FLOW_META[method];
    const state = get();
    const existing = state.tabs.find((t) => t.id === meta.tabId);
    const nextTabs = existing
      ? state.tabs.map((t) => (t.id === meta.tabId ? { ...t, url: meta.url, evicted: false, loading: true } : t))
      : [
          ...state.tabs,
          {
            id: meta.tabId,
            moduleId: meta.tabId,
            title: meta.shortTitle,
            url: meta.url,
            icon: meta.icon,
            layoutHint: "top-nav" as LayoutHint,
            loading: true,
            evicted: false,
            zoom: state.config.preferences.defaultZoom || 0.9,
          },
        ];

    const seq = ++navSeq;
    set({
      route: "tab",
      tabs: nextTabs,
      activeTabId: meta.tabId,
      drawerOpen: false,
      commandOpen: false,
      zenMode: false,
      railCollapsed: false,
      topAutoHidden: false,
      authBannerTabId: null,
    });

    const insets = computeChromeInsets({
      isHomeOrInternal: false,
      zenMode: false,
      railCollapsed: false,
      railExpanded: state.config.preferences.railExpanded ?? true,
      drawerOpen: false,
      topAutoHidden: false,
      compactRail: state.config.preferences.compactRail,
    });
    await ipcUpdateLayoutInsets(insets);
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
      return;
    }
    await ipcSetOverlayHidden(false);

    try {
      await ipcOpenTab({
        tabId: meta.tabId,
        url: meta.url,
        title: meta.title,
        zoom: state.config.preferences.defaultZoom || 0.9,
      });
    } catch (err) {
      toast.error(`Không thể mở trang đăng nhập: ${String(err)}`);
    }
    if (navSeq !== seq || isOverlayActive(get())) {
      void ipcSetOverlayHidden(true);
    }
  },

  applyAuthStatus: (ev) => {
    const s = get();
    const prev = s.authState[ev.provider];
    const isAuthTab = ev.tabId.startsWith("auth-");
    const nextAuthState = { ...s.authState, [ev.provider]: ev.state };

    if (ev.state === "signed-in") {
      const nowIso = new Date().toISOString();
      const nextLast = { ...s.config.auth.lastSignedInAt, [ev.provider]: nowIso };
      // If an SSO/Microsoft login flow completes on UEH, mark UEH session active too
      if (isAuthTab && (ev.provider === "google" || ev.provider === "microsoft")) {
        nextAuthState.ueh = "signed-in";
        nextLast.ueh = nowIso;
      }
      set({
        authState: nextAuthState,
        authBannerTabId: s.authBannerTabId === ev.tabId ? null : s.authBannerTabId,
        config: {
          ...s.config,
          auth: { ...s.config.auth, lastSignedInAt: nextLast },
        },
      });
      scheduleSave(() => get().config);
      if (isAuthTab && prev !== "signed-in") {
        const label =
          ev.provider === "microsoft"
            ? "Microsoft Teams / UEH"
            : ev.provider === "google"
              ? "Google / UEH SSO"
              : "UEH";
        toast.success(`Đã nhận diện phiên đăng nhập ${label}! Các cổng UEH sẽ dùng chung phiên này.`);
      }
      if (isAuthTab) {
        const hasAuthTab = get().tabs.some((t) => t.id === ev.tabId);
        if (hasAuthTab) {
          void get().closeTab(ev.tabId);
        }
        if (get().route !== "home") {
          get().setRoute("home");
        }
      }
      return;
    }

    set({
      authState: nextAuthState,
      authBannerTabId: !isAuthTab ? ev.tabId : s.authBannerTabId,
    });
  },

  refreshAuthSessions: async () => {
    const res = await ipcCheckAuthSessions();
    set((s) => {
      const nextState: Record<AuthProvider, AuthProviderState> = res.liveTabChecked
        ? {
            ueh: res.ueh ? "signed-in" : s.authState.ueh === "signed-in" ? "unknown" : s.authState.ueh,
            google: res.google ? "signed-in" : s.authState.google === "signed-in" ? "unknown" : s.authState.google,
            microsoft: res.microsoft ? "signed-in" : s.authState.microsoft === "signed-in" ? "unknown" : s.authState.microsoft,
          }
        : s.authState;
      return {
        authState: nextState,
        authLastCheckedAt: res.checkedAt,
        authLiveChecked: res.liveTabChecked,
      };
    });
    return res.liveTabChecked;
  },

  recordDownloadEvent: (ev) => {
    set((s) => {
      const nowIso = new Date().toISOString();
      const idx = s.downloads.findIndex(
        (d) =>
          d.status === "started" &&
          ((ev.path && d.path === ev.path) || (d.url === ev.url && d.fileName === ev.fileName))
      );
      let next: DownloadItem[];
      if (idx !== -1 && ev.status !== "started") {
        next = [...s.downloads];
        next[idx] = {
          ...next[idx],
          status: ev.status,
          path: ev.path ?? next[idx].path,
          sizeBytes: ev.sizeBytes ?? next[idx].sizeBytes,
          updatedAt: nowIso,
        };
      } else {
        const entry: DownloadItem = {
          id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: ev.fileName,
          url: ev.url,
          path: ev.path ?? undefined,
          status: ev.status,
          sizeBytes: ev.sizeBytes ?? undefined,
          updatedAt: nowIso,
        };
        next = [entry, ...s.downloads].slice(0, 100);
      }
      persistDownloads(next);
      return {
        downloads: next,
        hasUnreadDownload:
          ev.status === "finished" && s.route !== "downloads" ? true : s.hasUnreadDownload,
      };
    });
  },

  removeDownload: (id) => {
    set((s) => {
      const next = s.downloads.filter((d) => d.id !== id);
      persistDownloads(next);
      return { downloads: next };
    });
  },

  clearDownloadHistory: () => {
    persistDownloads([]);
    set({ downloads: [], hasUnreadDownload: false });
    toast.success("Đã xóa lịch sử tải xuống");
  },

  importConfigJson: (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<AppConfig>;
      if (!parsed || typeof parsed !== "object") {
        toast.error("Tệp cấu hình không đúng định dạng JSON.");
        return false;
      }
      const base = createDefaultConfig();
      const safeCustomLinks = Array.isArray(parsed.customLinks)
        ? parsed.customLinks.filter(
            (l) => l && typeof l.title === "string" && typeof l.url === "string" && isValidHttpUrl(l.url)
          )
        : [];
      const merged: AppConfig = {
        ...base,
        ...parsed,
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        customLinks: safeCustomLinks,
        catalogOverrides: parsed.catalogOverrides ?? {},
        itemOrder: parsed.itemOrder ?? {},
        recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds.slice(0, 12) : [],
        usageCounts: parsed.usageCounts ?? {},
        lastOpenTabs: [],
        preferences: {
          ...base.preferences,
          ...(parsed.preferences ?? {}),
          communityEnabled: false,
          messagingEnabled: false,
          cloudSyncEnabled: false,
        },
        auth: {
          ...base.auth,
          ...(parsed.auth ?? {}),
          lastSignedInAt: {},
        },
      };
      set({ config: merged });
      scheduleSave(() => get().config);
      toast.success("Đã nhập cấu hình OneUEH thành công");
      return true;
    } catch {
      toast.error("Không thể đọc tệp JSON cấu hình.");
      return false;
    }
  },

  exportConfigJson: () => {
    const cfg = get().config;
    const safeCfg = { ...cfg } as Record<string, unknown>;
    delete safeCfg.appLock;
    return JSON.stringify(
      {
        ...safeCfg,
        hiddenCategoryIds: getHiddenCategoryIds(cfg),
        categoryOrder: getOrderedCategories(cfg).map((c) => c.id),
        pinnedIds: getPinnedIds(cfg),
      },
      null,
      2
    );
  },

  resetAllConfig: async () => {
    try {
      const cfg = await ipcResetConfig();
      set({ config: cfg });
    } catch {
      set({ config: createDefaultConfig() });
      scheduleSave(() => get().config);
    }
    toast.success("Đã khôi phục bố cục và cài đặt mặc định");
  },

  clearBrowserSession: async () => {
    try {
      await ipcClearWebviewData();
      resetChromeIpcCache();
      set((s) => ({
        tabs: [],
        activeTabId: null,
        route: "login",
        zenMode: false,
        authState: { ueh: "unknown", google: "unknown", microsoft: "unknown" },
        authBannerTabId: null,
        authLiveChecked: false,
        config: {
          ...s.config,
          lastOpenTabs: [],
          auth: { ...s.config.auth, lastSignedInAt: {} },
        },
      }));
      scheduleSave(() => get().config);
      toast.success("Đã đăng xuất và xóa toàn bộ phiên WebView2 cục bộ");
    } catch (err) {
      toast.error(String(err));
    }
  },
}));
