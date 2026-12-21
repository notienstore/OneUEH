import type { AppConfig } from "@/catalog/types";

export interface AppInfo {
  version: string;
  configPath: string;
  dataDir: string;
  os: string;
}

export interface TabMetaEvent {
  tabId: string;
  url?: string | null;
  title?: string | null;
  loading?: boolean | null;
  error?: string | null;
  evicted?: boolean | null;
}

export interface DownloadToastEvent {
  status: "started" | "finished" | "failed";
  fileName: string;
  path?: string | null;
  url: string;
  sizeBytes?: number | null;
}

export interface AuthStatusEvent {
  provider: "ueh" | "google" | "microsoft";
  state: "signed-in" | "needs-login";
  sourceUrl: string;
  tabId: string;
}

export interface OpenUrlNewTabEvent {
  url: string;
  openerTabId?: string | null;
}

export interface UpdateProgressEvent {
  stage: "downloading" | "verifying" | "installing" | "error";
  message: string;
}

export interface AuthSessionCheckResult {
  ueh: boolean;
  google: boolean;
  microsoft: boolean;
  liveTabChecked: boolean;
  checkedAt: string;
}

export interface AppLockStatus {
  enabled: boolean;
  unlocked: boolean;
  hasPassword: boolean;
  cooldownSecs: number;
}

export interface ShellStatePayload {
  route: string;
  routeLabel: string;
  activeTabId: string | null;
  theme: string;
  railExpanded: boolean;
  compactRail: boolean;
  zenMode: boolean;
  topAutoHidden: boolean;
  adBlockEnabled: boolean;
  authTitle: string;
  authStatusText: string;
  anySignedIn: boolean;
  needsLogin: boolean;
  hasUnreadDownload: boolean;
  pinnedModules: Array<{
    id: string;
    title: string;
    shortTitle: string;
    expandedLabel: string;
    icon: string;
    isActive: boolean;
    isOpen: boolean;
  }>;
  tabs: Array<{
    id: string;
    moduleId: string;
    title: string;
    url: string;
    icon: string;
    loading: boolean;
    zoom: number;
    isBrowser: boolean;
  }>;
  activeModule: {
    id: string;
    shortTitle: string;
    layoutHint: string;
    layoutMode: string;
  } | null;
  downloads: Array<{
    id: string;
    fileName: string;
    url: string;
    path?: string | null;
    status: string;
    sizeBytes?: number | null;
  }>;
}

export interface ShellActionEvent {
  type: string;
  route?: string;
  id?: string;
  tabId?: string;
  url?: string;
  fromId?: string;
  toId?: string;
  zen?: boolean;
  enabled?: boolean;
  delta?: number;
  zoom?: number;
  mode?: string;
}

type UnlistenFn = () => void;

interface WebView2Host {
  postMessage: (message: unknown) => void;
  addEventListener: (type: "message", listener: (ev: { data: unknown }) => void) => void;
  removeEventListener: (type: "message", listener: (ev: { data: unknown }) => void) => void;
}

declare global {
  interface Window {
    chrome?: {
      webview?: WebView2Host;
    };
  }
}

export const isDesktopHost = (): boolean =>
  typeof window !== "undefined" && typeof window.chrome?.webview?.postMessage === "function";

// Kept for backward compatibility across existing imports
export const isTauri = isDesktopHost;

let nextReqId = 1;
let listenerAttached = false;

const pending = new Map<
  number,
  { resolve: (value: unknown) => void; reject: (reason?: unknown) => void }
>();
const eventListeners = new Map<string, Set<(payload: unknown) => void>>();

function ensureHostListener(): void {
  if (listenerAttached || !isDesktopHost()) return;
  listenerAttached = true;

  window.chrome!.webview!.addEventListener("message", (ev) => {
    const raw = ev.data;
    const msg =
      typeof raw === "string"
        ? (JSON.parse(raw) as Record<string, unknown>)
        : (raw as Record<string, unknown>);
    if (!msg || typeof msg !== "object") return;

    if (msg.type === "response" && typeof msg.id === "number") {
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok) {
        entry.resolve(msg.data);
      } else {
        entry.reject(new Error(typeof msg.error === "string" ? msg.error : "Host error"));
      }
      return;
    }

    if (msg.type === "event" && typeof msg.event === "string") {
      const handlers = eventListeners.get(msg.event);
      if (!handlers) return;
      for (const cb of handlers) {
        try {
          cb(msg.payload);
        } catch (err) {
          console.error(`[OneUEH] Event handler failed for ${msg.event}:`, err);
        }
      }
    }
  });
}

function invokeHost<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!isDesktopHost()) {
    return Promise.reject(new Error(`NO_HOST:${cmd}`));
  }
  ensureHostListener();
  const id = nextReqId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {
      resolve: (v) => resolve(v as T),
      reject,
    });
    window.chrome!.webview!.postMessage({ id, cmd, args });
  });
}

function listenHost<T>(eventName: string, cb: (payload: T) => void): Promise<UnlistenFn> {
  if (!isDesktopHost()) return Promise.resolve(() => {});
  ensureHostListener();
  let set = eventListeners.get(eventName);
  if (!set) {
    set = new Set();
    eventListeners.set(eventName, set);
  }
  const wrapped = (p: unknown) => cb(p as T);
  set.add(wrapped);
  return Promise.resolve(() => {
    set?.delete(wrapped);
  });
}

export async function ipcGetAppInfo(): Promise<AppInfo> {
  if (!isDesktopHost()) {
    return {
      version: "2.0.10-web",
      configPath: "localStorage (preview)",
      dataDir: "browser",
      os: "web",
    };
  }
  return invokeHost<AppInfo>("get_app_info");
}

export async function ipcLoadConfig(): Promise<AppConfig | null> {
  if (!isDesktopHost()) {
    try {
      const raw = localStorage.getItem("oneueh_preview_config");
      return raw ? (JSON.parse(raw) as AppConfig) : null;
    } catch {
      return null;
    }
  }
  return invokeHost<AppConfig>("load_config");
}

export async function ipcSaveConfig(config: AppConfig): Promise<AppConfig> {
  if (!isDesktopHost()) {
    const next = { ...config, updatedAt: new Date().toISOString() };
    localStorage.setItem("oneueh_preview_config", JSON.stringify(next));
    return next;
  }
  return invokeHost<AppConfig>("save_config", { config });
}

export async function ipcResetConfig(): Promise<AppConfig> {
  if (!isDesktopHost()) {
    localStorage.removeItem("oneueh_preview_config");
    throw new Error("PREVIEW_RESET");
  }
  return invokeHost<AppConfig>("reset_config");
}

export async function ipcGetAppLockStatus(): Promise<AppLockStatus> {
  if (!isDesktopHost()) {
    return { enabled: false, unlocked: true, hasPassword: false, cooldownSecs: 0 };
  }
  return invokeHost<AppLockStatus>("get_app_lock_status");
}

export async function ipcSetAppLockPassword(
  current: string | null,
  newPassword: string
): Promise<AppLockStatus> {
  if (!isDesktopHost()) {
    return { enabled: true, unlocked: true, hasPassword: true, cooldownSecs: 0 };
  }
  return invokeHost<AppLockStatus>("set_app_lock_password", { current, newPassword });
}

export async function ipcDisableAppLock(current: string): Promise<AppLockStatus> {
  if (!isDesktopHost()) {
    return { enabled: false, unlocked: true, hasPassword: false, cooldownSecs: 0 };
  }
  return invokeHost<AppLockStatus>("disable_app_lock", { current });
}

export async function ipcUnlockApp(password: string): Promise<AppLockStatus> {
  if (!isDesktopHost()) {
    return { enabled: false, unlocked: true, hasPassword: false, cooldownSecs: 0 };
  }
  return invokeHost<AppLockStatus>("unlock_app", { password });
}

export async function ipcClearWebviewData(): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("clear_webview_data");
}

export async function ipcOpenTab(payload: {
  tabId: string;
  url: string;
  title: string;
  zoom: number;
}): Promise<boolean> {
  if (!isDesktopHost()) return true;
  return invokeHost<boolean>("open_tab", payload);
}

export async function ipcActivateTab(tabId: string | null): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("activate_tab", { tabId });
}

export async function ipcCloseTab(tabId: string): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("close_tab", { tabId });
}

export async function ipcTabBack(tabId: string): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("tab_back", { tabId });
}

export async function ipcTabForward(tabId: string): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("tab_forward", { tabId });
}

export async function ipcTabReload(tabId: string): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("tab_reload", { tabId });
}

export async function ipcTabNavigate(tabId: string, url: string): Promise<boolean> {
  if (!isDesktopHost()) return false;
  return invokeHost<boolean>("tab_navigate", { tabId, url });
}

export async function ipcTabSetZoom(tabId: string, zoom: number): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("tab_set_zoom", { tabId, zoom });
}

let lastSentOverlayHidden: boolean | null = null;
let lastSentFullscreen: boolean | null = null;

export function resetChromeIpcCache(): void {
  lastSentOverlayHidden = null;
  lastSentFullscreen = null;
}

export async function ipcUpdateLayoutInsets(_insets: {
  left: number;
  top: number;
  right: number;
  bottom: number;
}): Promise<void> {
  // Native WPF layout manages bounds directly; kept as safe no-op.
}

export async function ipcSetOverlayHidden(hidden: boolean): Promise<void> {
  if (!isDesktopHost()) return;
  if (hidden === lastSentOverlayHidden) return;
  lastSentOverlayHidden = hidden;
  return invokeHost<void>("set_overlay_hidden", { hidden });
}

export async function ipcSetFullscreenShell(fullscreen: boolean): Promise<void> {
  if (!isDesktopHost()) return;
  if (fullscreen === lastSentFullscreen) return;
  lastSentFullscreen = fullscreen;
  return invokeHost<void>("set_fullscreen_shell", { fullscreen });
}

export interface TourDomRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TourDomRectMap = Record<string, TourDomRect>;

export async function ipcStartHomeTour(domRects: TourDomRectMap): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("start_home_tour", { domRects });
}

export async function ipcUpdateTourDomRects(domRects: TourDomRectMap): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("update_tour_dom_rects", { domRects });
}

export async function ipcCloseHomeTour(): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("close_home_tour");
}

export async function ipcSyncShellState(state: ShellStatePayload): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("sync_shell_state", { state });
}

export async function ipcCheckAuthSessions(): Promise<AuthSessionCheckResult> {
  if (!isDesktopHost()) {
    return {
      ueh: false,
      google: false,
      microsoft: false,
      liveTabChecked: false,
      checkedAt: new Date().toISOString(),
    };
  }
  return invokeHost<AuthSessionCheckResult>("check_auth_sessions");
}

export async function ipcOpenExternal(url: string): Promise<void> {
  if (!isDesktopHost()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  return invokeHost<void>("open_external", { url });
}

export async function ipcRevealPath(path: string): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("reveal_path", { path });
}

export async function ipcOpenConfigFolder(): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("open_config_folder");
}

export async function ipcGetDefaultDownloadDir(): Promise<string> {
  if (!isDesktopHost()) return "Downloads (trình duyệt)";
  return invokeHost<string>("get_default_download_dir");
}

export async function ipcOpenDownloadFolder(): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("open_download_folder");
}

export async function ipcOpenDownloadedFile(path: string): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("open_downloaded_file", { path });
}

export async function ipcPickFolder(defaultPath?: string): Promise<string | null> {
  if (!isDesktopHost()) return null;
  return invokeHost<string | null>("pick_folder", { defaultPath });
}

export async function ipcPickJsonFile(): Promise<string | null> {
  if (!isDesktopHost()) return null;
  return invokeHost<string | null>("pick_json_file");
}

export async function ipcSaveJsonFile(defaultFileName = "oneueh-config.json"): Promise<string | null> {
  if (!isDesktopHost()) return null;
  return invokeHost<string | null>("save_json_file", { defaultFileName });
}

export async function ipcWriteExportJson(path: string, content: string): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("write_export_json", { path, content });
}

export async function ipcReadImportJson(path: string): Promise<string> {
  if (!isDesktopHost()) return "";
  return invokeHost<string>("read_import_json", { path });
}

export async function ipcWindowMinimize(): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("window_minimize");
}

export async function ipcWindowDrag(): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("window_drag");
}

export async function ipcWindowToggleMaximize(): Promise<boolean> {
  if (!isDesktopHost()) return false;
  return invokeHost<boolean>("window_toggle_maximize");
}

export async function ipcWindowIsMaximized(): Promise<boolean> {
  if (!isDesktopHost()) return false;
  return invokeHost<boolean>("window_is_maximized");
}

export async function ipcWindowClose(forceQuit = false): Promise<void> {
  if (!isDesktopHost()) return;
  return invokeHost<void>("window_close", { forceQuit });
}

export async function ipcDownloadAndInstallUpdate(
  version: string,
  downloadUrl: string
): Promise<void> {
  if (!isDesktopHost()) {
    throw new Error("Cập nhật trực tiếp chỉ hoạt động trên bản desktop Windows.");
  }
  return invokeHost<void>("download_and_install_update", { version, downloadUrl });
}

export const onTabMeta = (cb: (e: TabMetaEvent) => void): Promise<UnlistenFn> =>
  listenHost<TabMetaEvent>("tab-meta", cb);

export const onDownloadEvent = (cb: (e: DownloadToastEvent) => void): Promise<UnlistenFn> =>
  listenHost<DownloadToastEvent>("download-event", cb);

export const onShellShortcut = (cb: (action: string) => void): Promise<UnlistenFn> =>
  listenHost<string>("shell-shortcut", cb);

export const onWindowMaximized = (cb: (maximized: boolean) => void): Promise<UnlistenFn> =>
  listenHost<boolean>("window-maximized", cb);

export const onAuthStatus = (cb: (e: AuthStatusEvent) => void): Promise<UnlistenFn> =>
  listenHost<AuthStatusEvent>("auth-status", cb);

export const onOpenUrlNewTab = (cb: (e: OpenUrlNewTabEvent) => void): Promise<UnlistenFn> =>
  listenHost<OpenUrlNewTabEvent>("open-url-new-tab", cb);

export const onUpdateProgress = (cb: (e: UpdateProgressEvent) => void): Promise<UnlistenFn> =>
  listenHost<UpdateProgressEvent>("update-progress", cb);

export const onShellAction = (cb: (e: ShellActionEvent) => void): Promise<UnlistenFn> =>
  listenHost<ShellActionEvent>("shell-action", cb);

export const onTourFinished = (cb: () => void): Promise<UnlistenFn> =>
  listenHost<unknown>("tour-finished", () => cb());
