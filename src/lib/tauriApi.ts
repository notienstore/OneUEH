import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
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

export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export async function ipcGetAppInfo(): Promise<AppInfo> {
  if (!isTauri()) {
    return {
      version: "1.0.0-web",
      configPath: "localStorage (preview)",
      dataDir: "browser",
      os: "web",
    };
  }
  return invoke<AppInfo>("get_app_info");
}

export async function ipcLoadConfig(): Promise<AppConfig | null> {
  if (!isTauri()) {
    try {
      const raw = localStorage.getItem("oneueh_preview_config");
      return raw ? (JSON.parse(raw) as AppConfig) : null;
    } catch {
      return null;
    }
  }
  return invoke<AppConfig>("load_config");
}

export async function ipcSaveConfig(config: AppConfig): Promise<AppConfig> {
  if (!isTauri()) {
    const next = { ...config, updatedAt: new Date().toISOString() };
    localStorage.setItem("oneueh_preview_config", JSON.stringify(next));
    return next;
  }
  return invoke<AppConfig>("save_config", { config });
}

export async function ipcResetConfig(): Promise<AppConfig> {
  if (!isTauri()) {
    localStorage.removeItem("oneueh_preview_config");
    throw new Error("PREVIEW_RESET");
  }
  return invoke<AppConfig>("reset_config");
}

export async function ipcGetAppLockStatus(): Promise<AppLockStatus> {
  if (!isTauri()) {
    return { enabled: false, unlocked: true, hasPassword: false, cooldownSecs: 0 };
  }
  return invoke<AppLockStatus>("get_app_lock_status");
}

export async function ipcSetAppLockPassword(
  current: string | null,
  newPassword: string
): Promise<AppLockStatus> {
  if (!isTauri()) {
    return { enabled: true, unlocked: true, hasPassword: true, cooldownSecs: 0 };
  }
  return invoke<AppLockStatus>("set_app_lock_password", { current, newPassword });
}

export async function ipcDisableAppLock(current: string): Promise<AppLockStatus> {
  if (!isTauri()) {
    return { enabled: false, unlocked: true, hasPassword: false, cooldownSecs: 0 };
  }
  return invoke<AppLockStatus>("disable_app_lock", { current });
}

export async function ipcUnlockApp(password: string): Promise<AppLockStatus> {
  if (!isTauri()) {
    return { enabled: false, unlocked: true, hasPassword: false, cooldownSecs: 0 };
  }
  return invoke<AppLockStatus>("unlock_app", { password });
}

export async function ipcClearWebviewData(): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("clear_webview_data");
}

export async function ipcOpenTab(payload: {
  tabId: string;
  url: string;
  title: string;
  zoom: number;
}): Promise<boolean> {
  if (!isTauri()) return true;
  return invoke<boolean>("open_tab", payload);
}

export async function ipcActivateTab(tabId: string | null): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("activate_tab", { tabId });
}

export async function ipcCloseTab(tabId: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("close_tab", { tabId });
}

export async function ipcTabBack(tabId: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("tab_back", { tabId });
}

export async function ipcTabForward(tabId: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("tab_forward", { tabId });
}

export async function ipcTabReload(tabId: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("tab_reload", { tabId });
}

export async function ipcTabNavigate(tabId: string, url: string): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("tab_navigate", { tabId, url });
}

export async function ipcTabSetZoom(tabId: string, zoom: number): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("tab_set_zoom", { tabId, zoom });
}

let lastSentInsetsKey = "";
let lastSentOverlayHidden: boolean | null = null;

export function resetChromeIpcCache(): void {
  lastSentInsetsKey = "";
  lastSentOverlayHidden = null;
}

export async function ipcUpdateLayoutInsets(insets: {
  left: number;
  top: number;
  right: number;
  bottom: number;
}): Promise<void> {
  if (!isTauri()) return;
  const norm = {
    left: Math.max(0, Math.round(insets.left)),
    top: Math.max(0, Math.round(insets.top)),
    right: Math.max(0, Math.round(insets.right)),
    bottom: Math.max(0, Math.round(insets.bottom)),
  };
  const key = `${norm.left},${norm.top},${norm.right},${norm.bottom}`;
  if (key === lastSentInsetsKey) return;
  lastSentInsetsKey = key;
  return invoke<void>("update_layout_insets", { insets: norm });
}

export async function ipcSetOverlayHidden(hidden: boolean): Promise<void> {
  if (!isTauri()) return;
  if (hidden === lastSentOverlayHidden) return;
  lastSentOverlayHidden = hidden;
  return invoke<void>("set_overlay_hidden", { hidden });
}

export async function ipcCheckAuthSessions(): Promise<AuthSessionCheckResult> {
  if (!isTauri()) {
    return {
      ueh: false,
      google: false,
      microsoft: false,
      liveTabChecked: false,
      checkedAt: new Date().toISOString(),
    };
  }
  return invoke<AuthSessionCheckResult>("check_auth_sessions");
}

export async function ipcOpenExternal(url: string): Promise<void> {
  if (!isTauri()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  return invoke<void>("open_external", { url });
}

export async function ipcRevealPath(path: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("reveal_path", { path });
}

export async function ipcOpenConfigFolder(): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("open_config_folder");
}

export async function ipcGetDefaultDownloadDir(): Promise<string> {
  if (!isTauri()) return "Downloads (trình duyệt)";
  return invoke<string>("get_default_download_dir");
}

export async function ipcOpenDownloadFolder(): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("open_download_folder");
}

export async function ipcOpenDownloadedFile(path: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("open_downloaded_file", { path });
}

export async function ipcWriteExportJson(path: string, content: string): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("write_export_json", { path, content });
}

export async function ipcReadImportJson(path: string): Promise<string> {
  if (!isTauri()) return "";
  return invoke<string>("read_import_json", { path });
}

export async function ipcWindowMinimize(): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("window_minimize");
}

export async function ipcWindowToggleMaximize(): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("window_toggle_maximize");
}

export async function ipcWindowIsMaximized(): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("window_is_maximized");
}

export async function ipcWindowClose(forceQuit = false): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("window_close", { forceQuit });
}

export async function ipcDownloadAndInstallUpdate(
  version: string,
  downloadUrl: string
): Promise<void> {
  if (!isTauri()) {
    throw new Error("Cập nhật trực tiếp chỉ hoạt động trên bản desktop Windows.");
  }
  return invoke<void>("download_and_install_update", { version, downloadUrl });
}

export async function onTabMeta(cb: (e: TabMetaEvent) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<TabMetaEvent>("tab-meta", (ev) => cb(ev.payload));
}

export async function onDownloadEvent(cb: (e: DownloadToastEvent) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<DownloadToastEvent>("download-event", (ev) => cb(ev.payload));
}

export async function onShellShortcut(cb: (action: string) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<string>("shell-shortcut", (ev) => cb(ev.payload));
}

export async function onWindowMaximized(cb: (maximized: boolean) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<boolean>("window-maximized", (ev) => cb(ev.payload));
}

export async function onAuthStatus(cb: (e: AuthStatusEvent) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<AuthStatusEvent>("auth-status", (ev) => cb(ev.payload));
}

export async function onOpenUrlNewTab(cb: (e: OpenUrlNewTabEvent) => void): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<OpenUrlNewTabEvent>("open-url-new-tab", (ev) => cb(ev.payload));
}

export async function onUpdateProgress(
  cb: (e: UpdateProgressEvent) => void
): Promise<UnlistenFn> {
  if (!isTauri()) return () => {};
  return listen<UpdateProgressEvent>("update-progress", (ev) => cb(ev.payload));
}

export async function ipcOpenFloatingPopup(
  kind: "downloads" | "menu",
  anchorRight: number,
  anchorBottom: number,
  width: number,
  height: number,
  toggle = false
): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("open_floating_popup", {
    kind,
    anchorRight,
    anchorBottom,
    width,
    height,
    toggle,
  });
}

export async function ipcCloseFloatingPopup(): Promise<void> {
  if (!isTauri()) return;
  return invoke<void>("close_floating_popup");
}
