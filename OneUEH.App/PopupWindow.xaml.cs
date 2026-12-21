using System.Windows;
using Microsoft.Web.WebView2.Core;
using OneUEH.App.Services;
using OneUEH.Core;

namespace OneUEH.App;

/// <summary>
/// Real opener-linked popup WebView2 window for OAuth/SSO/payment gateways.
/// Shares the main CoreWebView2Environment (cookies & DPAPI passwords) while
/// exposing ZERO host IPC bridge to remote web content.
/// </summary>
public partial class PopupWindow : Window
{
    private readonly CoreWebView2Environment _environment;
    private readonly Action<Uri>? _openUrlInNewTab;
    private readonly Func<CoreWebView2, CoreWebView2DownloadStartingEventArgs, Task>? _onDownload;

    public CoreWebView2? CoreWebView => BrowserView.CoreWebView2;

    public PopupWindow(
        CoreWebView2Environment environment,
        CoreWebView2WindowFeatures? features,
        Action<Uri>? openUrlInNewTab,
        Func<CoreWebView2, CoreWebView2DownloadStartingEventArgs, Task>? onDownload)
    {
        InitializeComponent();
        _environment = environment;
        _openUrlInNewTab = openUrlInNewTab;
        _onDownload = onDownload;

        if (features is not null)
        {
            if (features.HasSize)
            {
                Width = Math.Clamp(features.Width, 360, 1600);
                Height = Math.Clamp(features.Height, 360, 1000);
            }
            if (features.HasPosition)
            {
                WindowStartupLocation = WindowStartupLocation.Manual;
                Left = Math.Max(0, features.Left);
                Top = Math.Max(0, features.Top);
            }
        }

        Closed += (_, _) =>
        {
            try
            {
                BrowserView.Dispose();
            }
            catch
            {
                // Ignore disposal races during shutdown
            }
        };
    }

    public async Task InitializeAsync()
    {
        await BrowserView.EnsureCoreWebView2Async(_environment);
        var core = BrowserView.CoreWebView2;
        if (core is null)
            return;

        core.Settings.IsGeneralAutofillEnabled = true;
        core.Settings.IsPasswordAutosaveEnabled = true;
        core.Settings.AreDevToolsEnabled = true;
        core.Settings.IsStatusBarEnabled = true;
        BrowserView.ZoomFactor = 0.9;
        ClipboardImageHelper.Attach(BrowserView, core);

        core.DocumentTitleChanged += (_, _) =>
        {
            if (!string.IsNullOrWhiteSpace(core.DocumentTitle))
                Title = $"{core.DocumentTitle} — OneUEH";
        };

        core.WindowCloseRequested += (_, _) =>
        {
            Dispatcher.InvokeAsync(Close);
        };

        core.NavigationStarting += (_, e) =>
        {
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri))
                return;
            if (UrlGuard.IsExternalOsScheme(uri.Scheme))
            {
                e.Cancel = true;
                TabManager.OpenOsUri(uri);
                return;
            }
            if (uri.Scheme is not ("http" or "https" or "about" or "blob" or "data"))
            {
                e.Cancel = true;
            }
        };

        core.NewWindowRequested += async (_, e) =>
        {
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri))
                return;
            if (UrlGuard.IsExternalOsScheme(uri.Scheme))
            {
                e.Handled = true;
                TabManager.OpenOsUri(uri);
                return;
            }
            if (UrlGuard.IsSafeInlineNewWindowUrl(uri))
                return;

            if (UrlGuard.ShouldOpenPopupWindow(uri, e.WindowFeatures.HasSize))
            {
                var deferral = e.GetDeferral();
                try
                {
                    var child = new PopupWindow(_environment, e.WindowFeatures, _openUrlInNewTab, _onDownload);
                    child.Show();
                    await child.InitializeAsync();
                    if (child.CoreWebView is not null)
                    {
                        e.NewWindow = child.CoreWebView;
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
                _openUrlInNewTab?.Invoke(uri);
            }
        };

        core.DownloadStarting += async (_, e) =>
        {
            if (_onDownload is not null)
                await _onDownload(core, e);
        };
    }
}
