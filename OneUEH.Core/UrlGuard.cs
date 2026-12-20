using System.Text;

namespace OneUEH.Core;

public static class UrlGuard
{
    private static readonly string[] AuthOrPaymentHosts =
    [
        "loginst.ueh.edu.vn",
        "accounts.google.com",
        "login.microsoftonline.com",
        "login.live.com",
        "msauth.net",
        "msftauth.net",
        "vnpayment.vn",
        "vnpay.vn",
        "momo.vn",
        "zalopay.vn",
        "napas.com.vn",
        "onepay.vn",
        "payoo.vn",
        "vietqr.io",
        "acb.com.vn",
        "vietcombank.com.vn",
        "bidv.com.vn",
        "techcombank.com.vn",
        "mbbank.com.vn",
        "tpb.vn",
        "sacombank.com.vn",
        "vpbank.com.vn",
        "agribank.com.vn",
        "ocb.com.vn",
    ];

    private static readonly string[] AllowedPopupHosts =
    [
        "ueh.edu.vn",
        "isb.edu.vn",
        "google.com",
        "google.com.vn",
        "googleusercontent.com",
        "gstatic.com",
        "microsoftonline.com",
        "microsoft.com",
        "cloud.microsoft",
        "live.com",
        "msauth.net",
        "msftauth.net",
        "msauthimages.net",
        "office.com",
        "office365.com",
        "microsoft365.com",
        "vnpayment.vn",
        "vnpay.vn",
        "momo.vn",
        "zalopay.vn",
        "napas.com.vn",
        "onepay.vn",
        "payoo.vn",
        "vietqr.io",
        "acb.com.vn",
        "vietcombank.com.vn",
        "bidv.com.vn",
        "techcombank.com.vn",
        "mbbank.com.vn",
        "tpb.vn",
        "sacombank.com.vn",
        "vpbank.com.vn",
        "agribank.com.vn",
        "ocb.com.vn",
    ];

    private static readonly HashSet<string> AllowedUpdateHosts = new(StringComparer.OrdinalIgnoreCase)
    {
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
    };

    public static bool IsSafeHttpUrl(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return false;
        if (!Uri.TryCreate(raw.Trim(), UriKind.Absolute, out var uri))
            return false;
        return uri.Scheme is "http" or "https";
    }

    public static bool IsAllowedUpdateUrl(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return false;
        if (!Uri.TryCreate(raw.Trim(), UriKind.Absolute, out var uri))
            return false;
        return uri.Scheme == "https" && AllowedUpdateHosts.Contains(uri.Host);
    }

    public static bool IsExternalOsScheme(string? scheme)
    {
        if (string.IsNullOrWhiteSpace(scheme))
            return false;
        return scheme.ToLowerInvariant() is "mailto" or "tel" or "msteams" or "zoommtg" or "seb" or "sebs";
    }

    public static bool IsSafeInlineNewWindowUrl(Uri uri)
    {
        if (uri.Scheme == "blob")
            return true;
        if (uri.Scheme == "data")
        {
            var lower = uri.OriginalString.ToLowerInvariant();
            return lower.StartsWith("data:application/pdf", StringComparison.Ordinal)
                   || lower.StartsWith("data:image/", StringComparison.Ordinal);
        }
        return false;
    }

    public static bool IsAuthOrPaymentPopup(Uri uri)
    {
        if (uri.Scheme is not ("http" or "https"))
            return false;
        var host = uri.Host.ToLowerInvariant();
        return MatchesHost(host, AuthOrPaymentHosts);
    }

    public static bool ShouldAllowPopup(Uri uri)
    {
        if (uri.Scheme is not ("http" or "https"))
            return false;
        var host = uri.Host.ToLowerInvariant();
        return MatchesHost(host, AllowedPopupHosts);
    }

    public static bool ShouldOpenPopupWindow(Uri uri, bool hasExplicitSize)
    {
        if (uri.Scheme == "about")
            return true;
        if (IsAuthOrPaymentPopup(uri))
            return true;
        return hasExplicitSize && ShouldAllowPopup(uri);
    }

    public static string SanitizeWebViewLabel(string tabId)
    {
        var sb = new StringBuilder(tabId.Length);
        var prevDash = false;
        foreach (var c in tabId)
        {
            if (char.IsAsciiLetterOrDigit(c) || c == '_')
            {
                sb.Append(char.ToLowerInvariant(c));
                prevDash = false;
            }
            else if (!prevDash && sb.Length > 0)
            {
                sb.Append('-');
                prevDash = true;
            }
        }
        var trimmed = sb.ToString().Trim('-');
        if (string.IsNullOrEmpty(trimmed))
            trimmed = "page";
        if (trimmed.Length > 48)
            trimmed = trimmed[..48];
        return $"tab-{trimmed}";
    }

    public static (string Provider, string State)? ClassifyAuthNavigation(Uri uri, string tabId)
    {
        if (uri.Scheme is not ("http" or "https"))
            return null;
        var host = uri.Host.ToLowerInvariant();
        var path = uri.AbsolutePath.ToLowerInvariant();

        if (host == "loginst.ueh.edu.vn")
        {
            if (path.StartsWith("/signin-google", StringComparison.Ordinal)
                || path.StartsWith("/signin-oidc", StringComparison.Ordinal)
                || path.StartsWith("/signin-with-", StringComparison.Ordinal))
                return null;
            if (path == "/" || path.StartsWith("/signin", StringComparison.Ordinal) || path.StartsWith("/login", StringComparison.Ordinal))
                return ("ueh", "needs-login");
            if (path.StartsWith("/home", StringComparison.Ordinal)
                || path.StartsWith("/account", StringComparison.Ordinal)
                || path.StartsWith("/dashboard", StringComparison.Ordinal)
                || path.StartsWith("/profile", StringComparison.Ordinal))
                return ("ueh", "signed-in");
            return null;
        }

        if (host == "accounts.google.com")
        {
            if (path.Contains("/signin", StringComparison.Ordinal)
                || path.Contains("/servicelogin", StringComparison.Ordinal)
                || path.Contains("/v3/signin", StringComparison.Ordinal))
                return ("google", "needs-login");
            return null;
        }
        if (host == "mail.google.com" && path.StartsWith("/mail/", StringComparison.Ordinal))
            return ("google", "signed-in");

        if (host is "login.microsoftonline.com" or "login.live.com")
        {
            if (path.Contains("/oauth2", StringComparison.Ordinal)
                || path.Contains("/login", StringComparison.Ordinal)
                || path.Contains("/common/", StringComparison.Ordinal))
                return ("microsoft", "needs-login");
            return null;
        }
        if (host is "teams.microsoft.com" or "teams.cloud.microsoft"
            && (path.StartsWith("/v2", StringComparison.Ordinal) || path.StartsWith("/_", StringComparison.Ordinal)))
            return ("microsoft", "signed-in");

        if (host == "student.ueh.edu.vn")
        {
            if (path.Contains("/login", StringComparison.Ordinal))
                return ("ueh", "needs-login");
            if (path.StartsWith("/home", StringComparison.Ordinal)
                || path.StartsWith("/trangchu", StringComparison.Ordinal)
                || path.StartsWith("/student", StringComparison.Ordinal))
                return ("ueh", "signed-in");
        }
        else if (host == "lms.ueh.edu.vn")
        {
            if (path.StartsWith("/login", StringComparison.Ordinal))
                return ("ueh", "needs-login");
            if (path.StartsWith("/my", StringComparison.Ordinal) || path.StartsWith("/course/view", StringComparison.Ordinal))
                return ("ueh", "signed-in");
        }
        else if (host is "drs.ueh.edu.vn" or "es.ueh.edu.vn")
        {
            if (path.Contains("/login", StringComparison.Ordinal) || path.Contains("/signin", StringComparison.Ordinal))
                return ("ueh", "needs-login");
            if (path.StartsWith("/home", StringComparison.Ordinal)
                || path.StartsWith("/dashboard", StringComparison.Ordinal)
                || path.StartsWith("/student", StringComparison.Ordinal))
                return ("ueh", "signed-in");
        }
        else if (tabId.StartsWith("auth-", StringComparison.Ordinal)
                 && (host == "ueh.edu.vn" || host.EndsWith(".ueh.edu.vn", StringComparison.Ordinal))
                 && !path.Contains("/login", StringComparison.Ordinal)
                 && !path.Contains("/signin", StringComparison.Ordinal))
        {
            return ("ueh", "signed-in");
        }

        return null;
    }

    public static bool IsSessionCookieName(string provider, string name)
    {
        var lower = name.ToLowerInvariant();
        if (lower.Contains("antiforgery", StringComparison.Ordinal)
            || lower.Contains("culture", StringComparison.Ordinal)
            || lower.Contains("lang", StringComparison.Ordinal)
            || lower.Contains("csrf", StringComparison.Ordinal)
            || lower.Contains("theme", StringComparison.Ordinal))
            return false;

        return provider switch
        {
            "google" => name is "SID" or "HSID" or "SSID" or "__Secure-1PSID" or "__Secure-3PSID" or "SAPISID",
            "microsoft" => lower.StartsWith("estsauth", StringComparison.Ordinal)
                           || lower.Contains("skypetoken", StringComparison.Ordinal)
                           || lower.Contains("authtoken", StringComparison.Ordinal),
            "ueh" => lower.Contains("aspnet.applicationcookie", StringComparison.Ordinal)
                     || lower.Contains("aspnetcore.cookies", StringComparison.Ordinal)
                     || lower.Contains("aspnetcore.identity", StringComparison.Ordinal)
                     || lower.Contains("sso", StringComparison.Ordinal)
                     || lower.Contains("auth", StringComparison.Ordinal)
                     || lower.Contains("moodle", StringComparison.Ordinal)
                     || lower.Contains("session", StringComparison.Ordinal),
            _ => false,
        };
    }

    /// <summary>Extracts a safe http(s) URL from raw dropped text (handles RFC 2483 text/uri-list comments).</summary>
    public static (string? Url, bool RejectedUnsafe) ExtractDroppedUrl(IEnumerable<string?> payloads)
    {
        foreach (var rawBlock in payloads)
        {
            if (string.IsNullOrWhiteSpace(rawBlock))
                continue;
            foreach (var rawLine in rawBlock.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries))
            {
                var t = rawLine.Trim();
                if (string.IsNullOrEmpty(t) || t.StartsWith('#'))
                    continue;
                if (t.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
                    || t.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                {
                    if (IsSafeHttpUrl(t))
                        return (t, false);
                    return (null, true);
                }
                if (HasUriScheme(t) && !t.StartsWith("localhost:", StringComparison.OrdinalIgnoreCase))
                    return (null, true);
                if (!t.Any(char.IsWhiteSpace) && t.StartsWith("localhost", StringComparison.OrdinalIgnoreCase))
                {
                    var candidate = $"http://{t}";
                    if (IsSafeHttpUrl(candidate))
                        return (candidate, false);
                }
                if (!t.Any(char.IsWhiteSpace) && t.Contains('.'))
                {
                    var candidate = $"https://{t}";
                    if (IsSafeHttpUrl(candidate))
                        return (candidate, false);
                }
                break;
            }
        }
        return (null, false);
    }

    private static bool HasUriScheme(string s)
    {
        var colon = s.IndexOf(':');
        if (colon <= 0) return false;
        if (!char.IsAsciiLetter(s[0])) return false;
        for (var i = 1; i < colon; i++)
        {
            var ch = s[i];
            if (!char.IsAsciiLetterOrDigit(ch) && ch is not ('+' or '.' or '-'))
                return false;
        }
        return true;
    }

    private static bool MatchesHost(string host, string[] allowedList)
    {
        foreach (var allowed in allowedList)
        {
            if (host == allowed || host.EndsWith("." + allowed, StringComparison.Ordinal))
                return true;
        }
        return false;
    }
}
