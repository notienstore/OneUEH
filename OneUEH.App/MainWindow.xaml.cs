using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using OneUEH.App.Services;
using OneUEH.Core;
using Path = System.IO.Path;

namespace OneUEH.App;

public partial class MainWindow : Window
{
    private readonly AppConfig _initialConfig;
    private readonly AppLockService _appLock;
    private readonly TabManager _tabs;
    private readonly HostBridge _bridge;
    private readonly TrayService _tray;

    private ShellStateDto _state = new();
    private bool _fullscreenShell;
    private bool _isClosingForExit;
    private string? _editingTabId;
    private string? _dragTabId;
    private Point _dragStartPoint;
    private bool _tabDragging;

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

        _tabs.FaviconUpdated += (_, _) => Dispatcher.InvokeAsync(RenderTabs);
        _tabs.DownloadStartedWhileWebVisible += _ => Dispatcher.InvokeAsync(() =>
        {
            RenderDownloadsPopup();
            DownloadsPopup.IsOpen = true;
        });

        RestoreWindowBounds();
        LoadBrandImages();
        ApplyThemePreference(initialConfig.Preferences.Theme);
        RenderRail();
        RenderTabs();
        RenderAdGuardPopup();

        Loaded += async (_, _) =>
        {
            try
            {
                await _tabs.InitializeShellAsync(_bridge.HandleMessageJson);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    $"Không thể khởi tạo WebView2 Runtime:\n{ex.Message}\n\nVui lòng cài Microsoft Edge WebView2 Runtime.",
                    "OneUEH",
                    MessageBoxButton.OK,
                    MessageBoxImage.Error);
            }
        };

        StateChanged += (_, _) =>
        {
            var max = WindowState == WindowState.Maximized;
            MaxRestoreGlyph.Text = max ? "\uE923" : "\uE922";
            MaxRestoreBtn.ToolTip = max ? "Khôi phục" : "Phóng to";
            WindowFrame.BorderThickness = max ? new Thickness(0) : new Thickness(1);
            WindowFrame.Margin = max ? new Thickness(7) : new Thickness(0);
            _bridge.Emit("window-maximized", max);
        };

        PreviewKeyDown += (_, e) =>
        {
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
        Focus();
    }

    public void HandleCloseRequest() => Close();

    public async Task QuitCleanlyAsync()
    {
        if (_isClosingForExit)
            return;
        _isClosingForExit = true;
        SaveCurrentWindowBounds();
        _tabs.CloseAllTabs();
        await Task.Delay(260);
        ForceExitApp();
    }

    public void ForceExitApp()
    {
        _isClosingForExit = true;
        _tray.Dispose();
        Application.Current.Shutdown(0);
    }

    public void ApplyThemePreference(string themePref)
    {
        Dispatcher.InvokeAsync(() =>
        {
            ((App)Application.Current).ApplyTheme(themePref);
            RenderRail();
            RenderTabs();
            RenderAdGuardPopup();
        });
    }

    public void SetFullscreenShell(bool fullscreen)
    {
        Dispatcher.InvokeAsync(() =>
        {
            _fullscreenShell = fullscreen;
            ApplyChromeLayout();
        });
    }

    public void UpdateShellState(ShellStateDto state)
    {
        Dispatcher.InvokeAsync(() =>
        {
            var prevTheme = _state.Theme;
            _state = state;
            if (!string.Equals(prevTheme, state.Theme, StringComparison.OrdinalIgnoreCase))
                ((App)Application.Current).ApplyTheme(state.Theme);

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

        var railW = _state.RailExpanded ? 216 : _state.CompactRail ? 62 : 74;
        RailColumn.Width = new GridLength(railW);
        LeftRail.Visibility = Visibility.Visible;
        TopBarRow.Height = new GridLength(40);
        TopTabStripBorder.Visibility = Visibility.Visible;
        ZenBar.Visibility = Visibility.Collapsed;
    }

    private void RenderRail()
    {
        var expanded = _state.RailExpanded;
        BrandRow.Height = new GridLength(expanded ? 60 : 46);
        AccountRow.Height = new GridLength(expanded ? 60 : 52);
        BrandExpandedGrid.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        BrandCollapsedBtn.Visibility = expanded ? Visibility.Collapsed : Visibility.Visible;

        Tier1Header.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        NavHomeText.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        NavCatalogText.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        NavContactsText.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;

        Tier2Header.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        Tier3Header.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        UtilAddText.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        UtilThemeText.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        UtilPersonalizeText.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        UtilSettingsText.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        ExpandRailBtn.Visibility = expanded ? Visibility.Collapsed : Visibility.Visible;

        AccountTextPanel.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;
        AccountChevron.Visibility = expanded ? Visibility.Visible : Visibility.Collapsed;

        var primarySoft = (Brush)FindResource("PrimarySoftBrush");
        NavHomeBtn.Background = _state.Route == "home" ? primarySoft : Brushes.Transparent;
        NavCatalogBtn.Background = _state.Route == "catalog" ? primarySoft : Brushes.Transparent;
        NavContactsBtn.Background = _state.Route == "contacts" ? primarySoft : Brushes.Transparent;
        UtilPersonalizeBtn.Background = _state.Route == "personalize" ? primarySoft : Brushes.Transparent;
        UtilSettingsBtn.Background = _state.Route == "settings" ? primarySoft : Brushes.Transparent;
        AccountBtn.Background = _state.Route == "login" ? primarySoft : Brushes.Transparent;

        NavHomeBar.Visibility = _state.Route == "home" ? Visibility.Visible : Visibility.Collapsed;
        NavCatalogBar.Visibility = _state.Route == "catalog" ? Visibility.Visible : Visibility.Collapsed;
        NavContactsBar.Visibility = _state.Route == "contacts" ? Visibility.Visible : Visibility.Collapsed;
        NavPersonalizeBar.Visibility = _state.Route == "personalize" ? Visibility.Visible : Visibility.Collapsed;
        NavSettingsBar.Visibility = _state.Route == "settings" ? Visibility.Visible : Visibility.Collapsed;
        NavLoginBar.Visibility = _state.Route == "login" ? Visibility.Visible : Visibility.Collapsed;

        // Theme label & glyph
        UtilThemeGlyph.Text = _state.Theme switch
        {
            "dark" => "\uE708",
            "light" => "\uE706",
            _ => "\uE7F4",
        };
        UtilThemeText.Text = _state.Theme switch
        {
            "dark" => "Giao diện: Tối",
            "light" => "Giao diện: Sáng",
            _ => "Giao diện: Tự động",
        };

        // Account footer
        AccountIcon.Source = PortalIconFactory.Get(_state.AnySignedIn ? "AccountVerified" : "AccountAvatar");
        AccountTitleText.Text = string.IsNullOrWhiteSpace(_state.AuthTitle) ? "Đăng nhập UEH" : _state.AuthTitle;
        AccountStatusText.Text = string.IsNullOrWhiteSpace(_state.AuthStatusText) ? "SSO · Google · Teams" : _state.AuthStatusText;
        AccountStatusText.Foreground = (Brush)FindResource(
            _state.AnySignedIn ? "SuccessBrush" : _state.NeedsLogin ? "UehOrangeTextBrush" : "MutedForegroundBrush");
        AccountNeedsLoginDot.Visibility = !_state.AnySignedIn && _state.NeedsLogin ? Visibility.Visible : Visibility.Collapsed;

        // Pinned modules
        PinnedCountText.Text = _state.PinnedModules.Count.ToString();
        PinnedPanel.Children.Clear();
        foreach (var mod in _state.PinnedModules)
        {
            var btn = new Button
            {
                Style = (Style)FindResource("RailBtn"),
                Height = expanded ? 33 : 42,
                Padding = expanded ? new Thickness(8, 0, 8, 0) : new Thickness(2, 4, 2, 4),
                Margin = new Thickness(0, 1, 0, 1),
                Background = mod.IsActive ? primarySoft : Brushes.Transparent,
                ToolTip = mod.Title,
            };

            var modId = mod.Id;
            btn.Click += (_, _) => _bridge.EmitShellAction(new { type = "open-module", id = modId });

            var grid = new Grid();
            if (mod.IsActive)
            {
                grid.Children.Add(new Rectangle
                {
                    Width = 3,
                    Height = 16,
                    RadiusX = 1.5,
                    RadiusY = 1.5,
                    Fill = (Brush)FindResource("UehOrangeBrush"),
                    HorizontalAlignment = HorizontalAlignment.Left,
                    Margin = new Thickness(expanded ? -8 : -2, 0, 0, 0),
                });
            }

            if (expanded)
            {
                var row = new Grid();
                row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
                row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

                var img = new Image
                {
                    Source = PortalIconFactory.Get(mod.Icon),
                    Width = 20,
                    Height = 20,
                };
                Grid.SetColumn(img, 0);
                row.Children.Add(img);

                var label = new TextBlock
                {
                    Text = string.IsNullOrWhiteSpace(mod.ExpandedLabel) ? mod.Title : mod.ExpandedLabel,
                    FontSize = 12.5,
                    FontWeight = mod.IsActive ? FontWeights.SemiBold : FontWeights.Medium,
                    Foreground = (Brush)FindResource(mod.IsActive ? "PrimaryBrush" : "ForegroundBrush"),
                    VerticalAlignment = VerticalAlignment.Center,
                    TextTrimming = TextTrimming.CharacterEllipsis,
                    Margin = new Thickness(9, 0, 4, 0),
                };
                Grid.SetColumn(label, 1);
                row.Children.Add(label);

                if (mod.IsOpen && !mod.IsActive)
                {
                    var dot = new Ellipse
                    {
                        Width = 6,
                        Height = 6,
                        Fill = (Brush)FindResource("SuccessBrush"),
                        VerticalAlignment = VerticalAlignment.Center,
                    };
                    Grid.SetColumn(dot, 2);
                    row.Children.Add(dot);
                }
                grid.Children.Add(row);
            }
            else
            {
                var stack = new StackPanel
                {
                    HorizontalAlignment = HorizontalAlignment.Center,
                    VerticalAlignment = VerticalAlignment.Center,
                };
                var iconWrap = new Grid { HorizontalAlignment = HorizontalAlignment.Center };
                iconWrap.Children.Add(new Image
                {
                    Source = PortalIconFactory.Get(mod.Icon),
                    Width = 20,
                    Height = 20,
                });
                if (mod.IsOpen && !mod.IsActive)
                {
                    iconWrap.Children.Add(new Ellipse
                    {
                        Width = 5,
                        Height = 5,
                        Fill = (Brush)FindResource("SuccessBrush"),
                        HorizontalAlignment = HorizontalAlignment.Right,
                        VerticalAlignment = VerticalAlignment.Top,
                        Margin = new Thickness(0, -1, -3, 0),
                    });
                }
                stack.Children.Add(iconWrap);
                stack.Children.Add(new TextBlock
                {
                    Text = mod.ShortTitle,
                    FontSize = 9.5,
                    Foreground = (Brush)FindResource(mod.IsActive ? "PrimaryBrush" : "ForegroundSoftBrush"),
                    TextAlignment = TextAlignment.Center,
                    TextTrimming = TextTrimming.CharacterEllipsis,
                    Margin = new Thickness(0, 2, 0, 0),
                });
                grid.Children.Add(stack);
            }

            btn.Content = grid;
            PinnedPanel.Children.Add(btn);
        }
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

        TabsPanel.Children.Clear();
        for (var i = 0; i < _state.Tabs.Count; i++)
        {
            var tab = _state.Tabs[i];
            var isActive = _state.Route == "tab" && _state.ActiveTabId == tab.Id;
            var isEditing = _editingTabId == tab.Id;
            var nextIsActive = i < _state.Tabs.Count - 1 && _state.Route == "tab" && _state.ActiveTabId == _state.Tabs[i + 1].Id;

            var border = new Border
            {
                Tag = tab.Id,
                Width = isEditing ? 320 : 186,
                MinWidth = isEditing ? 240 : 68,
                Height = isActive ? 34 : 30,
                Margin = isActive ? new Thickness(2, 6, 2, 0) : new Thickness(1, 8, 1, 2),
                Padding = new Thickness(10, 0, 6, 0),
                CornerRadius = isActive ? new CornerRadius(8, 8, 0, 0) : new CornerRadius(6),
                Background = isActive ? (Brush)FindResource("TabActiveBrush") : Brushes.Transparent,
                Cursor = isEditing ? Cursors.IBeam : Cursors.Hand,
                AllowDrop = true,
                ToolTip = isEditing ? null : $"{tab.Title} — {tab.Url}",
            };

            var tabId = tab.Id;
            var tabUrl = tab.Url;

            border.MouseEnter += (_, _) =>
            {
                if (!isActive)
                    border.Background = (Brush)FindResource("TabInactiveHoverBrush");
            };
            border.MouseLeave += (_, _) =>
            {
                if (!isActive)
                    border.Background = Brushes.Transparent;
            };

            border.MouseLeftButtonDown += (_, e) =>
            {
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
                border.CaptureMouse();
            };
            border.MouseMove += (_, e) =>
            {
                if (_dragTabId != tabId || e.LeftButton != MouseButtonState.Pressed)
                    return;
                var pos = e.GetPosition(TabsPanel);
                if (!_tabDragging && Math.Abs(pos.X - _dragStartPoint.X) < 6)
                    return;
                _tabDragging = true;

                // Reorder against sibling midpoints
                for (var idx = 0; idx < TabsPanel.Children.Count; idx++)
                {
                    if (TabsPanel.Children[idx] is not Border sib || sib.Tag is not string sibId || sibId == tabId)
                        continue;
                    var sibPos = sib.TranslatePoint(new Point(0, 0), TabsPanel);
                    var mid = sibPos.X + sib.ActualWidth / 2;
                    var fromIdx = _state.Tabs.FindIndex(t => t.Id == tabId);
                    var toIdx = _state.Tabs.FindIndex(t => t.Id == sibId);
                    if ((fromIdx < toIdx && pos.X > mid) || (fromIdx > toIdx && pos.X < mid))
                    {
                        _bridge.EmitShellAction(new { type = "reorder-tabs", fromId = tabId, toId = sibId });
                        break;
                    }
                }
            };
            border.MouseLeftButtonUp += (_, _) =>
            {
                border.ReleaseMouseCapture();
                if (_dragTabId == tabId && !_tabDragging && !isEditing)
                    _bridge.EmitShellAction(new { type = "activate-tab", tabId });
                _dragTabId = null;
                _tabDragging = false;
            };

            // Native OLE drop directly onto tab -> navigate / detach tab!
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
                    return;
                if (!string.IsNullOrEmpty(url))
                    _bridge.EmitShellAction(new { type = "navigate-tab", tabId, url });
            };

            var row = new Grid();
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

            var iconSource = tab.IsBrowser ? (_tabs.GetTabFavicon(tab.Id) ?? PortalIconFactory.Get(tab.Icon)) : PortalIconFactory.Get(tab.Icon);
            var iconImg = new Image { Source = iconSource, Width = 15, Height = 15, VerticalAlignment = VerticalAlignment.Center };
            Grid.SetColumn(iconImg, 0);
            row.Children.Add(iconImg);

            if (isEditing)
            {
                var box = new TextBox
                {
                    Text = tabUrl == "oneueh://newtab" ? string.Empty : tabUrl,
                    FontFamily = new FontFamily("Consolas, Segoe UI"),
                    FontSize = 11.5,
                    Height = 24,
                    VerticalContentAlignment = VerticalAlignment.Center,
                    Padding = new Thickness(6, 0, 6, 0),
                    Margin = new Thickness(7, 0, 4, 0),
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
                        if (!string.IsNullOrEmpty(val) && val != tabUrl)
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
                Grid.SetColumn(box, 1);
                row.Children.Add(box);
            }
            else
            {
                var titleText = new TextBlock
                {
                    Text = tab.Title,
                    FontSize = 12,
                    FontWeight = isActive ? FontWeights.SemiBold : FontWeights.Medium,
                    Foreground = (Brush)FindResource(isActive ? "ForegroundBrush" : "ForegroundSoftBrush"),
                    VerticalAlignment = VerticalAlignment.Center,
                    TextTrimming = TextTrimming.CharacterEllipsis,
                    Margin = new Thickness(7, 0, 4, 0),
                };
                Grid.SetColumn(titleText, 1);
                row.Children.Add(titleText);
            }

            if (tab.Loading)
            {
                var dot = new Ellipse
                {
                    Width = 6,
                    Height = 6,
                    Fill = (Brush)FindResource("UehOrangeBrush"),
                    VerticalAlignment = VerticalAlignment.Center,
                    Margin = new Thickness(0, 0, 4, 0),
                };
                Grid.SetColumn(dot, 2);
                row.Children.Add(dot);
            }

            var closeBtn = new Button
            {
                Width = 18,
                Height = 18,
                Style = (Style)FindResource("ChromeIconBtn"),
                Padding = new Thickness(0),
                ToolTip = $"Đóng {tab.Title}",
                Content = new TextBlock
                {
                    Text = "\uE8BB",
                    FontFamily = new FontFamily("Segoe MDL2 Assets"),
                    FontSize = 8,
                },
            };
            closeBtn.Click += (_, e) =>
            {
                e.Handled = true;
                _bridge.EmitShellAction(new { type = "close-tab", tabId });
            };
            Grid.SetColumn(closeBtn, 3);
            row.Children.Add(closeBtn);

            border.Child = row;
            TabsPanel.Children.Add(border);

            if (!isActive && !nextIsActive && i < _state.Tabs.Count - 1)
            {
                TabsPanel.Children.Add(new Rectangle
                {
                    Width = 1,
                    Height = 15,
                    Fill = (Brush)FindResource("TabStripBorderBrush"),
                    VerticalAlignment = VerticalAlignment.Center,
                });
            }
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
                Foreground = (Brush)FindResource(item.Status == "failed" ? "DestructiveBrush" : "MutedForegroundBrush"),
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
                    Content = new TextBlock { Text = "Mở", FontSize = 11, FontWeight = FontWeights.Medium, Foreground = (Brush)FindResource("PrimaryBrush") },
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
                    HorizontalContentAlignment = HorizontalAlignment.Center,
                    ToolTip = "Hiện trong thư mục",
                    Content = new TextBlock { Text = "\uE838", FontFamily = new FontFamily("Segoe MDL2 Assets"), FontSize = 11, Foreground = (Brush)FindResource("MutedForegroundBrush") },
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
        AdGuardStatusLabel.Foreground = (Brush)FindResource(on ? "SuccessBrush" : "MutedForegroundBrush");
        var iconPath = ResolvePublicAsset(on ? "adguard-on.png" : "adguard-off.png");
        if (iconPath is not null)
            AdGuardIcon.Source = LoadBitmap(iconPath);
    }

    private void RenderLayoutPopup()
    {
        var active = _state.Tabs.FirstOrDefault(t => t.Id == _state.ActiveTabId);
        ZoomValueText.Text = $"{Math.Round((active?.Zoom ?? 1.0) * 100)}%";
        LayoutPopupTitle.Text = _state.ActiveModule is not null
            ? $"Trang: {_state.ActiveModule.ShortTitle}"
            : "Thu phóng trang";
    }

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

    private static string? ResolvePublicAsset(string fileName)
    {
        var bundled = Path.Combine(AppContext.BaseDirectory, "wwwroot", fileName);
        if (File.Exists(bundled)) return bundled;
        var devPublic = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "public", fileName));
        if (File.Exists(devPublic)) return devPublic;
        return null;
    }

    private static BitmapImage LoadBitmap(string path)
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
        if (rejected || string.IsNullOrEmpty(url))
            return;
        _bridge.EmitShellAction(new { type = "open-url-new-tab", url });
    }

    private void OnBrandHomeClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "home" });
    private void OnNavHomeClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "home" });
    private void OnNavCatalogClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "toggle-catalog" });
    private void OnNavContactsClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "contacts" });
    private void OnNavPersonalizeClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "personalize" });
    private void OnNavSettingsClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "settings" });
    private void OnNavLoginClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-route", route = "login" });
    private void OnAddCustomLinkClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "open-custom-link" });
    private void OnCycleThemeClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "cycle-theme" });
    private void OnToggleRailClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "toggle-rail-expanded" });
    private void OnNewTabClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "open-new-tab" });
    private void OnTabBackClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "tab-back" });
    private void OnTabForwardClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "tab-forward" });
    private void OnTabReloadClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "tab-reload" });
    private void OnOpenExternalTabClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "open-external" });
    private void OnToggleZenClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "toggle-zen" });
    private void OnCommandPaletteClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "open-command-palette" });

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
    private void OnZoomResetClick(object sender, RoutedEventArgs e) => _bridge.EmitShellAction(new { type = "set-zoom", zoom = 1.0 });

    private void OnMinimizeClick(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;
    private void OnMaxRestoreClick(object sender, RoutedEventArgs e) => WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    private void OnCloseClick(object sender, RoutedEventArgs e) => Close();
}
