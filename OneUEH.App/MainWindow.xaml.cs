using System.IO;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using OneUEH.App.Services;
using OneUEH.Core;
using Path = System.IO.Path;

namespace OneUEH.App;

public partial class MainWindow : Window
{
    private sealed class TabWidget
    {
        public required string TabId { get; init; }
        public required Border Root { get; init; }
        public required TranslateTransform Transform { get; init; }
        public required Image Icon { get; init; }
        public required ContentControl MiddleSlot { get; init; }
        public required TextBlock TitleText { get; init; }
        public required Ellipse LoadingDot { get; init; }
        public required Button CloseBtn { get; init; }
        public required Rectangle RightDivider { get; init; }
        public string Url { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public bool IsHovered { get; set; }
        public bool IsEditing { get; set; }
    }

    private readonly AppConfig _initialConfig;
    private readonly AppLockService _appLock;
    private readonly TabManager _tabs;
    private readonly HostBridge _bridge;
    private readonly TrayService _tray;

    private readonly Dictionary<string, TabWidget> _tabWidgets = new(StringComparer.Ordinal);
    private readonly Dictionary<string, Button> _pinnedButtons = new(StringComparer.Ordinal);
    private readonly Dictionary<string, FrameworkElement> _tourTargets = new(StringComparer.Ordinal);
    private Dictionary<string, Rect> _tourDomRects = new(StringComparer.Ordinal);
    private TourOverlayWindow? _tourOverlay;
    private bool _tourActive;
    private List<string> _renderedPinnedSignature = new();

    private ShellStateDto _state = new();
    private bool _fullscreenShell = true;
    private bool _isClosingForExit;
    private bool _topStripHovered;
    private string? _editingTabId;
    private string? _dragTabId;
    private Point _dragStartPoint;
    private bool _tabDragging;
    private string? _dragTargetTabId;

    public MainWindow(AppConfig initialConfig)
    {
        InitializeComponent();
        _initialConfig = initialConfig;
        _appLock = new AppLockService(initialConfig.AppLock);
        _tabs = new TabManager(WebViewContainer, ShellWebView, initialConfig);
        _bridge = new HostBridge(this, _tabs, _appLock);
        _tray = new TrayService(
            onShow: () => Dispatcher.InvokeAsync(RestoreAndFocus),
            onHome: () => Dispatcher.InvokeAsync(() =>
            {
                RestoreAndFocus();
                _bridge.Emit("shell-shortcut", "new-home");
            }),
            onQuit: () => Dispatcher.InvokeAsync(async () => await QuitCleanlyAsync()));

        // Right-aligned DPI-aware popup positioning
        DownloadsPopup.CustomPopupPlacementCallback = RightAlignPopupCallback;
        AdGuardPopup.CustomPopupPlacementCallback = RightAlignPopupCallback;
        LayoutPopup.CustomPopupPlacementCallback = RightAlignPopupCallback;

        _tabs.FaviconUpdated += (_, _) => Dispatcher.InvokeAsync(RenderTabs);
        _tabs.DownloadStartedWhileWebVisible += _ => Dispatcher.InvokeAsync(() =>
        {
            RenderDownloadsPopup();
            DownloadsPopup.IsOpen = true;
        });

        SourceInitialized += (_, _) =>
        {
            var hwnd = new WindowInteropHelper(this).Handle;
            var source = HwndSource.FromHwnd(hwnd);
            source?.AddHook(WindowProc);
            ApplyDwmWindowAttributes(hwnd, ((App)Application.Current).IsDarkTheme);
        };

        SizeChanged += (_, _) =>
        {
            UpdateQuickFindResponsive();
            SyncTourOverlayBounds();
        };
        LocationChanged += (_, _) => SyncTourOverlayBounds();

        RestoreWindowBounds();
        LoadBrandImages();
        ApplyThemePreference(initialConfig.Preferences.Theme);
        ApplyChromeLayout();
        RenderRail();
        RenderTabs();
        RenderAdGuardPopup();

        Loaded += async (_, _) =>
        {
            var isDark = ((App)Application.Current).IsDarkTheme;
            try
            {
                ShellWebView.DefaultBackgroundColor = isDark
                    ? System.Drawing.Color.FromArgb(255, 14, 32, 36)
                    : System.Drawing.Color.FromArgb(255, 247, 250, 250);
            }
            catch
            {
                // Ignore if runtime not ready yet
            }

            while (!_isClosingForExit)
            {
                try
                {
                    await _tabs.InitializeShellAsync(_bridge.HandleMessageJson);
                    break;
                }
                catch (Exception ex)
                {
                    var choice = MessageBox.Show(
                        $"Không thể khởi tạo WebView2 Runtime:\n{ex.Message}\n\nNhấn \"Yes\" để thử lại hoặc \"No\" để thoát (hoặc cài Microsoft Edge WebView2 Runtime).",
                        "OneUEH",
                        MessageBoxButton.YesNo,
                        MessageBoxImage.Error);
                    if (choice != MessageBoxResult.Yes)
                    {
                        ForceExitApp();
                        break;
                    }
                }
            }
        };

        StateChanged += (_, _) =>
        {
            var max = WindowState == WindowState.Maximized;
            MaxRestoreIcon.IconName = max ? "Restore" : "Square";
            MaxRestoreBtn.ToolTip = max ? "Khôi phục" : "Phóng to";
            WindowFrame.BorderThickness = max ? new Thickness(0) : new Thickness(1);
            // WM_GETMINMAXINFO sizes maximized window exactly to rcWork (no extra hardcoded margin needed)
            WindowFrame.Margin = new Thickness(0);
            _bridge.Emit("window-maximized", max);
            if (_tourOverlay is not null)
            {
                _tourOverlay.SetWindowCornerRadius(max ? 0 : 8);
                SyncTourOverlayBounds();
            }
        };

        PreviewKeyDown += (_, e) =>
        {
            if (_tourActive)
                return;
            if (e.Key == Key.Escape && _state.ZenMode)
            {
                e.Handled = true;
                _bridge.EmitShellAction(new { type = "set-zen", zen = false });
                return;
            }
            if (_editingTabId is not null)
                return;
            var action = ShortcutMapper.MapKeyEvent(e);
            if (action is not null)
            {
                e.Handled = true;
                _bridge.Emit("shell-shortcut", action);
            }
        };

        Closing += (_, e) =>
        {
            if (_isClosingForExit)
                return;

            SaveCurrentWindowBounds();
            var cfg = ConfigStore.LoadConfigFrom(ConfigStore.ConfigFilePath());
            if (cfg.Preferences.CloseToTray)
            {
                e.Cancel = true;
                Hide();
                return;
            }

            e.Cancel = true;
            _ = QuitCleanlyAsync();
        };

        Closed += (_, _) => _tray.Dispose();
    }

    public void RestoreAndFocus()
    {
        Show();
        if (WindowState == WindowState.Minimized)
            WindowState = WindowState.Normal;
        Activate();
        Topmost = true;
        Topmost = false;
        if (!_tourActive && _state.Route == "tab")
            _tabs.FocusActiveWebView();
        else
            Focus();
    }

    public void StartNativeDrag()
    {
        Dispatcher.InvokeAsync(() =>
        {
            try
            {
                var hwnd = new WindowInteropHelper(this).Handle;
                if (hwnd == IntPtr.Zero) return;
                NativeMethods.ReleaseCapture();
                NativeMethods.SendMessage(hwnd, NativeMethods.WM_NCLBUTTONDOWN, NativeMethods.HTCAPTION, IntPtr.Zero);
            }
            catch
            {
                // Ignore if pointer already released
            }
        });
    }

    public void HandleCloseRequest() => Close();

    public async Task QuitCleanlyAsync()
    {
        if (_isClosingForExit)
            return;
        _isClosingForExit = true;
        CloseHomeTourInternal(notifyReact: false);
        SaveCurrentWindowBounds();
        _tabs.CloseAllTabs();
        await Task.Delay(260);
        ForceExitApp();
    }

    public void ForceExitApp()
    {
        _isClosingForExit = true;
        CloseHomeTourInternal(notifyReact: false);
        try
        {
            ShellWebView.Dispose();
        }
        catch
        {
            // Ignore disposal races during shutdown
        }
        _tray.Dispose();
        Application.Current.Shutdown(0);
    }

    public void StartHomeTour(Dictionary<string, Rect> domRects)
    {
        Dispatcher.InvokeAsync(() =>
        {
            if (_isClosingForExit || _fullscreenShell || _state.Route != "home")
                return;
            _tourDomRects = new Dictionary<string, Rect>(domRects, StringComparer.Ordinal);
            _tourActive = true;
            UpdateLayout();
            RenderRail();
            RenderTabs();

            if (_tourOverlay is null)
            {
                _tourOverlay = new TourOverlayWindow(ResolveTourTargetRect, () =>
                {
                    _tourOverlay = null;
                    _tourActive = false;
                    _bridge.Emit("tour-finished", new { finished = true });
                })
                {
                    Owner = this,
                };
                _tourOverlay.SetWindowCornerRadius(WindowState == WindowState.Maximized ? 0 : 8);
                SyncTourOverlayBounds();
                _tourOverlay.Show();
            }
            else
            {
                SyncTourOverlayBounds();
                _tourOverlay.RefreshTargetPosition();
            }
        });
    }

    public void UpdateTourDomRects(Dictionary<string, Rect> domRects)
    {
        Dispatcher.InvokeAsync(() =>
        {
            _tourDomRects = new Dictionary<string, Rect>(domRects, StringComparer.Ordinal);
            _tourOverlay?.RefreshTargetPosition();
        });
    }

    public void CloseHomeTour()
    {
        Dispatcher.InvokeAsync(() => CloseHomeTourInternal(notifyReact: false));
    }

    private void CloseHomeTourInternal(bool notifyReact)
    {
        _tourActive = false;
        var ov = _tourOverlay;
        _tourOverlay = null;
        if (ov is not null)
        {
            if (notifyReact)
            {
                try { ov.Close(); } catch { }
            }
            else
            {
                ov.CloseSilently();
            }
        }
        if (notifyReact)
            _bridge.Emit("tour-finished", new { finished = true });
    }

    private void SyncTourOverlayBounds()
    {
        var ov = _tourOverlay;
        if (ov is null) return;
        if (WindowState == WindowState.Minimized || !IsVisible)
        {
            ov.Hide();
            return;
        }
        var source = PresentationSource.FromVisual(this);
        if (source?.CompositionTarget is null || WindowFrame.ActualWidth <= 1 || WindowFrame.ActualHeight <= 1)
            return;
        var originScreen = WindowFrame.PointToScreen(new Point(0, 0));
        var cornerScreen = WindowFrame.PointToScreen(new Point(WindowFrame.ActualWidth, WindowFrame.ActualHeight));
        var transform = source.CompositionTarget.TransformFromDevice;
        var originDip = transform.Transform(originScreen);
        var cornerDip = transform.Transform(cornerScreen);
        ov.Left = originDip.X;
        ov.Top = originDip.Y;
        ov.Width = Math.Max(100, cornerDip.X - originDip.X);
        ov.Height = Math.Max(100, cornerDip.Y - originDip.Y);
        if (!ov.IsVisible)
            ov.Show();
        ov.RefreshTargetPosition();
    }

    private Rect ResolveTourTargetRect(string key)
    {
        if (WindowFrame.ActualWidth <= 1 || WindowFrame.ActualHeight <= 1)
            return Rect.Empty;

        // Steps 1 & 2 come from ShellWebView DOM coordinates offset by ShellWebView's live position
        if (key is "home-search" or "home-cards")
        {
            if (!_tourDomRects.TryGetValue(key, out var dom) || dom.Width <= 1 || dom.Height <= 1)
                return Rect.Empty;
            if (!ShellWebView.IsVisible || ShellWebView.ActualWidth <= 1)
                return Rect.Empty;
            var webOrigin = ShellWebView.TranslatePoint(new Point(0, 0), WindowFrame);
            var webBounds = new Rect(webOrigin.X, webOrigin.Y, ShellWebView.ActualWidth, ShellWebView.ActualHeight);
            var abs = new Rect(webOrigin.X + dom.X, webOrigin.Y + dom.Y, dom.Width, dom.Height);
            abs.Intersect(webBounds);
            return abs;
        }

        FrameworkElement? el = key switch
        {
            "titlebar-downloads" => DownloadsBtn,
            "titlebar-newtab" => TabsHostPanel.Visibility == Visibility.Visible ? NewTabBtn : EmptyNewTabBtn,
            "rail-auth" => AccountBtn,
            "rail-pinned" => PinnedPanel.ActualHeight > 0 && PinnedPanel.ActualHeight <= PinnedScroll.ActualHeight
                ? PinnedPanel
                : PinnedScroll,
            _ => _tourTargets.TryGetValue(key, out var found) ? found : null,
        };

        if (el is null || !el.IsVisible || el.ActualWidth <= 1 || el.ActualHeight <= 1)
            return Rect.Empty;

        try
        {
            var rect = el.TransformToAncestor(WindowFrame).TransformBounds(new Rect(0, 0, el.ActualWidth, el.ActualHeight));
            if (key == "rail-pinned" && LeftRail.ActualHeight > 1)
            {
                var railBounds = LeftRail.TransformToAncestor(WindowFrame).TransformBounds(new Rect(0, 0, LeftRail.ActualWidth, LeftRail.ActualHeight));
                rect.Intersect(railBounds);
            }
            return rect;
        }
        catch
        {
            return Rect.Empty;
        }
    }

    public void ApplyThemePreference(string themePref)
    {
        Dispatcher.InvokeAsync(() =>
        {
            var app = (App)Application.Current;
            app.ApplyTheme(themePref);
            ApplyDwmWindowAttributes(new WindowInteropHelper(this).Handle, app.IsDarkTheme);
            _renderedPinnedSignature.Clear();
            RenderRail();
            RenderTabs();
            RenderAdGuardPopup();
            RenderLayoutPopup();
        });
    }

    public void SetFullscreenShell(bool fullscreen)
    {
        Dispatcher.InvokeAsync(() =>
        {
            _fullscreenShell = fullscreen;
            ApplyChromeLayout();
            UpdateLayout();
            if (fullscreen && _tourActive)
                CloseHomeTourInternal(notifyReact: false);
            else
                SyncTourOverlayBounds();
        });
    }

    public void UpdateShellState(ShellStateDto state)
    {
        Dispatcher.InvokeAsync(() =>
        {
            var prevTheme = _state.Theme;
            _state = state;
            if (!string.Equals(prevTheme, state.Theme, StringComparison.OrdinalIgnoreCase))
            {
                var app = (App)Application.Current;
                app.ApplyTheme(state.Theme);
                ApplyDwmWindowAttributes(new WindowInteropHelper(this).Handle, app.IsDarkTheme);
                _renderedPinnedSignature.Clear();
            }

            ApplyChromeLayout();
            RenderRail();
            RenderTabs();
            RenderDownloadsPopup();
            RenderAdGuardPopup();
            RenderLayoutPopup();
        });
    }

    private void ApplyChromeLayout()
    {
        if (_fullscreenShell)
        {
            RailColumn.Width = new GridLength(0);
            LeftRail.Visibility = Visibility.Collapsed;
            TopBarRow.Height = new GridLength(0);
            TopTabStripBorder.Visibility = Visibility.Collapsed;
            ZenBar.Visibility = Visibility.Collapsed;
            return;
        }

        if (_state.ZenMode)
        {
            RailColumn.Width = new GridLength(0);
            LeftRail.Visibility = Visibility.Collapsed;
            TopBarRow.Height = new GridLength(34);
            TopTabStripBorder.Visibility = Visibility.Collapsed;
            ZenBar.Visibility = Visibility.Visible;
            return;
        }

        var railW = _state.RailExpanded ? 240 : _state.CompactRail ? 62 : 74;
        RailColumn.Width = new GridLength(railW);
        LeftRail.Visibility = Visibility.Visible;
        ZenBar.Visibility = Visibility.Collapsed;
        TopTabStripBorder.Visibility = Visibility.Visible;

        var collapsedTop = _state.Route == "tab" && _state.TopAutoHidden && !_topStripHovered;
        TopBarRow.Height = new GridLength(collapsedTop ? 6 : 40);
        TopTabStripBorder.Opacity = collapsedTop ? 0.35 : 1.0;
    }

    private void RenderRail()
    {
        var expanded = _state.RailExpanded;
        var compact = _state.CompactRail;
        BrandRow.Height = new GridLength(expanded ? 60 : 46);
        AccountRow.Height = new GridLength(expanded ? 60 : 52);
        BrandExpandedGrid.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        BrandCollapsedBtn.Visibility = expanded ? Visibility.Collapsed : Visibility.Visible;

        // Tier 1: Core Navigation (sentence-case calm labels)
        Tier1Panel.Children.Clear();
        _tourTargets.Clear();
        if (expanded)
        {
            Tier1Panel.Children.Add(new TextBlock
            {
                Text = "ĐIỀU HƯỚNG",
                FontSize = 11,
                FontWeight = FontWeights.SemiBold,
                Foreground = (Brush)FindResource("RailMutedBrush"),
                Margin = new Thickness(16, 2, 16, 5),
            });
        }
        Tier1Panel.Children.Add(CreateRailNavItem(1, expanded, compact, _state.Route == "home", "Home", "Trang chủ", "Trang chủ", "Trang chủ danh mục (Ctrl+T)", () => _bridge.EmitShellAction(new { type = "set-route", route = "home" })));
        var drawerItem = CreateRailNavItem(1, expanded, compact, _state.Route == "catalog", "LayoutGrid", "Danh mục", "Ngăn danh mục", "Ngăn danh mục UEH", () => _bridge.EmitShellAction(new { type = "toggle-catalog" }));
        _tourTargets["nav-drawer"] = drawerItem;
        Tier1Panel.Children.Add(drawerItem);
        var contactsItem = CreateRailNavItem(1, expanded, compact, _state.Route == "contacts", "Phone", "Liên hệ", "Liên hệ phòng ban", "Danh bạ email & SĐT phòng ban UEH", () => _bridge.EmitShellAction(new { type = "set-route", route = "contacts" }));
        _tourTargets["nav-contacts"] = contactsItem;
        Tier1Panel.Children.Add(contactsItem);

        // Tier 2 header
        if (expanded)
        {
            Tier2Header.Margin = new Thickness(16, 0, 16, 6);
            Tier2TitleText.Text = "ĐÃ GHIM";
            Tier2TitleText.HorizontalAlignment = HorizontalAlignment.Left;
            PinnedCountText.Visibility = Visibility.Visible;
            PinnedCountText.Text = _state.PinnedModules.Count.ToString();
        }
        else
        {
            Tier2Header.Margin = new Thickness(0, 0, 0, 4);
            Tier2TitleText.Text = "Ghim";
            Tier2TitleText.HorizontalAlignment = HorizontalAlignment.Center;
            PinnedCountText.Visibility = Visibility.Collapsed;
        }

        // Tier 2: Reconcile pinned portal list only when contents/state/mode actually changed (preserves ScrollViewer offset!)
        var sig = _state.PinnedModules
            .Select(m => $"{expanded}|{compact}|{m.Id}|{m.Icon}|{m.ShortTitle}|{m.ExpandedLabel}|{m.IsActive}|{m.IsOpen}")
            .ToList();
        if (!sig.SequenceEqual(_renderedPinnedSignature))
        {
            var prevOffset = PinnedScroll.VerticalOffset;
            _renderedPinnedSignature = sig;
            _pinnedButtons.Clear();
            PinnedPanel.Children.Clear();
            foreach (var mod in _state.PinnedModules)
            {
                var row = CreatePinnedRailItem(mod, expanded, compact);
                PinnedPanel.Children.Add(row);
            }
            PinnedScroll.ScrollToVerticalOffset(prevOffset);
        }

        // Tier 3: Utilities
        Tier3Panel.Children.Clear();
        if (expanded)
        {
            Tier3Panel.Children.Add(new TextBlock
            {
                Text = "TIỆN ÍCH",
                FontSize = 11,
                FontWeight = FontWeights.SemiBold,
                Foreground = (Brush)FindResource("RailMutedBrush"),
                Margin = new Thickness(16, 0, 16, 4),
            });
        }
        var themeIcon = _state.Theme switch { "dark" => "Moon", "light" => "Sun", _ => "Monitor" };
        var themeShort = _state.Theme switch { "dark" => "Tối", "light" => "Sáng", _ => "Tự động" };
        var addItem = CreateRailNavItem(3, expanded, compact, false, "Plus", "Thêm", "Thêm liên kết riêng", "Thêm liên kết riêng", () => _bridge.EmitShellAction(new { type = "open-custom-link" }));
        _tourTargets["rail-add"] = addItem;
        Tier3Panel.Children.Add(addItem);
        Tier3Panel.Children.Add(CreateRailNavItem(3, expanded, compact, false, themeIcon, themeShort, $"Giao diện: {themeShort}", "Đổi giao diện Sáng / Tối / Tự động", () => _bridge.EmitShellAction(new { type = "cycle-theme" })));
        var personalizeItem = CreateRailNavItem(3, expanded, compact, _state.Route == "personalize", "SlidersHorizontal", "Tùy biến", "Cá nhân hóa", "Cá nhân hóa bố cục", () => _bridge.EmitShellAction(new { type = "set-route", route = "personalize" }));
        _tourTargets["nav-personalize"] = personalizeItem;
        Tier3Panel.Children.Add(personalizeItem);
        var settingsItem = CreateRailNavItem(3, expanded, compact, _state.Route == "settings", "Settings", "Cài đặt", "Cài đặt", "Cài đặt (Ctrl+,)", () => _bridge.EmitShellAction(new { type = "set-route", route = "settings" }));
        _tourTargets["nav-settings"] = settingsItem;
        Tier3Panel.Children.Add(settingsItem);

        if (!expanded)
        {
            var expandBtn = new Button
            {
                Style = (Style)FindResource("RailBtn"),
                Height = 24,
                Margin = new Thickness(6, 4, 6, 0),
                Padding = new Thickness(0),
                Foreground = (Brush)FindResource("RailMutedBrush"),
                HorizontalContentAlignment = HorizontalAlignment.Center,
                ToolTip = "Mở rộng thanh điều hướng (Alt+S)",
                Content = LucideIcons.Create("PanelLeftOpen", 13.5),
            };
            expandBtn.Click += OnToggleRailClick;
            Tier3Panel.Children.Add(expandBtn);
        }

        // Account footer
        AccountTextPanel.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        AccountChevron.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        AccountTextCol.Width = expanded ? new GridLength(1, GridUnitType.Star) : new GridLength(0);
        AccountChevronCol.Width = expanded ? GridLength.Auto : new GridLength(0);
        AccountBtn.HorizontalContentAlignment = expanded ? HorizontalAlignment.Stretch : HorizontalAlignment.Center;
        AccountBtn.Style = (Style)FindResource(_state.Route == "login" ? "RailBtnActive" : "RailBtn");
        AccountBtn.ClearValue(BackgroundProperty);
        AccountBtn.ClearValue(BorderBrushProperty);
        NavLoginBar.Visibility = Visibility.Collapsed;
        AccountIcon.Width = expanded ? 34 : compact ? 30 : 34;
        AccountIcon.Height = AccountIcon.Width;
        AccountIcon.Source = PortalIconFactory.Get(_state.AnySignedIn ? "AccountVerified" : "AccountAvatar");
        AccountTitleText.Text = string.IsNullOrWhiteSpace(_state.AuthTitle) ? "Đăng nhập UEH" : _state.AuthTitle;
        AccountTitleText.Foreground = (Brush)FindResource(_state.Route == "login" ? "RailActiveFgBrush" : "RailForegroundBrush");
        AccountStatusText.Text = string.IsNullOrWhiteSpace(_state.AuthStatusText) ? "UEH · SSO · Teams" : _state.AuthStatusText;
        AccountStatusText.Foreground = (Brush)FindResource(
            _state.Route == "login"
                ? "RailActiveFgBrush"
                : _state.AnySignedIn ? "RailSuccessBrush" : _state.NeedsLogin ? "RailGoldBrush" : "RailMutedBrush");
        AccountNeedsLoginDot.Visibility = !_state.AnySignedIn && _state.NeedsLogin ? Visibility.Visible : Visibility.Collapsed;
        if (_tourActive) _tourOverlay?.RefreshTargetPosition();
    }

    private FrameworkElement CreateRailNavItem(
        int tier,
        bool expanded,
        bool compact,
        bool active,
        string iconName,
        string shortLabel,
        string expandedLabel,
        string tooltip,
        Action onClick)
    {
        var wrap = new Grid { Margin = new Thickness(0) };
        var fgBrush = (Brush)FindResource(
            active ? "RailActiveFgBrush" : tier == 3 ? "RailMutedBrush" : "RailForegroundBrush");
        var iconKey = active ? "RailActiveIconBrush" : tier == 3 ? "RailMutedBrush" : "RailForegroundBrush";

        var btn = new Button
        {
            Style = (Style)FindResource(active ? "RailBtnActive" : "RailBtn"),
            Margin = new Thickness(0),
            Foreground = fgBrush,
            ToolTip = tooltip,
        };
        System.Windows.Automation.AutomationProperties.SetName(btn, tooltip);
        btn.Click += (_, _) => onClick();

        if (expanded)
        {
            btn.Height = tier == 1 ? 36 : tier == 2 ? 34 : 32;
            btn.Padding = new Thickness(28, 0, 14, 0);
            btn.HorizontalContentAlignment = HorizontalAlignment.Left;
            var sp = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            var iconHost = new Border { Width = 20, Height = 20, Child = LucideIcons.Create(iconName, 16, active ? 2.2 : 1.75, dynamicStrokeKey: iconKey) };
            sp.Children.Add(iconHost);
            sp.Children.Add(new TextBlock
            {
                Text = expandedLabel,
                FontSize = tier == 1 ? 13 : 12,
                FontWeight = active || tier == 1 ? FontWeights.SemiBold : FontWeights.Medium,
                Foreground = fgBrush,
                Margin = new Thickness(10, 0, 0, 0),
                VerticalAlignment = VerticalAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis,
            });
            btn.Content = sp;
        }
        else
        {
            btn.Padding = new Thickness(2, compact ? 4 : 5, 2, compact ? 4 : 5);
            btn.HorizontalContentAlignment = HorizontalAlignment.Center;
            var sp = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center };
            sp.Children.Add(LucideIcons.Create(iconName, 16, active ? 2.2 : 1.75, dynamicStrokeKey: iconKey));
            sp.Children.Add(new TextBlock
            {
                Text = shortLabel,
                FontSize = 11,
                FontWeight = active ? FontWeights.SemiBold : FontWeights.Medium,
                Foreground = fgBrush,
                TextAlignment = TextAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis,
                Margin = new Thickness(0, 2, 0, 0),
            });
            btn.Content = sp;
        }

        wrap.Children.Add(btn);
        return wrap;
    }

    private FrameworkElement CreatePinnedRailItem(ShellPinnedModuleDto mod, bool expanded, bool compact)
    {
        var wrap = new Grid { Margin = new Thickness(0) };
        var btn = new Button
        {
            Style = (Style)FindResource(mod.IsActive ? "RailBtnActive" : "RailBtn"),
            Margin = new Thickness(0),
            ToolTip = mod.Title,
        };
        System.Windows.Automation.AutomationProperties.SetName(btn, mod.Title);
        var modId = mod.Id;
        btn.Click += (_, _) => _bridge.EmitShellAction(new { type = "open-module", id = modId });
        _pinnedButtons[mod.Id] = btn;

        if (expanded)
        {
            btn.Height = 34;
            btn.Padding = new Thickness(26, 0, 14, 0);
            var row = new Grid();
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(24) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

            var img = new Image
            {
                Source = PortalIconFactory.Get(mod.Icon, onDarkRail: false),
                Stretch = Stretch.Uniform,
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
            };
            var iconBadge = new Border
            {
                Width = 24,
                Height = 24,
                CornerRadius = new CornerRadius(6),
                Background = Brushes.White,
                Padding = new Thickness(3),
                SnapsToDevicePixels = true,
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
                Child = img,
            };
            Grid.SetColumn(iconBadge, 0);
            row.Children.Add(iconBadge);

            var label = new TextBlock
            {
                Text = string.IsNullOrWhiteSpace(mod.ExpandedLabel) ? mod.Title : mod.ExpandedLabel,
                FontSize = 13,
                FontWeight = mod.IsActive ? FontWeights.SemiBold : FontWeights.Medium,
                Foreground = (Brush)FindResource(mod.IsActive ? "RailActiveFgBrush" : "RailForegroundBrush"),
                VerticalAlignment = VerticalAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis,
                Margin = new Thickness(8, 0, 4, 0),
            };
            Grid.SetColumn(label, 1);
            row.Children.Add(label);
            btn.Content = row;
        }
        else
        {
            btn.Padding = new Thickness(2, compact ? 4 : 5, 2, compact ? 4 : 5);
            btn.HorizontalContentAlignment = HorizontalAlignment.Center;
            var stack = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center };
            var badgeSize = compact ? 24 : 26;
            var iconWrap = new Image
            {
                Source = PortalIconFactory.Get(mod.Icon, onDarkRail: false),
                Stretch = Stretch.Uniform,
                HorizontalAlignment = HorizontalAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
            };
            var iconBadge = new Border
            {
                Width = badgeSize,
                Height = badgeSize,
                CornerRadius = new CornerRadius(6),
                Background = Brushes.White,
                Padding = new Thickness(3),
                SnapsToDevicePixels = true,
                HorizontalAlignment = HorizontalAlignment.Center,
                Child = iconWrap,
            };
            stack.Children.Add(iconBadge);
            stack.Children.Add(new TextBlock
            {
                Text = mod.ShortTitle,
                FontSize = 11,
                FontWeight = mod.IsActive ? FontWeights.SemiBold : FontWeights.Medium,
                Foreground = (Brush)FindResource(mod.IsActive ? "RailActiveFgBrush" : "RailForegroundBrush"),
                TextAlignment = TextAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis,
                Margin = new Thickness(0, 2, 0, 0),
            });
            btn.Content = stack;
        }

        wrap.Children.Add(btn);
        return wrap;
    }

    private void RenderTabs()
    {
        var hasTabs = _state.Tabs.Count > 0;
        var activeTab = _state.Route == "tab" ? _state.Tabs.FirstOrDefault(t => t.Id == _state.ActiveTabId) : null;

        EmptyRoutePanel.Visibility = hasTabs ? Visibility.Collapsed : Visibility.Visible;
        TabsHostPanel.Visibility = hasTabs ? Visibility.Visible : Visibility.Collapsed;
        NavControlsPanel.Visibility = activeTab is not null ? Visibility.Visible : Visibility.Collapsed;
        ActiveTabToolsPanel.Visibility = activeTab is not null ? Visibility.Visible : Visibility.Collapsed;
        EmptyRouteLabel.Text = string.IsNullOrWhiteSpace(_state.RouteLabel) ? "Không gian UEH" : _state.RouteLabel;

        var activeDlCount = _state.Downloads.Count(d => d.Status == "started");
        DownloadDot.Visibility = activeDlCount > 0 || _state.HasUnreadDownload ? Visibility.Visible : Visibility.Collapsed;
        DownloadDot.Fill = (Brush)FindResource(activeDlCount > 0 ? "PrimaryBrush" : "SuccessBrush");

        // Skip structural reorder while user is actively dragging a tab (prevents breaking MouseCapture!)
        if (_tabDragging)
            return;

        // Remove stale tabs
        var liveIds = _state.Tabs.Select(t => t.Id).ToHashSet(StringComparer.Ordinal);
        foreach (var staleId in _tabWidgets.Keys.Where(id => !liveIds.Contains(id)).ToList())
        {
            if (_editingTabId == staleId) _editingTabId = null;
            _tabWidgets.Remove(staleId);
        }

        // Ensure widgets exist and match order cleanly ONLY if order/count actually changed
        var existingOrder = TabsPanel.Children.OfType<Border>().Select(b => b.Tag as string ?? string.Empty).ToList();
        var targetOrder = _state.Tabs.Select(t => t.Id).ToList();
        var orderChanged = !existingOrder.SequenceEqual(targetOrder);

        foreach (var tab in _state.Tabs)
        {
            if (!_tabWidgets.ContainsKey(tab.Id))
                _tabWidgets[tab.Id] = CreateTabWidget(tab.Id);
        }

        if (orderChanged)
        {
            TabsPanel.Children.Clear();
            foreach (var tab in _state.Tabs)
                TabsPanel.Children.Add(_tabWidgets[tab.Id].Root);
        }

        // Update properties in-place (keeps focused TextBox alive during background tab updates!)
        for (var i = 0; i < _state.Tabs.Count; i++)
        {
            var tab = _state.Tabs[i];
            var w = _tabWidgets[tab.Id];
            var isActive = _state.Route == "tab" && _state.ActiveTabId == tab.Id;
            var isEditing = _editingTabId == tab.Id;
            var nextIsActive = i < _state.Tabs.Count - 1 && _state.Route == "tab" && _state.ActiveTabId == _state.Tabs[i + 1].Id;

            w.Url = tab.Url;
            w.IsActive = isActive;
            w.IsEditing = isEditing;

            w.Root.Height = isActive ? 34 : 30;
            w.Root.Margin = isActive ? new Thickness(2, 6, 2, 0) : new Thickness(1, 8, 1, 2);
            w.Root.CornerRadius = isActive ? new CornerRadius(8, 8, 0, 0) : new CornerRadius(6);
            w.Root.Background = isActive
                ? (Brush)FindResource("TabActiveBrush")
                : w.IsHovered
                    ? (Brush)FindResource("TabInactiveHoverBrush")
                    : Brushes.Transparent;
            w.Root.Cursor = isEditing ? Cursors.IBeam : Cursors.Hand;
            w.Root.ToolTip = isEditing ? null : $"{tab.Title} — {tab.Url}";

            w.Icon.Source = tab.IsBrowser ? (_tabs.GetTabFavicon(tab.Id) ?? PortalIconFactory.Get(tab.Icon)) : PortalIconFactory.Get(tab.Icon);
            w.TitleText.Text = tab.Title;
            w.TitleText.FontWeight = isActive ? FontWeights.SemiBold : FontWeights.Medium;
            w.TitleText.Foreground = (Brush)FindResource(isActive ? "ForegroundBrush" : "ForegroundSoftBrush");
            w.LoadingDot.Visibility = tab.Loading ? Visibility.Visible : Visibility.Collapsed;
            w.CloseBtn.Visibility = isActive || w.IsHovered ? Visibility.Visible : Visibility.Hidden;
            w.CloseBtn.ToolTip = $"Đóng {tab.Title}";
            w.RightDivider.Visibility = !isActive && !nextIsActive && i < _state.Tabs.Count - 1 ? Visibility.Visible : Visibility.Collapsed;

            // Only swap MiddleSlot when entering/leaving edit mode
            if (isEditing && w.MiddleSlot.Content is not TextBox)
                w.MiddleSlot.Content = CreateUrlEditorBox(tab.Id, tab.Url);
            else if (!isEditing && w.MiddleSlot.Content != w.TitleText)
                w.MiddleSlot.Content = w.TitleText;
        }

        UpdateTabWidths();
        if (_tourActive) _tourOverlay?.RefreshTargetPosition();
    }

    private TabWidget CreateTabWidget(string tabId)
    {
        var transform = new TranslateTransform();
        var border = new Border
        {
            Tag = tabId,
            MinWidth = 56,
            Padding = new Thickness(9, 0, 5, 0),
            AllowDrop = true,
            RenderTransform = transform,
        };

        var grid = new Grid();
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

        var iconImg = new Image { Width = 15, Height = 15, VerticalAlignment = VerticalAlignment.Center };
        Grid.SetColumn(iconImg, 0);
        grid.Children.Add(iconImg);

        var titleText = new TextBlock
        {
            FontSize = 12,
            VerticalAlignment = VerticalAlignment.Center,
            TextTrimming = TextTrimming.CharacterEllipsis,
            Margin = new Thickness(7, 0, 4, 0),
        };
        var middleSlot = new ContentControl { Content = titleText, VerticalAlignment = VerticalAlignment.Center, Focusable = false };
        Grid.SetColumn(middleSlot, 1);
        grid.Children.Add(middleSlot);

        var loadingDot = new Ellipse
        {
            Width = 6,
            Height = 6,
            Fill = (Brush)FindResource("UehOrangeBrush"),
            VerticalAlignment = VerticalAlignment.Center,
            Margin = new Thickness(0, 0, 4, 0),
            Visibility = Visibility.Collapsed,
        };
        Grid.SetColumn(loadingDot, 2);
        grid.Children.Add(loadingDot);

        var closeBtn = new Button
        {
            Width = 20,
            Height = 20,
            Style = (Style)FindResource("ChromeIconBtn"),
            Padding = new Thickness(0),
            Content = LucideIcons.Create("X", 11, 2.0),
        };
        System.Windows.Automation.AutomationProperties.SetName(closeBtn, "Đóng tab");
        closeBtn.Click += (_, e) =>
        {
            e.Handled = true;
            _bridge.EmitShellAction(new { type = "close-tab", tabId });
        };
        Grid.SetColumn(closeBtn, 3);
        grid.Children.Add(closeBtn);

        var rightDivider = new Rectangle
        {
            Width = 1,
            Height = 15,
            Fill = (Brush)FindResource("TabStripBorderBrush"),
            HorizontalAlignment = HorizontalAlignment.Right,
            VerticalAlignment = VerticalAlignment.Center,
            Margin = new Thickness(0, 0, -6, 0),
            IsHitTestVisible = false,
        };
        Grid.SetColumn(rightDivider, 3);
        grid.Children.Add(rightDivider);

        border.Child = grid;

        var widget = new TabWidget
        {
            TabId = tabId,
            Root = border,
            Transform = transform,
            Icon = iconImg,
            MiddleSlot = middleSlot,
            TitleText = titleText,
            LoadingDot = loadingDot,
            CloseBtn = closeBtn,
            RightDivider = rightDivider,
        };

        border.MouseEnter += (_, _) =>
        {
            widget.IsHovered = true;
            if (!widget.IsActive)
            {
                border.Background = (Brush)FindResource("TabInactiveHoverBrush");
                closeBtn.Visibility = Visibility.Visible;
            }
        };
        border.MouseLeave += (_, _) =>
        {
            widget.IsHovered = false;
            if (!widget.IsActive)
            {
                border.Background = Brushes.Transparent;
                closeBtn.Visibility = Visibility.Hidden;
            }
        };

        border.MouseLeftButtonDown += (_, e) =>
        {
            if (e.OriginalSource is DependencyObject d && FindAncestor<Button>(d) is not null)
                return;
            if (widget.IsEditing)
                return;
            if (e.ClickCount == 2)
            {
                e.Handled = true;
                _editingTabId = tabId;
                _bridge.EmitShellAction(new { type = "activate-tab", tabId });
                RenderTabs();
                return;
            }
            _dragTabId = tabId;
            _dragStartPoint = e.GetPosition(TabsPanel);
            _tabDragging = false;
            _dragTargetTabId = null;
            border.CaptureMouse();
        };

        border.MouseMove += (_, e) =>
        {
            if (_dragTabId != tabId || e.LeftButton != MouseButtonState.Pressed)
                return;
            var pos = e.GetPosition(TabsPanel);
            var dx = pos.X - _dragStartPoint.X;
            if (!_tabDragging && Math.Abs(dx) < 6)
                return;
            if (!_tabDragging)
            {
                _tabDragging = true;
                Panel.SetZIndex(border, 50);
                border.Background = (Brush)FindResource("TabActiveBrush");
                Cursor = Cursors.Hand;
            }

            // Smooth TranslateTransform drag without touching visual tree (mouse capture stays intact!)
            transform.X = dx;

            // Find hovered drop target tab by midpoint
            string? target = null;
            foreach (var sib in TabsPanel.Children.OfType<Border>())
            {
                if (sib == border || sib.Tag is not string sibId) continue;
                var sibPos = sib.TranslatePoint(new Point(0, 0), TabsPanel);
                if (pos.X >= sibPos.X && pos.X <= sibPos.X + sib.ActualWidth)
                {
                    target = sibId;
                    break;
                }
            }
            _dragTargetTabId = target;
        };

        border.MouseLeftButtonUp += (_, _) =>
        {
            if (_dragTabId != tabId)
                return;
            border.ReleaseMouseCapture();
            transform.X = 0;
            Panel.SetZIndex(border, 0);
            var wasDragging = _tabDragging;
            var dropTarget = _dragTargetTabId;
            _dragTabId = null;
            _tabDragging = false;
            _dragTargetTabId = null;
            Cursor = Cursors.Arrow;

            if (wasDragging)
            {
                if (dropTarget is not null && dropTarget != tabId)
                    _bridge.EmitShellAction(new { type = "reorder-tabs", fromId = tabId, toId = dropTarget });
                else
                    RenderTabs();
            }
            else if (!widget.IsEditing)
            {
                _bridge.EmitShellAction(new { type = "activate-tab", tabId });
            }
        };

        // Native OLE drop directly onto tab -> navigate/detach tab
        border.DragOver += (_, e) =>
        {
            if (!HasDropUrl(e.Data)) return;
            e.Effects = DragDropEffects.Link;
            e.Handled = true;
            border.BorderBrush = (Brush)FindResource("PrimaryBrush");
            border.BorderThickness = new Thickness(2);
        };
        border.DragLeave += (_, _) =>
        {
            border.BorderBrush = null;
            border.BorderThickness = new Thickness(0);
        };
        border.Drop += (_, e) =>
        {
            border.BorderBrush = null;
            border.BorderThickness = new Thickness(0);
            e.Handled = true;
            var (url, rejected) = ExtractDroppedUrlFromData(e.Data);
            if (rejected)
            {
                _bridge.EmitShellAction(new { type = "unsafe-drop" });
                return;
            }
            if (!string.IsNullOrEmpty(url))
                _bridge.EmitShellAction(new { type = "navigate-tab", tabId, url });
        };

        border.ContextMenu = CreateTabContextMenu(widget);

        return widget;
    }

    private ContextMenu CreateTabContextMenu(TabWidget widget)
    {
        var menu = new ContextMenu
        {
            Style = (Style)FindResource("NotionContextMenu"),
        };
        var itemStyle = (Style)FindResource("NotionMenuItem");
        var sepStyle = (Style)FindResource("NotionMenuSeparator");

        MenuItem MakeItem(string header, string iconName, Action onClick)
        {
            var mi = new MenuItem
            {
                Style = itemStyle,
                Header = header,
                Icon = LucideIcons.Create(iconName, 13.5, 1.85, dynamicStrokeKey: "MutedForegroundBrush"),
            };
            mi.Click += (_, _) => onClick();
            return mi;
        }

        var reloadItem = MakeItem("Tải lại tab", "RotateCw", () => _tabs.Reload(widget.TabId));
        var openExtItem = MakeItem("Mở bằng trình duyệt ngoài", "ExternalLink", () =>
        {
            if (!string.IsNullOrWhiteSpace(widget.Url) && widget.Url != "oneueh://newtab")
                TabManager.OpenExternalHttp(widget.Url);
        });
        var copyUrlItem = MakeItem("Sao chép URL", "Copy", () =>
        {
            if (!string.IsNullOrWhiteSpace(widget.Url) && widget.Url != "oneueh://newtab")
            {
                try
                {
                    Clipboard.SetText(widget.Url);
                    _bridge.EmitShellAction(new { type = "copied-url" });
                }
                catch
                {
                    // Ignore clipboard lock errors
                }
            }
        });
        var closeItem = MakeItem("Đóng tab", "X", () =>
            _bridge.EmitShellAction(new { type = "close-tab", tabId = widget.TabId }));
        var closeOthersItem = MakeItem("Đóng các tab khác", "XCircle", () =>
            _bridge.EmitShellAction(new { type = "close-other-tabs", tabId = widget.TabId }));
        var closeRightItem = MakeItem("Đóng các tab bên phải", "ArrowRightToLine", () =>
            _bridge.EmitShellAction(new { type = "close-tabs-right", tabId = widget.TabId }));

        menu.Items.Add(reloadItem);
        menu.Items.Add(openExtItem);
        menu.Items.Add(copyUrlItem);
        menu.Items.Add(new Separator { Style = sepStyle });
        menu.Items.Add(closeItem);
        menu.Items.Add(closeOthersItem);
        menu.Items.Add(closeRightItem);

        menu.Opened += (_, _) =>
        {
            var isWebUrl = !string.IsNullOrWhiteSpace(widget.Url) && widget.Url != "oneueh://newtab";
            var idx = _state.Tabs.FindIndex(t => t.Id == widget.TabId);
            reloadItem.IsEnabled = isWebUrl;
            openExtItem.IsEnabled = isWebUrl;
            copyUrlItem.IsEnabled = isWebUrl;
            closeOthersItem.IsEnabled = _state.Tabs.Count > 1;
            closeRightItem.IsEnabled = idx >= 0 && idx < _state.Tabs.Count - 1;
        };

        return menu;
    }

    private TextBox CreateUrlEditorBox(string tabId, string currentUrl)
    {
        var box = new TextBox
        {
            Text = currentUrl == "oneueh://newtab" ? string.Empty : currentUrl,
            FontFamily = new FontFamily("Consolas, Segoe UI"),
            FontSize = 11.5,
            Height = 24,
            VerticalContentAlignment = VerticalAlignment.Center,
            Padding = new Thickness(6, 0, 6, 0),
            Margin = new Thickness(6, 0, 4, 0),
            Background = (Brush)FindResource("SurfaceBrush"),
            Foreground = (Brush)FindResource("ForegroundBrush"),
            BorderBrush = (Brush)FindResource("PrimaryBrush"),
            BorderThickness = new Thickness(1),
        };
        box.Loaded += (_, _) =>
        {
            box.Focus();
            box.SelectAll();
        };
        box.KeyDown += (_, ke) =>
        {
            if (ke.Key == Key.Enter)
            {
                var val = box.Text.Trim();
                _editingTabId = null;
                RenderTabs();
                if (!string.IsNullOrEmpty(val) && val != currentUrl)
                    _bridge.EmitShellAction(new { type = "navigate-tab", tabId, url = val });
                ke.Handled = true;
            }
            else if (ke.Key == Key.Escape)
            {
                _editingTabId = null;
                RenderTabs();
                ke.Handled = true;
            }
        };
        box.LostFocus += (_, _) =>
        {
            if (_editingTabId == tabId)
            {
                _editingTabId = null;
                RenderTabs();
            }
        };
        return box;
    }

    private void UpdateTabWidths()
    {
        var hostW = TabsHostGrid.ActualWidth;
        if (hostW <= 0) hostW = 680;
        var availForTabs = Math.Max(60, hostW - 44);
        TabScrollViewer.MaxWidth = availForTabs;

        var count = _state.Tabs.Count;
        if (count == 0) return;

        var editExtra = _editingTabId is not null ? Math.Min(300, availForTabs * 0.5) : 0;
        var normalCount = _editingTabId is not null ? Math.Max(1, count - 1) : count;
        var normalW = Math.Clamp((availForTabs - editExtra - count * 4) / normalCount, 56, 198);

        foreach (var tab in _state.Tabs)
        {
            if (!_tabWidgets.TryGetValue(tab.Id, out var w)) continue;
            w.Root.Width = _editingTabId == tab.Id ? Math.Max(220, editExtra) : normalW;
        }
    }

    private void RenderDownloadsPopup()
    {
        DownloadsPopupList.Children.Clear();
        if (_state.Downloads.Count == 0)
        {
            DownloadsPopupList.Children.Add(new TextBlock
            {
                Text = "Chưa có tệp tải xuống nào.",
                FontSize = 11.5,
                Foreground = (Brush)FindResource("MutedForegroundBrush"),
                TextAlignment = TextAlignment.Center,
                Margin = new Thickness(16, 22, 16, 22),
            });
            return;
        }

        foreach (var item in _state.Downloads.Take(6))
        {
            var statusLabel = item.Status switch
            {
                "started" => "Đang tải xuống…",
                "failed" => "Tải thất bại",
                _ => "Hoàn tất",
            };
            var sizeLabel = item.SizeBytes is > 0
                ? item.SizeBytes.Value < 1024 * 1024
                    ? $" · {item.SizeBytes.Value / 1024.0:F0} KB"
                    : $" · {item.SizeBytes.Value / (1024.0 * 1024.0):F1} MB"
                : string.Empty;

            var row = new Grid { Margin = new Thickness(14, 9, 10, 9) };
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

            var info = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            info.Children.Add(new TextBlock
            {
                Text = item.FileName,
                FontSize = 12,
                FontWeight = FontWeights.Medium,
                TextTrimming = TextTrimming.CharacterEllipsis,
            });
            info.Children.Add(new TextBlock
            {
                Text = $"{statusLabel}{sizeLabel}",
                FontSize = 10.5,
                Foreground = (Brush)FindResource(item.Status == "failed" ? "DestructiveTextBrush" : "MutedForegroundBrush"),
                Margin = new Thickness(0, 1, 0, 0),
            });
            Grid.SetColumn(info, 0);
            row.Children.Add(info);

            if (item.Status == "finished" && !string.IsNullOrWhiteSpace(item.Path))
            {
                var filePath = item.Path;
                var actions = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(6, 0, 0, 0) };
                var openBtn = new Button
                {
                    Style = (Style)FindResource("PopupItemBtn"),
                    Padding = new Thickness(6, 3, 6, 3),
                    Content = new TextBlock { Text = "Mở", FontSize = 11, FontWeight = FontWeights.Medium, Foreground = (Brush)FindResource("PrimaryTextBrush") },
                };
                openBtn.Click += (_, _) =>
                {
                    DownloadsPopup.IsOpen = false;
                    try { TabManager.OpenFile(filePath); } catch { }
                };
                var revealBtn = new Button
                {
                    Width = 24,
                    Height = 24,
                    Style = (Style)FindResource("PopupItemBtn"),
                    Padding = new Thickness(0),
                    Foreground = (Brush)FindResource("MutedForegroundBrush"),
                    HorizontalContentAlignment = HorizontalAlignment.Center,
                    ToolTip = "Hiện trong thư mục",
                    Content = LucideIcons.Create("Folder", 12.5, 1.9),
                };
                revealBtn.Click += (_, _) =>
                {
                    DownloadsPopup.IsOpen = false;
                    TabManager.RevealPath(filePath);
                };
                actions.Children.Add(openBtn);
                actions.Children.Add(revealBtn);
                Grid.SetColumn(actions, 1);
                row.Children.Add(actions);
            }

            DownloadsPopupList.Children.Add(row);
        }
    }

    private void RenderAdGuardPopup()
    {
        var on = _state.AdBlockEnabled;
        AdGuardStatusLabel.Text = on ? "Bật" : "Tắt";
        AdGuardStatusLabel.Foreground = (Brush)FindResource(on ? "SuccessTextBrush" : "MutedForegroundBrush");
        var iconPath = ResolvePublicAsset(on ? "adguard-on.png" : "adguard-off.png");
        if (iconPath is not null)
            AdGuardIcon.Source = LoadBitmap(iconPath);
    }

    private void RenderLayoutPopup()
    {
        var active = _state.Tabs.FirstOrDefault(t => t.Id == _state.ActiveTabId);
        ZoomValueText.Text = $"{Math.Round((active?.Zoom ?? 0.9) * 100)}%";

        var mod = _state.ActiveModule;
        LayoutPopupTitle.Text = mod is not null ? $"Bố cục cho {mod.ShortTitle}" : "Thu phóng trang";
        LayoutModesSection.Visibility = mod is not null ? Visibility.Visible : Visibility.Collapsed;
        LayoutModesList.Children.Clear();
        if (mod is null)
            return;

        var options = new (string Id, string Label)[]
        {
            ("auto", $"Tự thích ứng ({mod.LayoutHint})"),
            ("rail", "Hiện thanh bên (Rail)"),
            ("top-dock", "Thu gọn thanh bên"),
            ("zen", "Toàn màn hình (Zen)"),
        };

        foreach (var opt in options)
        {
            var selected = string.Equals(mod.LayoutMode, opt.Id, StringComparison.OrdinalIgnoreCase);
            var btn = new Button
            {
                Style = (Style)FindResource("PopupItemBtn"),
                Padding = new Thickness(8, 6, 8, 6),
                Background = selected ? (Brush)FindResource("PrimarySoftBrush") : Brushes.Transparent,
            };
            var modId = mod.Id;
            var mode = opt.Id;
            btn.Click += (_, _) =>
            {
                LayoutPopup.IsOpen = false;
                _bridge.EmitShellAction(new { type = "set-layout-mode", id = modId, mode });
            };

            var row = new Grid();
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(16) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            if (selected)
            {
                row.Children.Add(new Ellipse
                {
                    Width = 6,
                    Height = 6,
                    Fill = (Brush)FindResource("PrimaryBrush"),
                    VerticalAlignment = VerticalAlignment.Center,
                    HorizontalAlignment = HorizontalAlignment.Left,
                });
            }
            var lbl = new TextBlock
            {
                Text = opt.Label,
                FontSize = 12,
                FontWeight = selected ? FontWeights.SemiBold : FontWeights.Normal,
                Foreground = (Brush)FindResource(selected ? "PrimaryTextBrush" : "ForegroundBrush"),
                VerticalAlignment = VerticalAlignment.Center,
            };
            Grid.SetColumn(lbl, 1);
            row.Children.Add(lbl);
            btn.Content = row;
            LayoutModesList.Children.Add(btn);
        }
    }

    private static CustomPopupPlacement[] RightAlignPopupCallback(Size popupSize, Size targetSize, Point offset) =>
    [
        new CustomPopupPlacement(new Point(targetSize.Width - popupSize.Width, targetSize.Height), PopupPrimaryAxis.Horizontal),
        new CustomPopupPlacement(new Point(0, targetSize.Height), PopupPrimaryAxis.Horizontal),
    ];

    private void LoadBrandImages()
    {
        var logoPath = ResolvePublicAsset("oneueh-logo.png")
                       ?? Path.Combine(AppContext.BaseDirectory, "assets", "icon.png");
        if (File.Exists(logoPath))
        {
            var bmp = LoadBitmap(logoPath);
            BrandLogoExpanded.Source = bmp;
            BrandLogoCollapsed.Source = bmp;
        }
    }

    internal static string? ResolvePublicAsset(string fileName)
    {
        var bundled = Path.Combine(AppContext.BaseDirectory, "wwwroot", fileName);
        if (File.Exists(bundled)) return bundled;
        var devPublic = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "public", fileName));
        if (File.Exists(devPublic)) return devPublic;
        return null;
    }

    internal static BitmapImage LoadBitmap(string path)
    {
        var bmp = new BitmapImage();
        bmp.BeginInit();
        bmp.CacheOption = BitmapCacheOption.OnLoad;
        bmp.UriSource = new Uri(path, UriKind.Absolute);
        bmp.EndInit();
        bmp.Freeze();
        return bmp;
    }

    private void RestoreWindowBounds()
    {
        var st = ConfigStore.LoadWindowState();
        if (st is null)
        {
            WindowStartupLocation = WindowStartupLocation.CenterScreen;
            return;
        }
        if (st.Width >= 900 && st.Height >= 600)
        {
            Width = st.Width;
            Height = st.Height;
        }
        if (st.X > -4000 && st.Y > -4000)
        {
            WindowStartupLocation = WindowStartupLocation.Manual;
            Left = st.X;
            Top = st.Y;
        }
        if (st.Maximized)
            WindowState = WindowState.Maximized;
    }

    private void SaveCurrentWindowBounds()
    {
        var bounds = WindowState == WindowState.Normal
            ? new Rect(Left, Top, Width, Height)
            : RestoreBounds;
        ConfigStore.SaveWindowState(new WindowBoundsState
        {
            X = (int)Math.Round(bounds.Left),
            Y = (int)Math.Round(bounds.Top),
            Width = (int)Math.Max(900, Math.Round(bounds.Width)),
            Height = (int)Math.Max(600, Math.Round(bounds.Height)),
            Maximized = WindowState == WindowState.Maximized,
        });
    }

    private static bool HasDropUrl(IDataObject data) =>
        data.GetDataPresent("UniformResourceLocatorW")
        || data.GetDataPresent("UniformResourceLocator")
        || data.GetDataPresent("text/uri-list")
        || data.GetDataPresent(DataFormats.UnicodeText)
        || data.GetDataPresent(DataFormats.Text);

    private static (string? Url, bool RejectedUnsafe) ExtractDroppedUrlFromData(IDataObject data)
    {
        var payloads = new List<string?>();
        if (data.GetDataPresent("text/uri-list"))
            payloads.Add(ReadDataAsString(data.GetData("text/uri-list")));
        if (data.GetDataPresent("UniformResourceLocatorW"))
            payloads.Add(ReadDataAsString(data.GetData("UniformResourceLocatorW"), unicode: true));
        if (data.GetDataPresent("UniformResourceLocator"))
            payloads.Add(ReadDataAsString(data.GetData("UniformResourceLocator"), unicode: false));
        if (data.GetDataPresent(DataFormats.UnicodeText))
            payloads.Add(data.GetData(DataFormats.UnicodeText) as string);
        if (data.GetDataPresent(DataFormats.Text))
            payloads.Add(data.GetData(DataFormats.Text) as string);
        return UrlGuard.ExtractDroppedUrl(payloads);
    }

    private static string? ReadDataAsString(object? obj, bool unicode = true)
    {
        if (obj is string s) return s;
        if (obj is MemoryStream ms)
        {
            var bytes = ms.ToArray();
            var enc = unicode ? System.Text.Encoding.Unicode : System.Text.Encoding.ASCII;
            return enc.GetString(bytes).TrimEnd('\0');
        }
        return null;
    }

    // Event handlers
    private void UpdateQuickFindResponsive()
    {
        QuickFindLabel.Visibility = ActualWidth >= 1060 ? Visibility.Visible : Visibility.Collapsed;
    }

    private static void ApplyDwmWindowAttributes(IntPtr hwnd, bool dark)
    {
        if (hwnd == IntPtr.Zero) return;
        try
        {
            var useDark = dark ? 1 : 0;
            _ = NativeMethods.DwmSetWindowAttribute(hwnd, NativeMethods.DWMWA_USE_IMMERSIVE_DARK_MODE, ref useDark, sizeof(int));
            var cornerPref = NativeMethods.DWMWCP_ROUND;
            _ = NativeMethods.DwmSetWindowAttribute(hwnd, NativeMethods.DWMWA_WINDOW_CORNER_PREFERENCE, ref cornerPref, sizeof(int));
            // Sync Windows 11 outer border color (COLORREF BGR: 0x00BBGGRR) to BorderBrush (#22444B dark / #C8D8DA light)
            var borderColor = dark ? 0x004B4422 : 0x00DAD8C8;
            _ = NativeMethods.DwmSetWindowAttribute(hwnd, NativeMethods.DWMWA_BORDER_COLOR, ref borderColor, sizeof(int));
        }
        catch
        {
            // Unsupported on older Windows builds
        }
    }

    private void OnTabsHostSizeChanged(object sender, SizeChangedEventArgs e) => UpdateTabWidths();

    private void OnTabScrollMouseWheel(object sender, MouseWheelEventArgs e)
    {
        TabScrollViewer.ScrollToHorizontalOffset(TabScrollViewer.HorizontalOffset - e.Delta * 0.6);
        e.Handled = true;
    }

    private void OnTopStripMouseEnter(object sender, MouseEventArgs e)
    {
        if (!_state.TopAutoHidden || _state.Route != "tab") return;
        _topStripHovered = true;
        ApplyChromeLayout();
    }

    private void OnTopStripMouseLeave(object sender, MouseEventArgs e)
    {
        if (!_state.TopAutoHidden || _state.Route != "tab") return;
        _topStripHovered = false;
        ApplyChromeLayout();
    }

    private void OnTitleAreaMouseDown(object sender, MouseButtonEventArgs e)
    {
        if (e.OriginalSource is FrameworkElement fe && FindAncestor<Button>(fe) is not null)
            return;
        if (e.ClickCount == 2)
        {
            WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
            return;
        }
        if (e.ButtonState == MouseButtonState.Pressed)
            DragMove();
    }

    private static T? FindAncestor<T>(DependencyObject? current) where T : DependencyObject
    {
        while (current is not null)
        {
            if (current is T match) return match;
            current = VisualTreeHelper.GetParent(current);
        }
        return null;
    }

    private void OnTabStripDragOver(object sender, DragEventArgs e)
    {
        if (!HasDropUrl(e.Data)) return;
        e.Effects = DragDropEffects.Link;
        e.Handled = true;
        TopTabStripBorder.BorderBrush = (Brush)FindResource("PrimaryBrush");
    }

    private void OnTabStripDragLeave(object sender, DragEventArgs e) =>
        TopTabStripBorder.BorderBrush = (Brush)FindResource("TabStripBorderBrush");

    private void OnTabStripDrop(object sender, DragEventArgs e)
    {
        TopTabStripBorder.BorderBrush = (Brush)FindResource("TabStripBorderBrush");
        if (!HasDropUrl(e.Data)) return;
        e.Handled = true;
        var (url, rejected) = ExtractDroppedUrlFromData(e.Data);
        if (rejected)
        {
            _bridge.EmitShellAction(new { type = "unsafe-drop" });
            return;
        }
        if (!string.IsNullOrEmpty(url))
            _bridge.EmitShellAction(new { type = "open-url-new-tab", url });
    }

    private void OnBrandHomeClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "home" });
    private void OnNavLoginClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "login" });
    private void OnToggleRailClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "toggle-rail-expanded" });
    private void OnNewTabClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "open-new-tab" });
    private void OnTabBackClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "tab-back" });
    private void OnTabForwardClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "tab-forward" });
    private void OnTabReloadClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "tab-reload" });
    private void OnOpenExternalTabClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "open-external" });
    private void OnToggleZenClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "toggle-zen" });

    private void OnCommandPaletteClick(object sender, RoutedEventArgs e)
    {
        _bridge.EmitShellAction(new { type = "open-command-palette" });
        ShellWebView.Focus();
    }

    private void OnDownloadsBtnClick(object sender, RoutedEventArgs e)
    {
        RenderDownloadsPopup();
        DownloadsPopup.IsOpen = !DownloadsPopup.IsOpen;
    }

    private void OnAdGuardBtnClick(object sender, RoutedEventArgs e)
    {
        RenderAdGuardPopup();
        AdGuardPopup.IsOpen = !AdGuardPopup.IsOpen;
    }

    private void OnLayoutMenuClick(object sender, RoutedEventArgs e)
    {
        RenderLayoutPopup();
        LayoutPopup.IsOpen = !LayoutPopup.IsOpen;
    }

    private void OnToggleAdGuardClick(object sender, RoutedEventArgs e)
    {
        AdGuardPopup.IsOpen = false;
        _bridge.EmitShellAction(new { type = "toggle-adblock", enabled = !_state.AdBlockEnabled });
    }

    private void OnOpenDownloadFolderClick(object sender, RoutedEventArgs e)
    {
        DownloadsPopup.IsOpen = false;
        var cfg = ConfigStore.LoadConfigFrom(ConfigStore.ConfigFilePath());
        var custom = cfg.Preferences.DownloadDir?.Trim();
        var dir = !string.IsNullOrEmpty(custom) && Directory.Exists(custom) ? custom : ConfigStore.DefaultDownloadDir();
        if (!string.IsNullOrEmpty(dir)) TabManager.OpenFolder(dir);
    }

    private void OnViewAllDownloadsClick(object sender, RoutedEventArgs e)
    {
        DownloadsPopup.IsOpen = false;
        _bridge.EmitShellAction(new { type = "set-route", route = "downloads" });
    }

    private void OnZoomOutClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "adjust-zoom", delta = -0.1 });
    private void OnZoomInClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "adjust-zoom", delta = 0.1 });
    private void OnZoomResetClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-zoom", zoom = 0.9 });

    private void OnMinimizeClick(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void OnMaxRestoreClick(object sender, RoutedEventArgs e) => WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    private void OnCloseClick(object sender, RoutedEventArgs e) => Close();

    // WM_GETMINMAXINFO hook ensures frameless window maximizes strictly to monitor work area across any DPI (100/125/150%+)
    private static IntPtr WindowProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == NativeMethods.WM_GETMINMAXINFO)
        {
            var mmi = Marshal.PtrToStructure<NativeMethods.MINMAXINFO>(lParam);
            var monitor = NativeMethods.MonitorFromWindow(hwnd, NativeMethods.MONITOR_DEFAULTTONEAREST);
            if (monitor != IntPtr.Zero)
            {
                var info = new NativeMethods.MONITORINFO { cbSize = Marshal.SizeOf<NativeMethods.MONITORINFO>() };
                if (NativeMethods.GetMonitorInfo(monitor, ref info))
                {
                    var work = info.rcWork;
                    var mon = info.rcMonitor;
                    mmi.ptMaxPosition.X = Math.Abs(work.Left - mon.Left);
                    mmi.ptMaxPosition.Y = Math.Abs(work.Top - mon.Top);
                    mmi.ptMaxSize.X = Math.Abs(work.Right - work.Left);
                    mmi.ptMaxSize.Y = Math.Abs(work.Bottom - work.Top);
                    Marshal.StructureToPtr(mmi, lParam, true);
                    handled = true;
                }
            }
        }
        return IntPtr.Zero;
    }

    private static class NativeMethods
    {
        public const int WM_NCLBUTTONDOWN = 0x00A1;
        public const int WM_GETMINMAXINFO = 0x0024;
        public const int HTCAPTION = 0x0002;
        public const int MONITOR_DEFAULTTONEAREST = 2;
        public const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20;
        public const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
        public const int DWMWA_BORDER_COLOR = 34;
        public const int DWMWCP_ROUND = 2;

        [DllImport("dwmapi.dll", PreserveSig = true)]
        public static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        [DllImport("user32.dll")]
        public static extern bool ReleaseCapture();

        [DllImport("user32.dll")]
        public static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern IntPtr MonitorFromWindow(IntPtr handle, int flags);

        [DllImport("user32.dll")]
        public static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT { public int X; public int Y; }

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        public struct MINMAXINFO
        {
            public POINT ptReserved;
            public POINT ptMaxSize;
            public POINT ptMaxPosition;
            public POINT ptMinTrackSize;
            public POINT ptMaxTrackSize;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MONITORINFO
        {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public int dwFlags;
        }
    }
}
