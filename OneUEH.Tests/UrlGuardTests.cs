using OneUEH.Core;

namespace OneUEH.Tests;

public sealed class UrlGuardTests
{
    [Fact]
    public void ValidatesHttpAndHttpsOnly()
    {
        Assert.True(UrlGuard.IsSafeHttpUrl("https://student.ueh.edu.vn"));
        Assert.True(UrlGuard.IsSafeHttpUrl("http://localhost:1420"));
        Assert.False(UrlGuard.IsSafeHttpUrl("javascript:alert(1)"));
        Assert.False(UrlGuard.IsSafeHttpUrl("file:///C:/Windows/System32/cmd.exe"));
        Assert.False(UrlGuard.IsSafeHttpUrl("data:text/html,<h1>hi</h1>"));
        Assert.False(UrlGuard.IsSafeHttpUrl("not a url"));
    }

    [Fact]
    public void ValidatesAllowedUpdateUrls()
    {
        Assert.True(UrlGuard.IsAllowedUpdateUrl("https://github.com/notienstore/OneUEH/releases/download/v2.0.0/setup.exe"));
        Assert.True(UrlGuard.IsAllowedUpdateUrl("https://objects.githubusercontent.com/abc/setup.exe"));
        Assert.True(UrlGuard.IsAllowedUpdateUrl("https://release-assets.githubusercontent.com/abc/setup.exe"));
        Assert.False(UrlGuard.IsAllowedUpdateUrl("http://github.com/notienstore/OneUEH/setup.exe"));
        Assert.False(UrlGuard.IsAllowedUpdateUrl("https://evil.example.com/setup.exe"));
    }

    [Fact]
    public void AllowsOAuthAndUehPopups()
    {
        Assert.True(UrlGuard.ShouldAllowPopup(new Uri("https://accounts.google.com/o/oauth2")));
        Assert.True(UrlGuard.ShouldAllowPopup(new Uri("https://login.microsoftonline.com/common")));
        Assert.True(UrlGuard.ShouldAllowPopup(new Uri("https://loginst.ueh.edu.vn/signin")));
        Assert.True(UrlGuard.ShouldAllowPopup(new Uri("https://sandbox.vnpayment.vn/paymentv2")));
        Assert.False(UrlGuard.ShouldAllowPopup(new Uri("https://evil-ueh.edu.vn.attacker.com")));
        Assert.False(UrlGuard.ShouldAllowPopup(new Uri("https://facebook.com")));
        Assert.False(UrlGuard.ShouldAllowPopup(new Uri("javascript:void(0)")));
    }

    [Fact]
    public void SanitizesTabLabels()
    {
        Assert.Equal("tab-student-portal", UrlGuard.SanitizeWebViewLabel("student-portal"));
        Assert.Equal("tab-custom-link-1", UrlGuard.SanitizeWebViewLabel("Custom Link / #1!"));
        Assert.Equal("tab-page", UrlGuard.SanitizeWebViewLabel("!!!"));
    }

    [Fact]
    public void ClassifiesUehGoogleMicrosoftAuthUrls()
    {
        Assert.Equal(("ueh", "needs-login"), UrlGuard.ClassifyAuthNavigation(new Uri("https://loginst.ueh.edu.vn/signin"), "student"));
        Assert.Null(UrlGuard.ClassifyAuthNavigation(new Uri("https://loginst.ueh.edu.vn/signin-google"), "auth-sso"));
        Assert.Equal(("ueh", "signed-in"), UrlGuard.ClassifyAuthNavigation(new Uri("https://student.ueh.edu.vn/Home"), "student"));
        Assert.Equal(("ueh", "signed-in"), UrlGuard.ClassifyAuthNavigation(new Uri("https://lms.ueh.edu.vn/my/"), "lms"));
        Assert.Equal(("google", "signed-in"), UrlGuard.ClassifyAuthNavigation(new Uri("https://mail.google.com/mail/u/0/#inbox"), "gmail"));
        Assert.Equal(("google", "needs-login"), UrlGuard.ClassifyAuthNavigation(new Uri("https://accounts.google.com/v3/signin/identifier"), "auth-sso"));
        Assert.Equal(("microsoft", "needs-login"), UrlGuard.ClassifyAuthNavigation(new Uri("https://login.microsoftonline.com/common/oauth2/authorize"), "auth-microsoft"));
        Assert.Equal(("microsoft", "signed-in"), UrlGuard.ClassifyAuthNavigation(new Uri("https://teams.microsoft.com/v2/"), "teams"));
        Assert.Null(UrlGuard.ClassifyAuthNavigation(new Uri("https://ueh.edu.vn/"), "home"));
    }

    [Fact]
    public void MatchesSessionCookieNamesSafely()
    {
        Assert.True(UrlGuard.IsSessionCookieName("ueh", ".AspNetCore.Cookies"));
        Assert.False(UrlGuard.IsSessionCookieName("ueh", ".AspNetCore.Antiforgery.abc"));
        Assert.True(UrlGuard.IsSessionCookieName("google", "__Secure-1PSID"));
        Assert.True(UrlGuard.IsSessionCookieName("microsoft", "ESTSAUTHPERSISTENT"));
    }

    [Fact]
    public void ClassifiesExternalOsSchemesSafely()
    {
        Assert.True(UrlGuard.IsExternalOsScheme("mailto"));
        Assert.True(UrlGuard.IsExternalOsScheme("TEL"));
        Assert.True(UrlGuard.IsExternalOsScheme("msteams"));
        Assert.True(UrlGuard.IsExternalOsScheme("zoommtg"));
        Assert.True(UrlGuard.IsExternalOsScheme("seb"));
        Assert.True(UrlGuard.IsExternalOsScheme("sebs"));
        Assert.False(UrlGuard.IsExternalOsScheme("javascript"));
        Assert.False(UrlGuard.IsExternalOsScheme("file"));
        Assert.False(UrlGuard.IsExternalOsScheme("data"));
        Assert.False(UrlGuard.IsExternalOsScheme("vbscript"));
    }

    [Fact]
    public void DistinguishesPopupsFromNormalNewTabs()
    {
        Assert.True(UrlGuard.ShouldOpenPopupWindow(new Uri("about:blank"), false));
        Assert.True(UrlGuard.ShouldOpenPopupWindow(new Uri("https://accounts.google.com/o/oauth2"), false));
        Assert.True(UrlGuard.ShouldOpenPopupWindow(new Uri("https://login.microsoftonline.com/common"), false));
        Assert.True(UrlGuard.ShouldOpenPopupWindow(new Uri("https://loginst.ueh.edu.vn/signin"), false));
        Assert.True(UrlGuard.ShouldOpenPopupWindow(new Uri("https://sandbox.vnpayment.vn/paymentv2"), false));
        Assert.True(UrlGuard.ShouldOpenPopupWindow(new Uri("https://lms.ueh.edu.vn/mod/page"), true));
        Assert.False(UrlGuard.ShouldOpenPopupWindow(new Uri("https://lms.ueh.edu.vn/mod/page"), false));
        Assert.False(UrlGuard.ShouldOpenPopupWindow(new Uri("https://drive.google.com/file/d/123"), false));
        Assert.False(UrlGuard.ShouldOpenPopupWindow(new Uri("https://example.com/article"), false));
    }

    [Fact]
    public void ExtractsDroppedUrlsSafely()
    {
        var (url1, bad1) = UrlGuard.ExtractDroppedUrl(["# comment\r\nhttps://lms.ueh.edu.vn/my/\r\n"]);
        Assert.Equal("https://lms.ueh.edu.vn/my/", url1);
        Assert.False(bad1);

        var (url2, bad2) = UrlGuard.ExtractDroppedUrl(["javascript:alert(1)"]);
        Assert.Null(url2);
        Assert.True(bad2);

        var (url3, bad3) = UrlGuard.ExtractDroppedUrl(["example.com/docs"]);
        Assert.Equal("https://example.com/docs", url3);
        Assert.False(bad3);
    }
}
