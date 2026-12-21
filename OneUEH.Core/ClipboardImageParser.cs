using System.Net;
using System.Net.Sockets;
using System.Text.RegularExpressions;

namespace OneUEH.Core;

public enum ClipboardHtmlImageKind
{
    DataUri,
    HttpsUrl,
}

public sealed record ClipboardHtmlImageSource(
    ClipboardHtmlImageKind Kind,
    string Value,
    string? MimeType,
    string SuggestedFileName);

/// <summary>
/// Pure, unit-testable helpers for validating Windows clipboard image sources
/// before pushing image blobs into embedded WebView2 tabs.
/// </summary>
public static partial class ClipboardImageParser
{
    public const int MaxImagesPerPaste = 4;
    public const long MaxImageBytes = 15L * 1024 * 1024; // 15 MB per image

    private static readonly Dictionary<string, string> ExtensionToMime = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".webp"] = "image/webp",
        [".gif"] = "image/gif",
        [".bmp"] = "image/bmp",
    };

    private static readonly Dictionary<string, string> MimeToExtension = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/png"] = ".png",
        ["image/jpeg"] = ".jpg",
        ["image/webp"] = ".webp",
        ["image/gif"] = ".gif",
        ["image/bmp"] = ".bmp",
    };

    public static bool ShouldGrantClipboardRead(bool isUserInitiated, string? originUri)
    {
        if (!isUserInitiated || string.IsNullOrWhiteSpace(originUri))
            return false;
        if (!Uri.TryCreate(originUri.Trim(), UriKind.Absolute, out var uri))
            return false;
        return uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase);
    }

    public static string? GetImageMimeType(string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
            return null;
        var ext = Path.GetExtension(path);
        return ExtensionToMime.TryGetValue(ext, out var mime) ? mime : null;
    }

    public static bool IsAllowedImageMime(string? mime)
    {
        if (string.IsNullOrWhiteSpace(mime))
            return false;
        var normalized = mime.Split(';')[0].Trim();
        return MimeToExtension.ContainsKey(normalized);
    }

    public static string BuildSuggestedFileName(string mime, int index = 0)
    {
        var normalized = mime.Split(';')[0].Trim();
        var ext = MimeToExtension.TryGetValue(normalized, out var mapped) ? mapped : ".png";
        return index <= 0 ? $"pasted-image{ext}" : $"pasted-image-{index + 1}{ext}";
    }

    public static List<string> FilterImageFiles(IEnumerable<string>? paths, Func<string, long>? getFileSize = null)
    {
        var result = new List<string>();
        if (paths is null)
            return result;

        foreach (var raw in paths)
        {
            if (result.Count >= MaxImagesPerPaste)
                break;
            if (string.IsNullOrWhiteSpace(raw))
                continue;
            if (GetImageMimeType(raw) is null)
                continue;

            if (getFileSize is not null)
            {
                long size;
                try
                {
                    size = getFileSize(raw);
                }
                catch
                {
                    continue;
                }
                if (size <= 0 || size > MaxImageBytes)
                    continue;
            }
            result.Add(raw);
        }
        return result;
    }

    /// <summary>
    /// Extracts a single image source strictly from image-only CF_HTML fragments
    /// (so copying text paragraphs with small inline icons is never hijacked).
    /// </summary>
    public static ClipboardHtmlImageSource? TryExtractSingleImageFromHtml(string? cfHtml)
    {
        if (string.IsNullOrWhiteSpace(cfHtml))
            return null;

        var fragment = cfHtml;
        var startIdx = cfHtml.IndexOf("<!--StartFragment-->", StringComparison.OrdinalIgnoreCase);
        if (startIdx >= 0)
        {
            startIdx += "<!--StartFragment-->".Length;
            var endIdx = cfHtml.IndexOf("<!--EndFragment-->", startIdx, StringComparison.OrdinalIgnoreCase);
            fragment = endIdx > startIdx ? cfHtml[startIdx..endIdx] : cfHtml[startIdx..];
        }

        // Ignore HTML snippets that contain meaningful surrounding text.
        var plainText = HtmlTagRegex().Replace(fragment, " ");
        plainText = WebUtility.HtmlDecode(plainText).Trim();
        if (plainText.Length > 0)
            return null;

        var imgMatches = ImgSrcRegex().Matches(fragment);
        if (imgMatches.Count != 1)
            return null;

        var rawSrc = WebUtility.HtmlDecode(imgMatches[0].Groups["src"].Value).Trim();
        if (string.IsNullOrEmpty(rawSrc))
            return null;

        if (rawSrc.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
        {
            var commaIdx = rawSrc.IndexOf(',');
            if (commaIdx <= 5)
                return null;
            var header = rawSrc[5..commaIdx];
            if (!header.EndsWith(";base64", StringComparison.OrdinalIgnoreCase))
                return null;
            var mime = header[..^";base64".Length].Trim().ToLowerInvariant();
            if (!IsAllowedImageMime(mime))
                return null;

            var b64Len = rawSrc.Length - (commaIdx + 1);
            var estimatedBytes = (long)(b64Len * 3L / 4L);
            if (estimatedBytes <= 0 || estimatedBytes > MaxImageBytes + 1024)
                return null;

            return new ClipboardHtmlImageSource(
                ClipboardHtmlImageKind.DataUri,
                rawSrc,
                mime,
                BuildSuggestedFileName(mime));
        }

        if (Uri.TryCreate(rawSrc, UriKind.Absolute, out var uri) && IsSafeRemoteImageUri(uri))
        {
            var extMime = GetImageMimeType(uri.AbsolutePath);
            var mime = extMime ?? "image/png";
            return new ClipboardHtmlImageSource(
                ClipboardHtmlImageKind.HttpsUrl,
                uri.ToString(),
                extMime,
                BuildSuggestedFileName(mime));
        }

        return null;
    }

    public static bool TryDecodeDataImageUri(string dataUri, out byte[] bytes, out string mime, out string fileName)
    {
        bytes = [];
        mime = string.Empty;
        fileName = "pasted-image.png";

        if (string.IsNullOrWhiteSpace(dataUri) || !dataUri.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
            return false;

        var commaIdx = dataUri.IndexOf(',');
        if (commaIdx <= 5)
            return false;

        var header = dataUri[5..commaIdx];
        if (!header.EndsWith(";base64", StringComparison.OrdinalIgnoreCase))
            return false;

        mime = header[..^";base64".Length].Trim().ToLowerInvariant();
        if (!IsAllowedImageMime(mime))
            return false;

        var payload = dataUri[(commaIdx + 1)..];
        var estimatedBytes = (long)payload.Length * 3L / 4L;
        if (estimatedBytes <= 0 || estimatedBytes > MaxImageBytes + 1024)
            return false;

        try
        {
            bytes = Convert.FromBase64String(payload);
        }
        catch (FormatException)
        {
            bytes = [];
            return false;
        }

        if (bytes.Length == 0 || bytes.Length > MaxImageBytes)
        {
            bytes = [];
            return false;
        }

        fileName = BuildSuggestedFileName(mime);
        return true;
    }

    public static bool IsSafeRemoteImageUri(Uri uri)
    {
        if (!uri.IsAbsoluteUri || !uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase))
            return false;
        if (!string.IsNullOrEmpty(uri.UserInfo))
            return false;

        var host = uri.Host.TrimEnd('.').ToLowerInvariant();
        if (string.IsNullOrEmpty(host))
            return false;
        if (host is "localhost" || host.EndsWith(".localhost", StringComparison.Ordinal)
            || host.EndsWith(".local", StringComparison.Ordinal)
            || host.EndsWith(".internal", StringComparison.Ordinal))
            return false;

        if (IPAddress.TryParse(host, out var ip))
            return !IsPrivateOrLoopbackIp(ip);

        return true;
    }

    public static string? DetectImageMimeFromBytes(ReadOnlySpan<byte> data)
    {
        if (data.Length >= 8
            && data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47
            && data[4] == 0x0D && data[5] == 0x0A && data[6] == 0x1A && data[7] == 0x0A)
            return "image/png";

        if (data.Length >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF)
            return "image/jpeg";

        if (data.Length >= 6
            && data[0] == (byte)'G' && data[1] == (byte)'I' && data[2] == (byte)'F'
            && data[3] == (byte)'8' && (data[4] == (byte)'7' || data[4] == (byte)'9') && data[5] == (byte)'a')
            return "image/gif";

        if (data.Length >= 12
            && data[0] == (byte)'R' && data[1] == (byte)'I' && data[2] == (byte)'F' && data[3] == (byte)'F'
            && data[8] == (byte)'W' && data[9] == (byte)'E' && data[10] == (byte)'B' && data[11] == (byte)'P')
            return "image/webp";

        if (data.Length >= 2 && data[0] == (byte)'B' && data[1] == (byte)'M')
            return "image/bmp";

        return null;
    }

    private static bool IsPrivateOrLoopbackIp(IPAddress ip)
    {
        if (IPAddress.IsLoopback(ip))
            return true;

        if (ip.IsIPv4MappedToIPv6)
            ip = ip.MapToIPv4();

        if (ip.AddressFamily == AddressFamily.InterNetwork)
        {
            var b = ip.GetAddressBytes();
            return b[0] == 0                                      // 0.0.0.0/8
                   || b[0] == 10                                  // 10.0.0.0/8
                   || b[0] == 127                                 // 127.0.0.0/8
                   || (b[0] == 169 && b[1] == 254)                // 169.254.0.0/16 link-local
                   || (b[0] == 172 && b[1] >= 16 && b[1] <= 31)   // 172.16.0.0/12
                   || (b[0] == 192 && b[1] == 168);               // 192.168.0.0/16
        }

        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
        {
            if (ip.IsIPv6LinkLocal || ip.IsIPv6SiteLocal || ip.IsIPv6Multicast)
                return true;
            var b = ip.GetAddressBytes();
            return (b[0] & 0xFE) == 0xFC;                         // fc00::/7 unique local
        }

        return true;
    }

    [GeneratedRegex(@"<[^>]+>", RegexOptions.Compiled)]
    private static partial Regex HtmlTagRegex();

    [GeneratedRegex(@"<img\b[^>]*?\bsrc\s*=\s*(?:""(?<src>[^""]+)""|'(?<src>[^']+)'|(?<src>[^\s>]+))", RegexOptions.IgnoreCase | RegexOptions.Compiled)]
    private static partial Regex ImgSrcRegex();
}
