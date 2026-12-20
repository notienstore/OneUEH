use url::Url;

/// Returns true only for http:// or https:// URLs.
pub fn is_safe_http_url(raw: &str) -> bool {
    let Ok(parsed) = Url::parse(raw.trim()) else {
        return false;
    };
    matches!(parsed.scheme(), "http" | "https")
}

/// Returns true only for safe OS deep-link schemes handed off to Windows via opener.
pub fn is_external_os_scheme(scheme: &str) -> bool {
    matches!(
        scheme.to_ascii_lowercase().as_str(),
        "mailto" | "tel" | "msteams" | "zoommtg" | "seb" | "sebs"
    )
}

/// Checks whether a host belongs specifically to OAuth/SSO providers or Vietnamese payment
/// gateways/banks that require a real popup window preserving `window.opener` / `postMessage`.
pub fn is_auth_or_payment_popup(url: &Url) -> bool {
    if !matches!(url.scheme(), "http" | "https") {
        return false;
    }
    let Some(host) = url.host_str().map(|h| h.to_ascii_lowercase()) else {
        return false;
    };

    const EXACT_OR_SUFFIX: &[&str] = &[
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

    EXACT_OR_SUFFIX
        .iter()
        .any(|allowed| host == *allowed || host.ends_with(&format!(".{allowed}")))
}

/// Decides whether `on_new_window` should spawn a real opener-linked popup window
/// (instead of routing the link into a new OneUEH tab).
pub fn should_open_popup_window(url: &Url, has_explicit_size: bool) -> bool {
    if url.scheme() == "about" {
        return true;
    }
    if is_auth_or_payment_popup(url) {
        return true;
    }
    has_explicit_size && should_allow_popup(url)
}

/// Checks whether a host belongs to UEH, official OAuth providers, or Vietnamese payment gateways
/// that should open in a shared-session popup window instead of the external browser.
pub fn should_allow_popup(url: &Url) -> bool {
    if !matches!(url.scheme(), "http" | "https") {
        return false;
    }
    let Some(host) = url.host_str().map(|h| h.to_ascii_lowercase()) else {
        return false;
    };

    const EXACT_OR_SUFFIX: &[&str] = &[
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

    EXACT_OR_SUFFIX
        .iter()
        .any(|allowed| host == *allowed || host.ends_with(&format!(".{allowed}")))
}

/// Sanitizes an arbitrary tab ID into a safe Tauri webview label (`tab-[a-z0-9_-]`).
pub fn sanitize_webview_label(tab_id: &str) -> String {
    let mut clean = String::with_capacity(tab_id.len());
    let mut prev_dash = false;
    for c in tab_id.chars() {
        if c.is_ascii_alphanumeric() || c == '_' {
            clean.push(c.to_ascii_lowercase());
            prev_dash = false;
        } else if !prev_dash && !clean.is_empty() {
            clean.push('-');
            prev_dash = true;
        }
    }
    let trimmed = clean.trim_matches('-');
    let base = if trimmed.is_empty() { "page" } else { trimmed };
    let truncated = if base.len() > 48 { &base[..48] } else { base };
    format!("tab-{truncated}")
}

/// Classifies an observed navigation URL into a safe, non-sensitive auth status signal:
/// returns `Some((provider, state))` where `provider` is `"ueh" | "google" | "microsoft"`
/// and `state` is `"signed-in" | "needs-login"`.
/// Returns `None` for public pages or mid-handshake OAuth callbacks to avoid false positives.
pub fn classify_auth_navigation(url: &Url, tab_id: &str) -> Option<(&'static str, &'static str)> {
    if !matches!(url.scheme(), "http" | "https") {
        return None;
    }
    let host = url.host_str()?.to_ascii_lowercase();
    let path = url.path().to_ascii_lowercase();

    // Ignore mid-handshake OAuth/OIDC redirects so we don't flicker state
    if host == "loginst.ueh.edu.vn" {
        if path.starts_with("/signin-google")
            || path.starts_with("/signin-oidc")
            || path.starts_with("/signin-with-")
        {
            return None;
        }
        if path == "/" || path.starts_with("/signin") || path.starts_with("/login") {
            return Some(("ueh", "needs-login"));
        }
        if path.starts_with("/home")
            || path.starts_with("/account")
            || path.starts_with("/dashboard")
            || path.starts_with("/profile")
        {
            return Some(("ueh", "signed-in"));
        }
        return None;
    }

    // Google Workspace / @st.ueh.edu.vn
    if host == "accounts.google.com" {
        if path.contains("/signin") || path.contains("/servicelogin") || path.contains("/v3/signin") {
            return Some(("google", "needs-login"));
        }
        return None;
    }
    if host == "mail.google.com" && path.starts_with("/mail/") {
        return Some(("google", "signed-in"));
    }

    // Microsoft Entra ID / Teams
    if host == "login.microsoftonline.com" || host == "login.live.com" {
        if path.contains("/oauth2") || path.contains("/login") || path.contains("/common/") {
            return Some(("microsoft", "needs-login"));
        }
        return None;
    }
    if (host == "teams.microsoft.com" || host == "teams.cloud.microsoft")
        && (path.starts_with("/v2") || path.starts_with("/_"))
    {
        return Some(("microsoft", "signed-in"));
    }

    // UEH authenticated portal pages
    if host == "student.ueh.edu.vn" {
        if path.contains("/login") {
            return Some(("ueh", "needs-login"));
        }
        if path.starts_with("/home") || path.starts_with("/trangchu") || path.starts_with("/student") {
            return Some(("ueh", "signed-in"));
        }
    } else if host == "lms.ueh.edu.vn" {
        if path.starts_with("/login") {
            return Some(("ueh", "needs-login"));
        }
        if path.starts_with("/my") || path.starts_with("/course/view") {
            return Some(("ueh", "signed-in"));
        }
    } else if host == "drs.ueh.edu.vn" || host == "es.ueh.edu.vn" {
        if path.contains("/login") || path.contains("/signin") {
            return Some(("ueh", "needs-login"));
        }
        if path.starts_with("/home") || path.starts_with("/dashboard") || path.starts_with("/student") {
            return Some(("ueh", "signed-in"));
        }
    } else if tab_id.starts_with("auth-")
        && (host == "ueh.edu.vn" || host.ends_with(".ueh.edu.vn"))
        && !path.contains("/login")
        && !path.contains("/signin")
    {
        return Some(("ueh", "signed-in"));
    }

    None
}

/// Checks whether a cookie name plausibly represents an authenticated session for metadata-only checks.
/// Cookie values are NEVER inspected, logged, or returned.
pub fn is_session_cookie_name(provider: &str, name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    if lower.contains("antiforgery")
        || lower.contains("culture")
        || lower.contains("lang")
        || lower.contains("csrf")
        || lower.contains("theme")
    {
        return false;
    }
    match provider {
        "google" => matches!(
            name,
            "SID" | "HSID" | "SSID" | "__Secure-1PSID" | "__Secure-3PSID" | "SAPISID"
        ),
        "microsoft" => {
            lower.starts_with("estsauth")
                || lower.contains("skypetoken")
                || lower.contains("authtoken")
        }
        "ueh" => {
            lower.contains("aspnet.applicationcookie")
                || lower.contains("aspnetcore.cookies")
                || lower.contains("aspnetcore.identity")
                || lower.contains("sso")
                || lower.contains("auth")
                || lower.contains("moodle")
                || lower.contains("session")
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_http_and_https_only() {
        assert!(is_safe_http_url("https://student.ueh.edu.vn"));
        assert!(is_safe_http_url("http://localhost:1420"));
        assert!(!is_safe_http_url("javascript:alert(1)"));
        assert!(!is_safe_http_url("file:///C:/Windows/System32/cmd.exe"));
        assert!(!is_safe_http_url("data:text/html,<h1>hi</h1>"));
        assert!(!is_safe_http_url("not a url"));
    }

    #[test]
    fn allows_oauth_and_ueh_popups() {
        assert!(should_allow_popup(&Url::parse("https://accounts.google.com/o/oauth2").unwrap()));
        assert!(should_allow_popup(&Url::parse("https://login.microsoftonline.com/common").unwrap()));
        assert!(should_allow_popup(&Url::parse("https://loginst.ueh.edu.vn/signin").unwrap()));
        assert!(should_allow_popup(&Url::parse("https://sandbox.vnpayment.vn/paymentv2").unwrap()));
        assert!(!should_allow_popup(&Url::parse("https://evil-ueh.edu.vn.attacker.com").unwrap()));
        assert!(!should_allow_popup(&Url::parse("https://facebook.com").unwrap()));
        assert!(!should_allow_popup(&Url::parse("javascript:void(0)").unwrap()));
    }

    #[test]
    fn sanitizes_tab_labels() {
        assert_eq!(sanitize_webview_label("student-portal"), "tab-student-portal");
        assert_eq!(sanitize_webview_label("Custom Link / #1!"), "tab-custom-link-1");
        assert_eq!(sanitize_webview_label("!!!"), "tab-page");
    }

    #[test]
    fn classifies_ueh_google_microsoft_auth_urls() {
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://loginst.ueh.edu.vn/signin").unwrap(), "student"),
            Some(("ueh", "needs-login"))
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://loginst.ueh.edu.vn/signin-google").unwrap(), "auth-sso"),
            None
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://student.ueh.edu.vn/Home").unwrap(), "student"),
            Some(("ueh", "signed-in"))
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://lms.ueh.edu.vn/my/").unwrap(), "lms"),
            Some(("ueh", "signed-in"))
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://mail.google.com/mail/u/0/#inbox").unwrap(), "gmail"),
            Some(("google", "signed-in"))
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://accounts.google.com/v3/signin/identifier").unwrap(), "auth-sso"),
            Some(("google", "needs-login"))
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://login.microsoftonline.com/common/oauth2/authorize").unwrap(), "auth-microsoft"),
            Some(("microsoft", "needs-login"))
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://teams.microsoft.com/v2/").unwrap(), "teams"),
            Some(("microsoft", "signed-in"))
        );
        assert_eq!(
            classify_auth_navigation(&Url::parse("https://ueh.edu.vn/").unwrap(), "home"),
            None
        );
    }

    #[test]
    fn matches_session_cookie_names_safely() {
        assert!(is_session_cookie_name("ueh", ".AspNetCore.Cookies"));
        assert!(!is_session_cookie_name("ueh", ".AspNetCore.Antiforgery.abc"));
        assert!(is_session_cookie_name("google", "__Secure-1PSID"));
        assert!(is_session_cookie_name("microsoft", "ESTSAUTHPERSISTENT"));
    }

    #[test]
    fn classifies_external_os_schemes_safely() {
        assert!(is_external_os_scheme("mailto"));
        assert!(is_external_os_scheme("TEL"));
        assert!(is_external_os_scheme("msteams"));
        assert!(is_external_os_scheme("zoommtg"));
        assert!(is_external_os_scheme("seb"));
        assert!(is_external_os_scheme("sebs"));
        assert!(!is_external_os_scheme("javascript"));
        assert!(!is_external_os_scheme("file"));
        assert!(!is_external_os_scheme("data"));
        assert!(!is_external_os_scheme("vbscript"));
    }

    #[test]
    fn distinguishes_popups_from_normal_new_tabs() {
        assert!(should_open_popup_window(&Url::parse("about:blank").unwrap(), false));
        assert!(should_open_popup_window(&Url::parse("https://accounts.google.com/o/oauth2").unwrap(), false));
        assert!(should_open_popup_window(&Url::parse("https://login.microsoftonline.com/common").unwrap(), false));
        assert!(should_open_popup_window(&Url::parse("https://loginst.ueh.edu.vn/signin").unwrap(), false));
        assert!(should_open_popup_window(&Url::parse("https://sandbox.vnpayment.vn/paymentv2").unwrap(), false));
        assert!(should_open_popup_window(&Url::parse("https://lms.ueh.edu.vn/mod/page").unwrap(), true));
        // Normal target="_blank" content links should open as tabs inside OneUEH, not popup windows
        assert!(!should_open_popup_window(&Url::parse("https://lms.ueh.edu.vn/mod/page").unwrap(), false));
        assert!(!should_open_popup_window(&Url::parse("https://drive.google.com/file/d/123").unwrap(), false));
        assert!(!should_open_popup_window(&Url::parse("https://example.com/article").unwrap(), false));
    }
}
