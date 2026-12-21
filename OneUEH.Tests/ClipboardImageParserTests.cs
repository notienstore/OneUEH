using OneUEH.Core;

namespace OneUEH.Tests;

public class ClipboardImageParserTests
{
    [Fact]
    public void ShouldGrantClipboardRead_RequiresUserGestureAndHttps()
    {
        Assert.True(ClipboardImageParser.ShouldGrantClipboardRead(true, "https://claude.ai/new"));
        Assert.False(ClipboardImageParser.ShouldGrantClipboardRead(false, "https://claude.ai/new"));
        Assert.False(ClipboardImageParser.ShouldGrantClipboardRead(true, "http://example.com"));
        Assert.False(ClipboardImageParser.ShouldGrantClipboardRead(true, "file:///C:/a.html"));
        Assert.False(ClipboardImageParser.ShouldGrantClipboardRead(true, null));
    }

    [Fact]
    public void FilterImageFiles_RespectsExtensionsCountAndSizeLimit()
    {
        var files = new[]
        {
            @"C:\a\1.png",
            @"C:\a\doc.pdf",
            @"C:\a\2.jpg",
            @"C:\a\huge.png",
            @"C:\a\3.webp",
            @"C:\a\4.gif",
            @"C:\a\5.bmp",
        };
        var sizes = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase)
        {
            [@"C:\a\1.png"] = 1024,
            [@"C:\a\2.jpg"] = 2048,
            [@"C:\a\huge.png"] = ClipboardImageParser.MaxImageBytes + 1,
            [@"C:\a\3.webp"] = 512,
            [@"C:\a\4.gif"] = 512,
            [@"C:\a\5.bmp"] = 512,
        };

        var filtered = ClipboardImageParser.FilterImageFiles(files, p => sizes[p]);
        Assert.Equal([@"C:\a\1.png", @"C:\a\2.jpg", @"C:\a\3.webp", @"C:\a\4.gif"], filtered);
    }

    [Fact]
    public void TryExtractSingleImageFromHtml_ExtractsHttpsAndDataUri_RejectsTextAndInternalHosts()
    {
        var httpsCfHtml = """
            Version:0.9
            StartHTML:00000097
            <html><body><!--StartFragment--><img src="https://cdn.example.com/pic.webp?w=800&amp;h=600" alt="demo" /><!--EndFragment--></body></html>
            """;
        var res = ClipboardImageParser.TryExtractSingleImageFromHtml(httpsCfHtml);
        Assert.NotNull(res);
        Assert.Equal(ClipboardHtmlImageKind.HttpsUrl, res!.Kind);
        Assert.Equal("https://cdn.example.com/pic.webp?w=800&h=600", res.Value);
        Assert.Equal("image/webp", res.MimeType);

        // Text + image snippet must NOT be hijacked
        var mixed = "<!--StartFragment--><p>Xin chào</p><img src=\"https://cdn.example.com/a.png\"><!--EndFragment-->";
        Assert.Null(ClipboardImageParser.TryExtractSingleImageFromHtml(mixed));

        // Multiple images skipped (single-image CF_HTML helper only)
        var multi = "<!--StartFragment--><img src=\"https://cdn.example.com/1.png\"><img src=\"https://cdn.example.com/2.png\"><!--EndFragment-->";
        Assert.Null(ClipboardImageParser.TryExtractSingleImageFromHtml(multi));

        // Internal / non-HTTPS hosts blocked (SSRF protection)
        Assert.Null(ClipboardImageParser.TryExtractSingleImageFromHtml("<!--StartFragment--><img src=\"https://127.0.0.1/a.png\"><!--EndFragment-->"));
        Assert.Null(ClipboardImageParser.TryExtractSingleImageFromHtml("<!--StartFragment--><img src=\"https://localhost/a.png\"><!--EndFragment-->"));
        Assert.Null(ClipboardImageParser.TryExtractSingleImageFromHtml("<!--StartFragment--><img src=\"https://192.168.1.10/a.png\"><!--EndFragment-->"));
        Assert.Null(ClipboardImageParser.TryExtractSingleImageFromHtml("<!--StartFragment--><img src=\"http://cdn.example.com/a.png\"><!--EndFragment-->"));
        Assert.Null(ClipboardImageParser.TryExtractSingleImageFromHtml("<!--StartFragment--><img src=\"file:///C:/a.png\"><!--EndFragment-->"));

        // Data URI (1x1 PNG)
        const string tinyPngB64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
        var dataHtml = $"<!--StartFragment--><img src=\"data:image/png;base64,{tinyPngB64}\"><!--EndFragment-->";
        var dataRes = ClipboardImageParser.TryExtractSingleImageFromHtml(dataHtml);
        Assert.NotNull(dataRes);
        Assert.Equal(ClipboardHtmlImageKind.DataUri, dataRes!.Kind);
        Assert.True(ClipboardImageParser.TryDecodeDataImageUri(dataRes.Value, out var bytes, out var mime, out var name));
        Assert.Equal("image/png", mime);
        Assert.Equal("pasted-image.png", name);
        Assert.Equal("image/png", ClipboardImageParser.DetectImageMimeFromBytes(bytes));
    }

    [Fact]
    public void DetectImageMimeFromBytes_IdentifiesCommonFormats()
    {
        Assert.Equal("image/jpeg", ClipboardImageParser.DetectImageMimeFromBytes([0xFF, 0xD8, 0xFF, 0xE0]));
        Assert.Equal("image/gif", ClipboardImageParser.DetectImageMimeFromBytes("GIF89a"u8));
        Assert.Equal("image/webp", ClipboardImageParser.DetectImageMimeFromBytes("RIFFxxxxWEBP"u8));
        Assert.Equal("image/bmp", ClipboardImageParser.DetectImageMimeFromBytes("BM\0\0"u8));
        Assert.Null(ClipboardImageParser.DetectImageMimeFromBytes("hello"u8));
    }
}
