using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Windows;
using Microsoft.Win32;
using OneUEH.Core;

namespace OneUEH.App.Services;

public sealed class HostBridge
{
    private readonly MainWindow _window;
    private readonly TabManager _tabs;
    private readonly AppLockService _appLock;

    public HostBridge(MainWindow window, TabManager tabs, AppLockService appLock)
    {
        _window = window;
        _tabs = tabs;
        _appLock = appLock;

        _tabs.TabMeta += ev => Emit("tab-meta", ev);
        _tabs.DownloadEvent += ev => Emit("download-event", ev);
        _tabs.AuthStatus += ev => Emit("auth-status", ev);
        _tabs.OpenUrlNewTab += ev => Emit("open-url-new-tab", ev);
        _tabs.ShellShortcut += action => Emit("shell-shortcut", action);
    }

    public void Emit(string eventName, object? payload)
    {
        _window.Dispatcher.InvokeAsync(() =>
        {
            var core = _tabs.ShellCore;
            if (core is null)
                return;
            var envelope = new
            {
                type = "event",
                @event = eventName,
                payload,
            };
            core.PostWebMessageAsJson(JsonSerializer.Serialize(envelope, ConfigStore.JsonOptions));
        });
    }

    public void EmitShellAction(object actionPayload) => Emit("shell-action", actionPayload);

    public async void HandleMessageJson(object rawObj)
    {
        if (rawObj is not string rawJson)
            return;

        long id = 0;
        string cmd = string.Empty;
        JsonElement args = default;

        try
        {
            using var doc = JsonDocument.Parse(rawJson);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
                return;
            if (!root.TryGetProperty("id", out var idEl) || !idEl.TryGetInt64(out id))
                return;
            if (!root.TryGetProperty("cmd", out var cmdEl))
                return;
            cmd = cmdEl.GetString() ?? string.Empty;
            if (root.TryGetProperty("args", out var argsEl))
                args = argsEl.Clone();
        }
        catch
        {
            return;
        }

        try
        {
            var result = await DispatchAsync(cmd, args);
            SendResponse(id, ok: true, data: result, error: null);
        }
        catch (Exception ex)
        {
            SendResponse(id, ok: false, data: null, error: ex.Message);
        }
    }

    private void SendResponse(long id, bool ok, object? data, string? error)
    {
        _window.Dispatcher.InvokeAsync(() =>
        {
            var core = _tabs.ShellCore;
            if (core is null)
                return;
            var payload = new
            {
                type = "response",
                id,
                ok,
                data,
                error,
            };
            core.PostWebMessageAsJson(JsonSerializer.Serialize(payload, ConfigStore.JsonOptions));
        });
    }

    private async Task<object?> DispatchAsync(string cmd, JsonElement args)
    {
        switch (cmd)
        {
            case "get_app_info":
                return new AppInfo
                {
                    Version = typeof(MainWindow).Assembly.GetName().Version?.ToString(3) ?? "2.0.10",
                    ConfigPath = ConfigStore.ConfigFilePath(),
                    DataDir = ConfigStore.AppWebViewDataDir(),
                    Os = "windows",
                };

            case "load_config":
                return await Task.Run(() => ConfigStore.LoadConfigFrom(ConfigStore.ConfigFilePath()));

            case "save_config":
            {
                var incoming = args.GetProperty("config").Deserialize<AppConfig>(ConfigStore.JsonOptions)
                               ?? new AppConfig();
                var saved = await Task.Run(() => ConfigStore.SaveConfigPreservingAppLock(incoming));
                _tabs.UpdatePreferences(
                    saved.Preferences.MaxLiveViews,
                    saved.Preferences.DownloadDir,
                    saved.Preferences.AutoOpenDownloadFolder,
                    saved.Preferences.AdBlockEnabled);
                _window.ApplyThemePreference(saved.Preferences.Theme);
                return saved;
            }

            case "reset_config":
            {
                var saved = await Task.Run(() => ConfigStore.ResetConfigPreservingAppLock());
                _tabs.UpdatePreferences(
                    saved.Preferences.MaxLiveViews,
                    saved.Preferences.DownloadDir,
                    saved.Preferences.AutoOpenDownloadFolder,
                    saved.Preferences.AdBlockEnabled);
                _window.ApplyThemePreference(saved.Preferences.Theme);
                return saved;
            }

            case "get_app_lock_status":
                return _appLock.GetStatus();

            case "set_app_lock_password":
            {
                var current = GetOptionalString(args, "current");
                var newPassword = GetRequiredString(args, "newPassword");
                return await Task.Run(() => _appLock.SetPassword(current, newPassword));
            }

            case "disable_app_lock":
            {
                var current = GetRequiredString(args, "current");
                return await Task.Run(() => _appLock.Disable(current));
            }

            case "unlock_app":
            {
                var password = GetRequiredString(args, "password");
                return await Task.Run(() => _appLock.VerifyAndUnlock(password));
            }

            case "clear_webview_data":
            {
                _tabs.CloseAllTabs();
                if (_tabs.ShellCore is not null)
                {
                    try
                    {
                        // Preserve LocalStorage/IndexedDB for internal https://oneueh.local shell
                        // (onboarding flag, tour state, download history) while wiping cookies,
                        // cache, saved passwords, and autofill used by external UEH portals.
                        const Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds kinds =
                            Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds.Cookies
                            | Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds.DiskCache
                            | Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds.CacheStorage
                            | Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds.PasswordAutosave
                            | Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds.GeneralAutofill
                            | Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds.DownloadHistory;
                        await _tabs.ShellCore.Profile.ClearBrowsingDataAsync(kinds);
                    }
                    catch
                    {
                        // Best-effort clear while host remains alive
                    }
                }
                return null;
            }

            case "open_tab":
            {
                var tabId = GetRequiredString(args, "tabId");
                var url = GetRequiredString(args, "url");
                var title = GetOptionalString(args, "title") ?? "Tab";
                var zoom = GetOptionalDouble(args, "zoom") ?? 0.9;
                return await _tabs.OpenOrActivateAsync(tabId, url, title, zoom);
            }

            case "activate_tab":
                _tabs.ActivateTab(GetOptionalString(args, "tabId"));
                return null;

            case "close_tab":
                _tabs.CloseTab(GetRequiredString(args, "tabId"));
                return null;

            case "tab_back":
                _tabs.GoBack(GetRequiredString(args, "tabId"));
                return null;

            case "tab_forward":
                _tabs.GoForward(GetRequiredString(args, "tabId"));
                return null;

            case "tab_reload":
                _tabs.Reload(GetRequiredString(args, "tabId"));
                return null;

            case "tab_navigate":
                return _tabs.NavigateTab(GetRequiredString(args, "tabId"), GetRequiredString(args, "url"));

            case "tab_set_zoom":
                _tabs.SetZoom(GetRequiredString(args, "tabId"), GetOptionalDouble(args, "zoom") ?? 0.9);
                return null;

            case "update_layout_insets":
                // Native WPF layout sizes content grid automatically (no SetBounds feedback loop!).
                return null;

            case "set_overlay_hidden":
                _tabs.SetOverlayHidden(GetOptionalBool(args, "hidden") ?? true);
                return null;

            case "set_fullscreen_shell":
                _window.SetFullscreenShell(GetOptionalBool(args, "fullscreen") ?? false);
                return null;

            case "start_home_tour":
            {
                var rects = ParseTourDomRects(args);
                _window.StartHomeTour(rects);
                return null;
            }

            case "update_tour_dom_rects":
            {
                var rects = ParseTourDomRects(args);
                _window.UpdateTourDomRects(rects);
                return null;
            }

            case "close_home_tour":
                _window.CloseHomeTour();
                return null;

            case "sync_shell_state":
            {
                if (args.TryGetProperty("state", out var stateEl))
                {
                    var state = stateEl.Deserialize<ShellStateDto>(ConfigStore.JsonOptions);
                    if (state is not null)
                        _window.UpdateShellState(state);
                }
                return null;
            }

            case "check_auth_sessions":
                return await _tabs.CheckAuthSessionsAsync();

            case "open_external":
                TabManager.OpenExternalHttp(GetRequiredString(args, "url"));
                return null;

            case "reveal_path":
                TabManager.RevealPath(GetRequiredString(args, "path"));
                return null;

            case "open_config_folder":
                TabManager.OpenFolder(ConfigStore.AppConfigDir());
                return null;

            case "get_default_download_dir":
                return ConfigStore.DefaultDownloadDir();

            case "open_download_folder":
            {
                var cfg = ConfigStore.LoadConfigFrom(ConfigStore.ConfigFilePath());
                var custom = cfg.Preferences.DownloadDir?.Trim();
                var dir = !string.IsNullOrEmpty(custom) && Directory.Exists(custom)
                    ? custom
                    : ConfigStore.DefaultDownloadDir();
                if (string.IsNullOrEmpty(dir))
                    throw new InvalidOperationException("Không xác định được thư mục Downloads.");
                TabManager.OpenFolder(dir);
                return null;
            }

            case "open_downloaded_file":
                TabManager.OpenFile(GetRequiredString(args, "path"));
                return null;

            case "pick_folder":
            {
                var defaultPath = GetOptionalString(args, "defaultPath");
                var dlg = new OpenFolderDialog
                {
                    Title = "Chọn thư mục lưu tệp tải xuống",
                    Multiselect = false,
                };
                if (!string.IsNullOrWhiteSpace(defaultPath) && Directory.Exists(defaultPath))
                    dlg.InitialDirectory = defaultPath;
                return dlg.ShowDialog(_window) == true ? dlg.FolderName : null;
            }

            case "pick_json_file":
            {
                var dlg = new OpenFileDialog
                {
                    Title = "Chọn tệp cấu hình OneUEH (.json)",
                    Filter = "Tệp JSON (*.json)|*.json",
                    Multiselect = false,
                };
                return dlg.ShowDialog(_window) == true ? dlg.FileName : null;
            }

            case "save_json_file":
            {
                var defaultName = GetOptionalString(args, "defaultFileName") ?? "oneueh-config.json";
                var dlg = new SaveFileDialog
                {
                    Title = "Xuất cấu hình OneUEH (.json)",
                    Filter = "Tệp JSON (*.json)|*.json",
                    FileName = defaultName,
                    DefaultExt = ".json",
                };
                return dlg.ShowDialog(_window) == true ? dlg.FileName : null;
            }

            case "write_export_json":
            {
                var path = GetRequiredString(args, "path");
                var content = GetRequiredString(args, "content");
                if (!string.Equals(Path.GetExtension(path), ".json", StringComparison.OrdinalIgnoreCase))
                    throw new InvalidOperationException("Chỉ cho phép xuất tệp định dạng .json.");
                using var _ = JsonDocument.Parse(content);
                await File.WriteAllTextAsync(path, content);
                return null;
            }

            case "read_import_json":
            {
                var path = GetRequiredString(args, "path");
                if (!string.Equals(Path.GetExtension(path), ".json", StringComparison.OrdinalIgnoreCase))
                    throw new InvalidOperationException("Chỉ cho phép nhập tệp định dạng .json.");
                var info = new FileInfo(path);
                if (info.Length > 2 * 1024 * 1024)
                    throw new InvalidOperationException("Tệp cấu hình quá lớn (tối đa 2 MB).");
                return await File.ReadAllTextAsync(path);
            }

            case "window_minimize":
                _window.WindowState = WindowState.Minimized;
                return null;

            case "window_drag":
                _window.StartNativeDrag();
                return null;

            case "window_toggle_maximize":
                _window.WindowState = _window.WindowState == WindowState.Maximized
                    ? WindowState.Normal
                    : WindowState.Maximized;
                return _window.WindowState == WindowState.Maximized;

            case "window_is_maximized":
                return _window.WindowState == WindowState.Maximized;

            case "window_close":
            {
                var forceQuit = GetOptionalBool(args, "forceQuit") ?? false;
                if (forceQuit)
                    await _window.QuitCleanlyAsync();
                else
                    _window.HandleCloseRequest();
                return null;
            }

            case "download_and_install_update":
            {
                var version = GetRequiredString(args, "version");
                var url = GetRequiredString(args, "downloadUrl");
                var installerPath = await UpdateService.DownloadInstallerAsync(
                    version,
                    url,
                    ev => Emit("update-progress", ev));

                Emit("update-progress", new UpdateProgressEvent
                {
                    Stage = "installing",
                    Message = "Đang mở trình cập nhật — vui lòng không mở lại app…",
                });

                var exePath = Process.GetCurrentProcess().MainModule?.FileName ?? Environment.ProcessPath ?? string.Empty;
                var pid = Environment.ProcessId;
                var isDark = Application.Current is App app && app.IsDarkTheme;
                _tabs.CloseAllTabs();
                await Task.Delay(320);
                UpdateService.LaunchInstallerAndScheduleRelaunch(installerPath, exePath, version, pid, isDark);
                // Give the native WinForms splash card time to paint before shutting down old app.
                await Task.Delay(650);
                _window.ForceExitApp();
                return null;
            }

            default:
                throw new InvalidOperationException($"Lệnh không được hỗ trợ: {cmd}");
        }
    }

    private static Dictionary<string, Rect> ParseTourDomRects(JsonElement args)
    {
        var result = new Dictionary<string, Rect>(StringComparer.Ordinal);
        if (args.ValueKind != JsonValueKind.Object || !args.TryGetProperty("domRects", out var map) || map.ValueKind != JsonValueKind.Object)
            return result;
        foreach (var prop in map.EnumerateObject())
        {
            if (prop.Value.ValueKind != JsonValueKind.Object) continue;
            var x = GetOptionalDouble(prop.Value, "x") ?? 0;
            var y = GetOptionalDouble(prop.Value, "y") ?? 0;
            var w = GetOptionalDouble(prop.Value, "width") ?? 0;
            var h = GetOptionalDouble(prop.Value, "height") ?? 0;
            if (w > 0 && h > 0 && double.IsFinite(x) && double.IsFinite(y) && double.IsFinite(w) && double.IsFinite(h))
                result[prop.Name] = new Rect(x, y, w, h);
        }
        return result;
    }

    private static string GetRequiredString(JsonElement obj, string name)
    {
        if (obj.ValueKind == JsonValueKind.Object && obj.TryGetProperty(name, out var el) && el.ValueKind == JsonValueKind.String)
            return el.GetString() ?? string.Empty;
        throw new InvalidOperationException($"Thiếu tham số bắt buộc: {name}");
    }

    private static string? GetOptionalString(JsonElement obj, string name) =>
        obj.ValueKind == JsonValueKind.Object && obj.TryGetProperty(name, out var el) && el.ValueKind == JsonValueKind.String
            ? el.GetString()
            : null;

    private static double? GetOptionalDouble(JsonElement obj, string name) =>
        obj.ValueKind == JsonValueKind.Object && obj.TryGetProperty(name, out var el) && el.TryGetDouble(out var d)
            ? d
            : null;

    private static bool? GetOptionalBool(JsonElement obj, string name) =>
        obj.ValueKind == JsonValueKind.Object && obj.TryGetProperty(name, out var el) && el.ValueKind is JsonValueKind.True or JsonValueKind.False
            ? el.GetBoolean()
            : null;
}
