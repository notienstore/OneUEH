using System.Text.Json.Serialization;

namespace OneUEH.Core;

public sealed class CatalogItemOverride
{
    public bool? Hidden { get; set; }
    public string? CustomTitle { get; set; }
    public string? CustomCategoryId { get; set; }
    public string? CustomUrl { get; set; }
    public string? LayoutMode { get; set; }
    public double? ZoomFactor { get; set; }
    public bool? OpenExternal { get; set; }
}

public sealed class CustomLink
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string CategoryId { get; set; } = string.Empty;
    public string Icon { get; set; } = "Globe";
    public string LayoutHint { get; set; } = "top-nav";
    public bool OpenExternal { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
}

public sealed class UserPreferences
{
    public string Theme { get; set; } = "system";
    public bool AdaptiveLayout { get; set; } = true;
    public bool RestoreLastTabs { get; set; } = true;
    public int MaxLiveViews { get; set; } = 6;
    public bool CloseToTray { get; set; }
    public double DefaultZoom { get; set; } = 0.9;
    public bool CompactRail { get; set; }
    public bool RailExpanded { get; set; } = true;
    public string ViewMode { get; set; } = "icons";
    public string SortMode { get; set; } = "manual";
    public bool ShowCardAccentStrip { get; set; } = true;
    public string DownloadDir { get; set; } = string.Empty;
    public bool AutoOpenDownloadFolder { get; set; }
    public bool ShowDownloadToast { get; set; } = true;
    public bool AdBlockEnabled { get; set; } = true;
    public bool CommunityEnabled { get; set; }
    public bool MessagingEnabled { get; set; }
    public bool CloudSyncEnabled { get; set; }
}

public sealed class SavedTab
{
    public string Id { get; set; } = string.Empty;
    public string ModuleId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
}

public sealed class AuthSettings
{
    public string PreferredMethod { get; set; } = "default";
    public string AccountLabel { get; set; } = string.Empty;
    public Dictionary<string, string> LastSignedInAt { get; set; } = new();
    public bool AutoDetectBanner { get; set; } = true;
}

public sealed class AppLockConfig
{
    public bool Enabled { get; set; }
    public string SaltHex { get; set; } = string.Empty;
    public string HashHex { get; set; } = string.Empty;
    public int Iterations { get; set; } = AppLockService.Pbkdf2Iterations;
}

public sealed class AppConfig
{
    public int SchemaVersion { get; set; } = ConfigStore.CurrentSchemaVersion;
    public string UpdatedAt { get; set; } = DateTimeOffset.UtcNow.ToString("O");
    public Dictionary<string, CatalogItemOverride> CatalogOverrides { get; set; } = new();
    public List<string>? HiddenCategoryIds { get; set; }
    public List<string>? CategoryOrder { get; set; }
    public Dictionary<string, List<string>> ItemOrder { get; set; } = new();
    public List<string>? PinnedIds { get; set; }
    public List<string> RecentIds { get; set; } = new();
    public Dictionary<string, int> UsageCounts { get; set; } = new();
    public List<CustomLink> CustomLinks { get; set; } = new();
    public List<SavedTab> LastOpenTabs { get; set; } = new();
    public UserPreferences Preferences { get; set; } = new();
    public AuthSettings Auth { get; set; } = new();
    public AppLockConfig AppLock { get; set; } = new();
}

public sealed class WindowBoundsState
{
    [JsonPropertyName("x")]
    public int X { get; set; }

    [JsonPropertyName("y")]
    public int Y { get; set; }

    [JsonPropertyName("width")]
    public int Width { get; set; }

    [JsonPropertyName("height")]
    public int Height { get; set; }

    [JsonPropertyName("maximized")]
    public bool Maximized { get; set; }
}

public sealed class AppInfo
{
    public string Version { get; set; } = "2.0.10";
    public string ConfigPath { get; set; } = string.Empty;
    public string DataDir { get; set; } = string.Empty;
    public string Os { get; set; } = "windows";
}

public sealed class AppLockStatus
{
    public bool Enabled { get; set; }
    public bool Unlocked { get; set; }
    public bool HasPassword { get; set; }
    public long CooldownSecs { get; set; }
}

public sealed class LayoutInsets
{
    public double Left { get; set; } = 216;
    public double Top { get; set; } = 40;
    public double Right { get; set; }
    public double Bottom { get; set; }
}

public sealed class TabMetaEvent
{
    public string TabId { get; set; } = string.Empty;
    public string? Url { get; set; }
    public string? Title { get; set; }
    public bool? Loading { get; set; }
    public string? Error { get; set; }
    public bool? Evicted { get; set; }
}

public sealed class DownloadToastEvent
{
    public string Status { get; set; } = "started";
    public string FileName { get; set; } = string.Empty;
    public string? Path { get; set; }
    public string Url { get; set; } = string.Empty;
    public long? SizeBytes { get; set; }
}

public sealed class AuthStatusEvent
{
    public string Provider { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string SourceUrl { get; set; } = string.Empty;
    public string TabId { get; set; } = string.Empty;
}

public sealed class AuthSessionCheckResult
{
    public bool Ueh { get; set; }
    public bool Google { get; set; }
    public bool Microsoft { get; set; }
    public bool LiveTabChecked { get; set; }
    public string CheckedAt { get; set; } = DateTimeOffset.UtcNow.ToString("O");
}

public sealed class OpenUrlNewTabEvent
{
    public string Url { get; set; } = string.Empty;
    public string? OpenerTabId { get; set; }
}

public sealed class UpdateProgressEvent
{
    public string Stage { get; set; } = "downloading";
    public string Message { get; set; } = string.Empty;
}

public sealed class ShellPinnedModuleDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string ShortTitle { get; set; } = string.Empty;
    public string ExpandedLabel { get; set; } = string.Empty;
    public string Icon { get; set; } = "Globe";
    public bool IsActive { get; set; }
    public bool IsOpen { get; set; }
}

public sealed class ShellTabDto
{
    public string Id { get; set; } = string.Empty;
    public string ModuleId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string Icon { get; set; } = "Globe";
    public bool Loading { get; set; }
    public double Zoom { get; set; } = 0.9;
    public bool IsBrowser { get; set; }
}

public sealed class ShellActiveModuleDto
{
    public string Id { get; set; } = string.Empty;
    public string ShortTitle { get; set; } = string.Empty;
    public string LayoutHint { get; set; } = "top-nav";
    public string LayoutMode { get; set; } = "auto";
}

public sealed class ShellDownloadDto
{
    public string Id { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string? Path { get; set; }
    public string Status { get; set; } = "started";
    public long? SizeBytes { get; set; }
}

public sealed class ShellStateDto
{
    public string Route { get; set; } = "home";
    public string RouteLabel { get; set; } = "Không gian UEH";
    public string? ActiveTabId { get; set; }
    public string Theme { get; set; } = "system";
    public bool RailExpanded { get; set; } = true;
    public bool CompactRail { get; set; }
    public bool ZenMode { get; set; }
    public bool TopAutoHidden { get; set; }
    public bool AdBlockEnabled { get; set; } = true;
    public string AuthTitle { get; set; } = "Đăng nhập UEH";
    public string AuthStatusText { get; set; } = "SSO · Google · Teams";
    public bool AnySignedIn { get; set; }
    public bool NeedsLogin { get; set; }
    public bool HasUnreadDownload { get; set; }
    public List<ShellPinnedModuleDto> PinnedModules { get; set; } = new();
    public List<ShellTabDto> Tabs { get; set; } = new();
    public ShellActiveModuleDto? ActiveModule { get; set; }
    public List<ShellDownloadDto> Downloads { get; set; } = new();
}
