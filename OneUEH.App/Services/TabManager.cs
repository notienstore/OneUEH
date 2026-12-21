using System.Diagnostics;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using OneUEH.Core;

namespace OneUEH.App.Services;

public sealed class TabManager : IDisposable
{
    public const string VirtualHostName = "oneueh.local";
    public const string ShellOrigin = "https://oneueh.local";

    private sealed class LiveTab
    {
        public required string TabId { get; init; }
        public required WebView2 View { get; init; }
        public required string Url { get; set; }
        public required string Title { get; set; }
        public double Zoom { get; set; } = 0.9;
        public ImageSource? Favicon { get; set; }
    }

    private readonly Grid _hostGrid;
    private readonly WebView2 _shellView;
    private readonly Dictionary<string, LiveTab> _tabs = new(StringComparer.Ordinal);
    private readonly LinkedList<string> _lru = new();

    private CoreWebView2Environment? _environment;
    private bool _extensionInitialized;
    private string? _adGuardExtensionId;
    private string? _activeTabId;
    private string? _lastVisibleTabId;
    private bool _overlayHidden = true;
    private int _maxLiveViews;
    private string _downloadDir;
    private bool _autoOpenDownloadFolder;
    private bool _adBlockEnabled;

    public event Action<TabMetaEvent>? TabMeta;
    public event Action<DownloadToastEvent>? DownloadEvent;
    public event Action<AuthStatusEvent>? AuthStatus;
    public event Action<OpenUrlNewTabEvent>? OpenUrlNewTab;
    public event Action<string, ImageSource>? FaviconUpdated;
    public event Action<string>? ShellShortcut;
    public event Action<string>? DownloadStartedWhileWebVisible;

    public TabManager(Grid hostGrid, WebView2 shellView, AppConfig initialConfig)
    {
        _hostGrid = hostGrid;
        _shellView = shellView;
        _maxLiveViews = Math.Clamp(initialConfig.Preferences.MaxLiveViews, 2, 12);
        _downloadDir = initialConfig.Preferences.DownloadDir ?? string.Empty;
        _autoOpenDownloadFolder = initialConfig.Preferences.AutoOpenDownloadFolder;
        _adBlockEnabled = initialConfig.Preferences.AdBlockEnabled;
    }

    public CoreWebView2? ShellCore => _shellView.CoreWebView2;

    public ImageSource? GetTabFavicon(string tabId) =>
        _tabs.TryGetValue(tabId, out var t) ? t.Favicon : null;

    public void UpdatePreferences(int maxLiveViews, string downloadDir, bool autoOpenDownloadFolder, bool adBlockEnabled)
    {
        _maxLiveViews = Math.Clamp(maxLiveViews, 2, 12);
        _downloadDir = downloadDir ?? string.Empty;
        _autoOpenDownloadFolder = autoOpenDownloadFolder;
        if (_adBlockEnabled != adBlockEnabled)
        {
            _adBlockEnabled = adBlockEnabled;
            _ = ApplyAdBlockStateAsync(adBlockEnabled);
        }
    }

    public async Task InitializeShellAsync(Action<object> onShellMessage)
    {
        // Retry transiently failing WebView2 init (e.g. old msedgewebview2 releasing lockfile right after update
        // or Edge WebView2 Runtime self-updating in the background).
        const int maxAttempts = 5;
        Exception? lastError = null;
        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                var env = await EnsureEnvironmentAsync();
                await _shellView.EnsureCoreWebView2Async(env);
                lastError = null;
                break;
            }
            catch (Exception ex)
            {
                lastError = ex;
                _environment = null;
                if (attempt < maxAttempts)
                    await Task.Delay(400 * attempt);
            }
        }
        if (lastError is not null || _shellView.CoreWebView2 is null)
            throw lastError ?? new InvalidOperationException("WebView2 Core chưa sẵn sàng.");

        var core = _shellView.CoreWebView2;

        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.Settings.IsPasswordAutosaveEnabled = false;

        var webRoot = ResolveWebRootDir();
        core.SetVirtualHostNameToFolderMapping(
            VirtualHostName,
            webRoot,
            CoreWebView2HostResourceAccessKind.Allow);

        // Strictly scope WebMessageReceived to our bundled local origin
        core.WebMessageReceived += (_, e) =>
        {
            if (e.Source is null || !e.Source.StartsWith(ShellOrigin, StringComparison.OrdinalIgnoreCase))
                return;
            try
            {
                onShellMessage(e.WebMessageAsJson);
            }
            catch
            {
                // Ignore malformed messages
            }
        };

        // Block unexpected navigations inside internal shell webview
        core.NavigationStarting += (_, e) =>
        {
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri))
                return;
            if (uri.Host.Equals(VirtualHostName, StringComparison.OrdinalIgnoreCase))
                return;
            if (uri.Scheme is "http" or "https")
            {
                e.Cancel = true;
                OpenExternalHttp(uri.ToString());
            }
        };

        core.NewWindowRequested += (_, e) =>
        {
            e.Handled = true;
            if (Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) && UrlGuard.IsSafeHttpUrl(uri.ToString()))
                OpenExternalHttp(uri.ToString());
        };

        await EnsureAdGuardExtensionAsync(core.Profile);
        _shellView.Visibility = Visibility.Visible;
        core.Navigate($"{ShellOrigin}/index.html?embedded=1");
    }

    public async Task<bool> OpenOrActivateAsync(string tabId, string url, string title, double zoom)
    {
        if (!UrlGuard.IsSafeHttpUrl(url))
            throw new InvalidOperationException("URL không hợp lệ (chỉ hỗ trợ http:// hoặc https://).");

        if (_tabs.ContainsKey(tabId))
        {
            ActivateTab(tabId);
            return false;
        }

        // Evict LRU tabs over limit
        while (_tabs.Count >= _maxLiveViews && _lru.First is not null)
        {
            var oldestId = _lru.First.Value;
            _lru.RemoveFirst();
            if (_tabs.Remove(oldestId, out var oldTab))
            {
                DisposeTabView(oldTab.View);
                TabMeta?.Invoke(new TabMetaEvent
                {
                    TabId = oldestId,
                    Loading = false,
                    Evicted = true,
                });
            }
        }

        var env = await EnsureEnvironmentAsync();
        var clampedZoom = Math.Clamp(zoom, 0.7, 1.5);
        var wv = new WebView2
        {
            Visibility = Visibility.Collapsed,
        };
        _hostGrid.Children.Add(wv);

        await wv.EnsureCoreWebView2Async(env);
        var core = wv.CoreWebView2!;
        ConfigureExternalWebView(wv, core, tabId, clampedZoom);
        await EnsureAdGuardExtensionAsync(core.Profile);

        var live = new LiveTab
        {
            TabId = tabId,
            View = wv,
            Url = url,
            Title = title,
            Zoom = clampedZoom,
        };
        _tabs[tabId] = live;
        TouchLru(tabId);
        _activeTabId = tabId;

        SyncVisibility();
        core.Navigate(url);
        return true;
    }

    public void ActivateTab(string? tabId)
    {
        _activeTabId = tabId;
        if (tabId is not null && _tabs.ContainsKey(tabId))
            TouchLru(tabId);
        SyncVisibility();
    }

    public void CloseTab(string tabId)
    {
        RemoveFromLru(tabId);
        if (_activeTabId == tabId)
            _activeTabId = null;

        if (_tabs.Remove(tabId, out var tab))
            DisposeTabView(tab.View);

        SyncVisibility();
    }

    public void CloseAllTabs()
    {
        _lru.Clear();
        _activeTabId = null;
        var all = _tabs.Values.ToList();
        _tabs.Clear();
        foreach (var tab in all)
            DisposeTabView(tab.View);
        SyncVisibility();
    }

    public void SetOverlayHidden(bool hidden)
    {
        if (_overlayHidden == hidden)
            return;
        _overlayHidden = hidden;
        SyncVisibility();
    }

    public bool IsOverlayHidden => _overlayHidden;

    public bool NavigateTab(string tabId, string url)
    {
        if (!UrlGuard.IsSafeHttpUrl(url))
            throw new InvalidOperationException("URL không hợp lệ (chỉ hỗ trợ http:// hoặc https://).");
        if (!_tabs.TryGetValue(tabId, out var tab) || tab.View.CoreWebView2 is null)
            return false;
        tab.Url = url;
        tab.View.CoreWebView2.Navigate(url);
        return true;
    }

    public void GoBack(string tabId)
    {
        if (_tabs.TryGetValue(tabId, out var tab) && tab.View.CoreWebView2 is { CanGoBack: true } core)
            core.GoBack();
    }

    public void GoForward(string tabId)
    {
        if (_tabs.TryGetValue(tabId, out var tab) && tab.View.CoreWebView2 is { CanGoForward: true } core)
            core.GoForward();
    }

    public void Reload(string tabId)
    {
        if (_tabs.TryGetValue(tabId, out var tab) && tab.View.CoreWebView2 is not null)
            tab.View.CoreWebView2.Reload();
    }

    public void SetZoom(string tabId, double zoom)
    {
        var clamped = Math.Clamp(zoom, 0.7, 1.5);
        if (_tabs.TryGetValue(tabId, out var tab))
        {
            tab.Zoom = clamped;
            tab.View.ZoomFactor = clamped;
        }
    }

    public async Task<AuthSessionCheckResult> CheckAuthSessionsAsync()
    {
        var sampleCore = _shellView.CoreWebView2
                         ?? (_activeTabId is not null && _tabs.TryGetValue(_activeTabId, out var act) ? act.View.CoreWebView2 : null)
                         ?? _tabs.Values.FirstOrDefault()?.View.CoreWebView2;

        if (sampleCore is null)
        {
            return new AuthSessionCheckResult
            {
                LiveTabChecked = false,
                CheckedAt = DateTimeOffset.UtcNow.ToString("O"),
            };
        }

        var cm = sampleCore.CookieManager;
        var now = DateTimeOffset.UtcNow;

        async Task<bool> CheckAsync(string provider, string[] urls)
        {
            foreach (var raw in urls)
            {
                try
                {
                    var cookies = await cm.GetCookiesAsync(raw);
                    if (cookies.Any(c =>
                            UrlGuard.IsSessionCookieName(provider, c.Name)
                            && (c.IsSession || c.Expires > now.UtcDateTime)))
                    {
                        return true;
                    }
                }
                catch
                {
                    // Ignore individual domain query failure
                }
            }
            return false;
        }

        var ueh = await CheckAsync("ueh", ["https://loginst.ueh.edu.vn/", "https://student.ueh.edu.vn/", "https://lms.ueh.edu.vn/"]);
        var google = await CheckAsync("google", ["https://mail.google.com/", "https://accounts.google.com/"]);
        var microsoft = await CheckAsync("microsoft", ["https://login.microsoftonline.com/", "https://teams.microsoft.com/"]);

        return new AuthSessionCheckResult
        {
            Ueh = ueh,
            Google = google,
            Microsoft = microsoft,
            LiveTabChecked = true,
            CheckedAt = DateTimeOffset.UtcNow.ToString("O"),
        };
    }

    private void ConfigureExternalWebView(WebView2 view, CoreWebView2 core, string tabId, double zoom)
    {
        core.Settings.IsGeneralAutofillEnabled = true;
        core.Settings.IsPasswordAutosaveEnabled = true;
        core.Settings.AreDevToolsEnabled = true;
        core.Settings.IsZoomControlEnabled = true;
        core.Settings.IsStatusBarEnabled = true;

        // Apply directly to the new WebView2 instance (previously skipped because _tabs[tabId] was added after this call).
        view.ZoomFactor = zoom;

        // Enable user-initiated ClipboardRead, drag/drop, context-menu & smart fallback image paste (zero IPC to remote sites).
        ClipboardImageHelper.Attach(view, core);

        // Forward core app shortcuts when focus sits inside external WebView2
        core.DocumentTitleChanged += (_, _) =>
        {
            var title = core.DocumentTitle;
            if (string.IsNullOrWhiteSpace(title))
                return;
            if (_tabs.TryGetValue(tabId, out var t))
                t.Title = title;
            TabMeta?.Invoke(new TabMetaEvent { TabId = tabId, Title = title });
        };

        core.SourceChanged += (_, _) =>
        {
            var raw = core.Source;
            if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri))
                return;
            if (uri.Scheme is "http" or "https")
            {
                if (_tabs.TryGetValue(tabId, out var t))
                    t.Url = raw;
                TabMeta?.Invoke(new TabMetaEvent { TabId = tabId, Url = raw });
                EmitAuthIfClassified(uri, tabId);
            }
        };

        core.NavigationStarting += (_, e) =>
        {
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri))
                return;
            if (UrlGuard.IsExternalOsScheme(uri.Scheme))
            {
                e.Cancel = true;
                OpenOsUri(uri);
                return;
            }
            if (uri.Scheme is not ("http" or "https" or "about" or "blob" or "data"))
            {
                e.Cancel = true;
                return;
            }
            TabMeta?.Invoke(new TabMetaEvent { TabId = tabId, Loading = true, Url = uri.Scheme is "http" or "https" ? e.Uri : null });
        };

        core.NavigationCompleted += (_, _) =>
        {
            var raw = core.Source;
            TabMeta?.Invoke(new TabMetaEvent
            {
                TabId = tabId,
                Loading = false,
                Url = Uri.TryCreate(raw, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https" ? raw : null,
            });
            if (Uri.TryCreate(raw, UriKind.Absolute, out var doneUri))
                EmitAuthIfClassified(doneUri, tabId);
        };

        core.FaviconChanged += async (_, _) =>
        {
            try
            {
                using var stream = await core.GetFaviconAsync(CoreWebView2FaviconImageFormat.Png);
                if (stream is null || stream.Length == 0)
                    return;
                using var ms = new MemoryStream();
                await stream.CopyToAsync(ms);
                ms.Position = 0;
                var bmp = new BitmapImage();
                bmp.BeginInit();
                bmp.CacheOption = BitmapCacheOption.OnLoad;
                bmp.StreamSource = ms;
                bmp.EndInit();
                bmp.Freeze();
                if (_tabs.TryGetValue(tabId, out var t))
                    t.Favicon = bmp;
                FaviconUpdated?.Invoke(tabId, bmp);
            }
            catch
            {
                // Ignore transient favicon fetch errors
            }
        };

        core.NewWindowRequested += async (_, e) =>
        {
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri))
                return;
            if (UrlGuard.IsExternalOsScheme(uri.Scheme))
            {
                e.Handled = true;
                OpenOsUri(uri);
                return;
            }
            if (UrlGuard.IsSafeInlineNewWindowUrl(uri))
                return;

            if (UrlGuard.ShouldOpenPopupWindow(uri, e.WindowFeatures.HasSize))
            {
                var deferral = e.GetDeferral();
                try
                {
                    var env = await EnsureEnvironmentAsync();
                    var popup = new PopupWindow(
                        env,
                        e.WindowFeatures,
                        u => OpenUrlNewTab?.Invoke(new OpenUrlNewTabEvent { Url = u.ToString(), OpenerTabId = tabId }),
                        HandleDownloadAsync);
                    popup.Show();
                    await popup.InitializeAsync();
                    if (popup.CoreWebView is not null)
                    {
                        e.NewWindow = popup.CoreWebView;
                        e.Handled = true;
                    }
                }
                finally
                {
                    deferral.Complete();
                }
                return;
            }

            if (uri.Scheme is "http" or "https")
            {
                e.Handled = true;
                OpenUrlNewTab?.Invoke(new OpenUrlNewTabEvent { Url = uri.ToString(), OpenerTabId = tabId });
            }
        };

        core.DownloadStarting += async (_, e) => await HandleDownloadAsync(core, e);

        // Allow hotkeys (Ctrl+K, Ctrl+T, Ctrl+W, Ctrl+R, F5, F11, Alt+S, Alt+T, Ctrl+,) inside web tabs
        view.PreviewKeyDown += (_, e) =>
        {
            var action = ShortcutMapper.MapKeyEvent(e);
            if (action is not null)
            {
                e.Handled = true;
                ShellShortcut?.Invoke(action);
            }
        };
    }

    private Task HandleDownloadAsync(CoreWebView2 core, CoreWebView2DownloadStartingEventArgs e)
    {
        var customDir = _downloadDir.Trim();
        var targetDir = !string.IsNullOrEmpty(customDir) && Directory.Exists(customDir)
            ? customDir
            : ConfigStore.DefaultDownloadDir();

        var fileName = Path.GetFileName(e.ResultFilePath);
        if (string.IsNullOrWhiteSpace(fileName))
            fileName = "tep-tai-ve";

        if (!string.IsNullOrEmpty(targetDir))
        {
            Directory.CreateDirectory(targetDir);
            var candidate = Path.Combine(targetDir, fileName);
            e.ResultFilePath = candidate;
        }

        var fullPath = e.ResultFilePath;
        var sourceUrl = e.DownloadOperation.Uri ?? string.Empty;

        DownloadEvent?.Invoke(new DownloadToastEvent
        {
            Status = "started",
            FileName = fileName,
            Path = fullPath,
            Url = sourceUrl,
            SizeBytes = null,
        });

        if (!_overlayHidden)
            DownloadStartedWhileWebVisible?.Invoke(fileName);

        var op = e.DownloadOperation;
        op.StateChanged += (_, _) =>
        {
            if (op.State == CoreWebView2DownloadState.Completed)
            {
                long? size = File.Exists(fullPath) ? new FileInfo(fullPath).Length : null;
                if (_autoOpenDownloadFolder && File.Exists(fullPath))
                    RevealPath(fullPath);

                DownloadEvent?.Invoke(new DownloadToastEvent
                {
                    Status = "finished",
                    FileName = fileName,
                    Path = fullPath,
                    Url = sourceUrl,
                    SizeBytes = size,
                });
            }
            else if (op.State == CoreWebView2DownloadState.Interrupted)
            {
                DownloadEvent?.Invoke(new DownloadToastEvent
                {
                    Status = "failed",
                    FileName = fileName,
                    Path = fullPath,
                    Url = sourceUrl,
                    SizeBytes = null,
                });
            }
        };

        return Task.CompletedTask;
    }

    public void FocusActiveWebView()
    {
        if (_overlayHidden || _activeTabId is null)
            return;
        if (_tabs.TryGetValue(_activeTabId, out var tab) && tab.View.Visibility == Visibility.Visible)
        {
            tab.View.Focus();
            tab.View.MoveFocus(new System.Windows.Input.TraversalRequest(System.Windows.Input.FocusNavigationDirection.First));
        }
    }

    private void SyncVisibility()
    {
        var showShell = _overlayHidden || _activeTabId is null || !_tabs.ContainsKey(_activeTabId);
        var wasShellHidden = _shellView.Visibility != Visibility.Visible;
        _shellView.Visibility = showShell ? Visibility.Visible : Visibility.Collapsed;

        foreach (var kvp in _tabs)
        {
            var visible = !showShell && kvp.Key == _activeTabId;
            kvp.Value.View.Visibility = visible ? Visibility.Visible : Visibility.Collapsed;
        }

        if (showShell)
        {
            _lastVisibleTabId = null;
            if (wasShellHidden)
            {
                _shellView.Focus();
                _shellView.CoreWebView2?.Resume();
            }
        }
        else if (_activeTabId != _lastVisibleTabId)
        {
            _lastVisibleTabId = _activeTabId;
            FocusActiveWebView();
        }
    }

    private void TouchLru(string tabId)
    {
        RemoveFromLru(tabId);
        _lru.AddLast(tabId);
    }

    private void RemoveFromLru(string tabId)
    {
        var node = _lru.Find(tabId);
        if (node is not null)
            _lru.Remove(node);
    }

    private void DisposeTabView(WebView2 view)
    {
        try
        {
            _hostGrid.Children.Remove(view);
            view.Dispose();
        }
        catch
        {
            // Ignore disposal races
        }
    }

    private async Task<CoreWebView2Environment> EnsureEnvironmentAsync()
    {
        if (_environment is not null)
            return _environment;

        var dataDir = ConfigStore.AppWebViewDataDir();
        Directory.CreateDirectory(dataDir);

        var options = new CoreWebView2EnvironmentOptions
        {
            AdditionalBrowserArguments = "--enable-features=msWebView2BrowserExtensions",
        };
        _environment = await CoreWebView2Environment.CreateAsync(null, dataDir, options);
        return _environment;
    }

    private async Task EnsureAdGuardExtensionAsync(CoreWebView2Profile profile)
    {
        if (_extensionInitialized)
            return;
        _extensionInitialized = true;

        try
        {
            var existing = await profile.GetBrowserExtensionsAsync();
            var adGuard = existing.FirstOrDefault(x => x.Name.Contains("AdGuard", StringComparison.OrdinalIgnoreCase));
            if (adGuard is not null)
            {
                _adGuardExtensionId = adGuard.Id;
                await adGuard.EnableAsync(_adBlockEnabled);
                return;
            }

            if (!_adBlockEnabled)
                return;

            var extDir = ResolveAdGuardDir();
            if (extDir is not null)
            {
                var added = await profile.AddBrowserExtensionAsync(extDir);
                _adGuardExtensionId = added.Id;
            }
        }
        catch
        {
            // Extension APIs may be restricted on older runtimes; never block app startup
        }
    }

    private async Task ApplyAdBlockStateAsync(bool enabled)
    {
        var profile = _shellView.CoreWebView2?.Profile;
        if (profile is null)
            return;
        try
        {
            var existing = await profile.GetBrowserExtensionsAsync();
            var adGuard = existing.FirstOrDefault(x =>
                (_adGuardExtensionId is not null && x.Id == _adGuardExtensionId)
                || x.Name.Contains("AdGuard", StringComparison.OrdinalIgnoreCase));

            if (adGuard is not null)
            {
                _adGuardExtensionId = adGuard.Id;
                await adGuard.EnableAsync(enabled);
            }
            else if (enabled)
            {
                var extDir = ResolveAdGuardDir();
                if (extDir is not null)
                {
                    var added = await profile.AddBrowserExtensionAsync(extDir);
                    _adGuardExtensionId = added.Id;
                }
            }
        }
        catch
        {
            // Safe fallback
        }
    }

    private void EmitAuthIfClassified(Uri uri, string tabId)
    {
        var classified = UrlGuard.ClassifyAuthNavigation(uri, tabId);
        if (classified is not null)
        {
            AuthStatus?.Invoke(new AuthStatusEvent
            {
                Provider = classified.Value.Provider,
                State = classified.Value.State,
                SourceUrl = uri.ToString(),
                TabId = tabId,
            });
        }
    }

    private static string ResolveWebRootDir()
    {
        var bundled = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        if (File.Exists(Path.Combine(bundled, "index.html")))
            return bundled;

        var devDist = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "dist"));
        if (File.Exists(Path.Combine(devDist, "index.html")))
            return devDist;

        return bundled;
    }

    private static string? ResolveAdGuardDir()
    {
        var bundled = Path.Combine(AppContext.BaseDirectory, "resources", "adguard");
        if (File.Exists(Path.Combine(bundled, "manifest.json")))
            return bundled;

        var repoAssets = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "assets", "adguard"));
        if (File.Exists(Path.Combine(repoAssets, "manifest.json")))
            return repoAssets;

        return null;
    }

    public static void OpenExternalHttp(string url)
    {
        if (!UrlGuard.IsSafeHttpUrl(url))
            throw new InvalidOperationException("Chỉ cho phép mở liên kết http:// hoặc https://.");
        Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
    }

    public static void OpenOsUri(Uri uri)
    {
        if (!UrlGuard.IsExternalOsScheme(uri.Scheme))
            return;
        try
        {
            Process.Start(new ProcessStartInfo(uri.ToString()) { UseShellExecute = true });
        }
        catch
        {
            // No handler installed
        }
    }

    public static void RevealPath(string path)
    {
        if (string.IsNullOrWhiteSpace(path))
            return;
        Process.Start(new ProcessStartInfo("explorer.exe", $"/select,\"{path}\"") { UseShellExecute = true });
    }

    public static void OpenFolder(string path)
    {
        Directory.CreateDirectory(path);
        Process.Start(new ProcessStartInfo("explorer.exe", $"\"{path}\"") { UseShellExecute = true });
    }

    public static void OpenFile(string path)
    {
        if (!File.Exists(path))
            throw new FileNotFoundException("Tệp không còn tồn tại trên máy.");
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
    }

    public void Dispose()
    {
        CloseAllTabs();
    }
}

public static class ShortcutMapper
{
    public static string? MapKeyEvent(System.Windows.Input.KeyEventArgs e)
    {
        var key = e.Key == System.Windows.Input.Key.System ? e.SystemKey : e.Key;
        var mods = System.Windows.Input.Keyboard.Modifiers;
        var ctrl = mods.HasFlag(System.Windows.Input.ModifierKeys.Control);
        var alt = mods.HasFlag(System.Windows.Input.ModifierKeys.Alt);

        var shift = mods.HasFlag(System.Windows.Input.ModifierKeys.Shift);

        if (ctrl && !alt)
        {
            if (key == System.Windows.Input.Key.Tab)
                return shift ? "cycle-tab-prev" : "cycle-tab-next";

            return key switch
            {
                System.Windows.Input.Key.K => "command-palette",
                System.Windows.Input.Key.F => "focus-search",
                System.Windows.Input.Key.T => "new-home",
                System.Windows.Input.Key.W => "close-tab",
                System.Windows.Input.Key.OemComma => "open-settings",
                System.Windows.Input.Key.R => "reload-tab",
                System.Windows.Input.Key.D1 => "tab-index-0",
                System.Windows.Input.Key.D2 => "tab-index-1",
                System.Windows.Input.Key.D3 => "tab-index-2",
                System.Windows.Input.Key.D4 => "tab-index-3",
                System.Windows.Input.Key.D5 => "tab-index-4",
                System.Windows.Input.Key.D6 => "tab-index-5",
                System.Windows.Input.Key.D7 => "tab-index-6",
                System.Windows.Input.Key.D8 => "tab-index-7",
                System.Windows.Input.Key.D9 => "tab-index-8",
                _ => null,
            };
        }
        if (alt && !ctrl)
        {
            return key switch
            {
                System.Windows.Input.Key.S => "toggle-rail",
                System.Windows.Input.Key.T => "toggle-top",
                _ => null,
            };
        }
        if (!ctrl && !alt)
        {
            return key switch
            {
                System.Windows.Input.Key.F5 => "reload-tab",
                System.Windows.Input.Key.F11 => "toggle-zen",
                _ => null,
            };
        }
        return null;
    }
}
