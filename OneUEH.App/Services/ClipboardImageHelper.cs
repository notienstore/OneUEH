using System.IO;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media.Imaging;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using OneUEH.Core;

namespace OneUEH.App.Services;

/// <summary>
/// Improves clipboard image pasting inside embedded WebView2 tabs (e.g. Claude, Teams, Gmail, Messenger)
/// without exposing WebMessageReceived or host objects to remote web content.
/// </summary>
public static class ClipboardImageHelper
{
    private const string PassivePasteTrackerScript = """
        (() => {
          if (window.__oneUehPasteTrackInstalled) return;
          window.__oneUehPasteTrackInstalled = true;
          window.__oneUehLastImagePasteAt = 0;
          document.addEventListener('paste', (e) => {
            try {
              const cd = e.clipboardData;
              if (!cd) return;
              const hasImgItem = cd.items && Array.from(cd.items).some(
                (it) => it && it.kind === 'file' && typeof it.type === 'string' && it.type.startsWith('image/')
              );
              const hasImgFile = cd.files && Array.from(cd.files).some(
                (f) => f && typeof f.type === 'string' && f.type.startsWith('image/')
              );
              if (hasImgItem || hasImgFile) {
                window.__oneUehLastImagePasteAt = Date.now();
              }
            } catch {}
          }, true);
        })();
        """;

    private static readonly HttpClient ImageHttp = new(new HttpClientHandler
    {
        AllowAutoRedirect = false,
    })
    {
        Timeout = TimeSpan.FromSeconds(8),
    };

    private static long _lastPasteTriggerTicks;

    private sealed record ImagePayload(string FileName, string MimeType, string Base64Data);

    public static void Attach(WebView2 view, CoreWebView2 core)
    {
        view.AllowExternalDrop = true;

        core.PermissionRequested += (_, args) =>
        {
            if (args.PermissionKind != CoreWebView2PermissionKind.ClipboardRead)
                return;

            // Never persist silent grants; allow only direct user-initiated gestures on HTTPS origins.
            args.SavesInProfile = false;
            if (ClipboardImageParser.ShouldGrantClipboardRead(args.IsUserInitiated, args.Uri))
            {
                args.State = CoreWebView2PermissionState.Allow;
                args.Handled = true;
            }
        };

        _ = core.AddScriptToExecuteOnDocumentCreatedAsync(PassivePasteTrackerScript);

        core.ContextMenuRequested += (_, e) =>
        {
            try
            {
                if (!e.ContextMenuTarget.IsEditable || !HasClipboardImageCandidate())
                    return;

                var item = core.Environment.CreateContextMenuItem(
                    "Dán ảnh từ bộ nhớ tạm",
                    null,
                    CoreWebView2ContextMenuItemKind.Command);
                item.CustomItemSelected += async (_, _) =>
                {
                    await PasteClipboardImagesAsync(core, checkNativeHandledFirst: false);
                };

                var insertAt = 0;
                for (var i = 0; i < e.MenuItems.Count; i++)
                {
                    if (string.Equals(e.MenuItems[i].Name, "paste", StringComparison.OrdinalIgnoreCase))
                    {
                        insertAt = i + 1;
                        break;
                    }
                }
                e.MenuItems.Insert(insertAt, item);
            }
            catch
            {
                // Never block native context menu if clipboard is locked
            }
        };

        view.PreviewKeyDown += (_, e) =>
        {
            var key = e.Key == Key.System ? e.SystemKey : e.Key;
            var mods = Keyboard.Modifiers;
            if (key != Key.V
                || !mods.HasFlag(ModifierKeys.Control)
                || mods.HasFlag(ModifierKeys.Alt)
                || mods.HasFlag(ModifierKeys.Shift))
                return;

            // Throttle auto-repeat key holds
            var nowTicks = Environment.TickCount64;
            if (nowTicks - Interlocked.Read(ref _lastPasteTriggerTicks) < 250)
                return;

            if (!HasClipboardImageCandidate())
                return;

            Interlocked.Exchange(ref _lastPasteTriggerTicks, nowTicks);
            // Do NOT set e.Handled = true: let Chromium's native paste run first.
            _ = PasteClipboardImagesAsync(core, checkNativeHandledFirst: true);
        };
    }

    private static bool HasClipboardImageCandidate()
    {
        try
        {
            if (Clipboard.ContainsFileDropList())
            {
                var files = Clipboard.GetFileDropList();
                foreach (var f in files)
                {
                    if (ClipboardImageParser.GetImageMimeType(f) is not null)
                        return true;
                }
            }

            if (Clipboard.ContainsData("PNG") || Clipboard.ContainsImage())
                return true;

            if (Clipboard.ContainsData(DataFormats.Html))
            {
                var html = Clipboard.GetData(DataFormats.Html) as string;
                if (ClipboardImageParser.TryExtractSingleImageFromHtml(html) is not null)
                    return true;
            }
        }
        catch (ExternalException)
        {
            // Clipboard temporarily locked by another app
        }
        catch
        {
            // Ignore malformed clipboard payloads
        }
        return false;
    }

    private static async Task PasteClipboardImagesAsync(CoreWebView2 core, bool checkNativeHandledFirst)
    {
        try
        {
            // Snapshot clipboard data immediately on the UI (STA) thread.
            var snapshot = CaptureClipboardSnapshot();
            if (snapshot is null)
                return;

            if (checkNativeHandledFirst)
            {
                // Give Chromium's native paste event a short window to deliver image/* files.
                await Task.Delay(120);
                var recentRaw = await core.ExecuteScriptAsync(
                    "(window.__oneUehLastImagePasteAt && (Date.now() - window.__oneUehLastImagePasteAt) < 350) ? true : false");
                if (string.Equals(recentRaw?.Trim(), "true", StringComparison.OrdinalIgnoreCase))
                    return;
            }

            var payloads = await ResolveSnapshotToPayloadsAsync(snapshot);
            if (payloads.Count == 0)
                return;

            await InjectImagesIntoDomAsync(core, payloads);
        }
        catch
        {
            // Never surface background paste errors as crashing exceptions
        }
    }

    private sealed record ClipboardSnapshot(
        List<string> ImageFiles,
        byte[]? PngBytes,
        ClipboardHtmlImageSource? HtmlImage);

    private static ClipboardSnapshot? CaptureClipboardSnapshot()
    {
        try
        {
            if (Clipboard.ContainsFileDropList())
            {
                var raw = new List<string>();
                foreach (var item in Clipboard.GetFileDropList())
                {
                    if (!string.IsNullOrWhiteSpace(item))
                        raw.Add(item);
                }
                var filtered = ClipboardImageParser.FilterImageFiles(
                    raw,
                    p => File.Exists(p) ? new FileInfo(p).Length : 0);
                if (filtered.Count > 0)
                    return new ClipboardSnapshot(filtered, null, null);
            }

            var pngBytes = TryReadPngOrBitmapBytes();
            if (pngBytes is not null && pngBytes.Length > 0 && pngBytes.Length <= ClipboardImageParser.MaxImageBytes)
                return new ClipboardSnapshot([], pngBytes, null);

            if (Clipboard.ContainsData(DataFormats.Html))
            {
                var html = Clipboard.GetData(DataFormats.Html) as string;
                var imgSrc = ClipboardImageParser.TryExtractSingleImageFromHtml(html);
                if (imgSrc is not null)
                    return new ClipboardSnapshot([], null, imgSrc);
            }
        }
        catch (ExternalException)
        {
            // Clipboard locked by another process
        }
        catch
        {
            // Ignore unreadable clipboard formats
        }
        return null;
    }

    private static byte[]? TryReadPngOrBitmapBytes()
    {
        // Prefer raw PNG stream (preserves alpha & avoids re-encoding Chrome/Edge Copy Image).
        try
        {
            if (Clipboard.ContainsData("PNG"))
            {
                var data = Clipboard.GetData("PNG");
                if (data is MemoryStream ms)
                    return ms.ToArray();
                if (data is Stream s)
                {
                    using var copy = new MemoryStream();
                    s.CopyTo(copy);
                    if (copy.Length > 0)
                        return copy.ToArray();
                }
                if (data is byte[] arr && arr.Length > 0)
                    return arr;
            }
        }
        catch
        {
            // Fall through to BitmapSource conversion
        }

        try
        {
            if (Clipboard.ContainsImage())
            {
                var bmp = Clipboard.GetImage();
                if (bmp is not null)
                {
                    var encoder = new PngBitmapEncoder();
                    encoder.Frames.Add(BitmapFrame.Create(bmp));
                    using var ms = new MemoryStream();
                    encoder.Save(ms);
                    return ms.ToArray();
                }
            }
        }
        catch
        {
            // Ignore invalid DIB/bitmap clipboard payload
        }

        return null;
    }

    private static async Task<List<ImagePayload>> ResolveSnapshotToPayloadsAsync(ClipboardSnapshot snapshot)
    {
        var results = new List<ImagePayload>();

        if (snapshot.ImageFiles.Count > 0)
        {
            var idx = 0;
            foreach (var path in snapshot.ImageFiles)
            {
                try
                {
                    var bytes = await File.ReadAllBytesAsync(path);
                    if (bytes.Length == 0 || bytes.Length > ClipboardImageParser.MaxImageBytes)
                        continue;
                    var mime = ClipboardImageParser.DetectImageMimeFromBytes(bytes)
                               ?? ClipboardImageParser.GetImageMimeType(path)
                               ?? "image/png";
                    var name = Path.GetFileName(path);
                    if (string.IsNullOrWhiteSpace(name))
                        name = ClipboardImageParser.BuildSuggestedFileName(mime, idx);
                    results.Add(new ImagePayload(name, mime, Convert.ToBase64String(bytes)));
                    idx++;
                }
                catch
                {
                    // Skip unreadable file
                }
            }
            return results;
        }

        if (snapshot.PngBytes is not null)
        {
            var mime = ClipboardImageParser.DetectImageMimeFromBytes(snapshot.PngBytes) ?? "image/png";
            results.Add(new ImagePayload(
                ClipboardImageParser.BuildSuggestedFileName(mime),
                mime,
                Convert.ToBase64String(snapshot.PngBytes)));
            return results;
        }

        if (snapshot.HtmlImage is not null)
        {
            var img = snapshot.HtmlImage;
            if (img.Kind == ClipboardHtmlImageKind.DataUri)
            {
                if (ClipboardImageParser.TryDecodeDataImageUri(img.Value, out var bytes, out var mime, out var fileName))
                    results.Add(new ImagePayload(fileName, mime, Convert.ToBase64String(bytes)));
            }
            else if (img.Kind == ClipboardHtmlImageKind.HttpsUrl && Uri.TryCreate(img.Value, UriKind.Absolute, out var uri))
            {
                var fetched = await FetchSafeRemoteImageAsync(uri);
                if (fetched is not null)
                    results.Add(fetched);
            }
        }

        return results;
    }

    private static async Task<ImagePayload?> FetchSafeRemoteImageAsync(Uri startUri)
    {
        var current = startUri;
        for (var hop = 0; hop < 3; hop++)
        {
            if (!ClipboardImageParser.IsSafeRemoteImageUri(current))
                return null;

            using var req = new HttpRequestMessage(HttpMethod.Get, current);
            req.Headers.UserAgent.ParseAdd("OneUEH-Desktop/2.0");
            using var resp = await ImageHttp.SendAsync(req, HttpCompletionOption.ResponseHeadersRead);

            if ((int)resp.StatusCode is >= 300 and < 400 && resp.Headers.Location is not null)
            {
                current = resp.Headers.Location.IsAbsoluteUri
                    ? resp.Headers.Location
                    : new Uri(current, resp.Headers.Location);
                continue;
            }

            if (!resp.IsSuccessStatusCode)
                return null;

            if (resp.Content.Headers.ContentLength is long len && len > ClipboardImageParser.MaxImageBytes)
                return null;

            await using var remote = await resp.Content.ReadAsStreamAsync();
            using var ms = new MemoryStream();
            var buffer = new byte[16 * 1024];
            int read;
            while ((read = await remote.ReadAsync(buffer)) > 0)
            {
                if (ms.Length + read > ClipboardImageParser.MaxImageBytes)
                    return null;
                ms.Write(buffer, 0, read);
            }

            var bytes = ms.ToArray();
            if (bytes.Length == 0)
                return null;

            var headerMime = resp.Content.Headers.ContentType?.MediaType;
            var mime = ClipboardImageParser.DetectImageMimeFromBytes(bytes)
                       ?? (ClipboardImageParser.IsAllowedImageMime(headerMime) ? headerMime! : null);
            if (mime is null)
                return null;

            return new ImagePayload(
                ClipboardImageParser.BuildSuggestedFileName(mime),
                mime,
                Convert.ToBase64String(bytes));
        }
        return null;
    }

    private static async Task InjectImagesIntoDomAsync(CoreWebView2 core, List<ImagePayload> payloads)
    {
        var json = JsonSerializer.Serialize(payloads, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        });

        // One-way DOM injection: constructs real File objects via DataTransfer and dispatches paste (or drop fallback).
        var script = $$"""
            (() => {
              const items = {{json}};
              const active = document.activeElement;
              if (active && active.tagName === 'INPUT') {
                const t = (active.type || 'text').toLowerCase();
                if (t !== 'file') return false;
              }
              const dt = new DataTransfer();
              for (const item of items) {
                const bin = atob(item.base64Data);
                const bytes = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                const file = new File([bytes], item.fileName, { type: item.mimeType, lastModified: Date.now() });
                dt.items.add(file);
              }
              if (dt.files.length === 0) return false;

              let target = active && active !== document.body && active !== document.documentElement
                ? active
                : (document.querySelector('[contenteditable="true"], textarea') || document.body);
              if (!target) return false;

              window.__oneUehLastImagePasteAt = Date.now();
              const pasteEvent = new ClipboardEvent('paste', {
                bubbles: true,
                cancelable: true,
                clipboardData: dt,
              });
              target.dispatchEvent(pasteEvent);

              if (!pasteEvent.defaultPrevented) {
                const dropTarget = document.querySelector('[contenteditable="true"], textarea, form, main') || target;
                for (const type of ['dragenter', 'dragover', 'drop']) {
                  dropTarget.dispatchEvent(new DragEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    dataTransfer: dt,
                  }));
                }
              }
              return true;
            })();
            """;

        await core.ExecuteScriptAsync(script);
    }
}
