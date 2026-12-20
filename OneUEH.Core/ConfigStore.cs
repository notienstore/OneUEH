using System.Text.Json;
using System.Text.Json.Serialization;

namespace OneUEH.Core;

public static class ConfigStore
{
    public const int CurrentSchemaVersion = 2;

    public static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.Never,
    };

    public static string AppConfigDir()
    {
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        if (string.IsNullOrWhiteSpace(appData))
            appData = ".";
        return Path.Combine(appData, "OneUEH");
    }

    public static string AppWebViewDataDir()
    {
        var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrWhiteSpace(localAppData))
            localAppData = ".";
        return Path.Combine(localAppData, "vn.edu.oneueh.desktop", "webview2");
    }

    public static string ConfigFilePath() => Path.Combine(AppConfigDir(), "config.json");

    public static string WindowStatePath() => Path.Combine(AppConfigDir(), "window_state.json");

    public static string DefaultDownloadDir()
    {
        var userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        if (!string.IsNullOrWhiteSpace(userProfile))
        {
            var dl = Path.Combine(userProfile, "Downloads");
            if (Directory.Exists(dl))
                return dl;
            return dl;
        }
        return string.Empty;
    }

    public static AppConfig LoadConfigFrom(string path)
    {
        if (!File.Exists(path))
            return new AppConfig();

        try
        {
            var raw = File.ReadAllText(path);
            var cfg = JsonSerializer.Deserialize<AppConfig>(raw, JsonOptions);
            if (cfg is null)
            {
                BackupCorrupted(path);
                return new AppConfig();
            }

            Normalize(cfg);
            return cfg;
        }
        catch (JsonException)
        {
            BackupCorrupted(path);
            return new AppConfig();
        }
        catch
        {
            return new AppConfig();
        }
    }

    public static AppConfig SaveConfigTo(string path, AppConfig config)
    {
        var parent = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(parent))
            Directory.CreateDirectory(parent);

        Normalize(config);
        config.UpdatedAt = DateTimeOffset.UtcNow.ToString("O");

        var json = JsonSerializer.Serialize(config, JsonOptions);
        var tmp = Path.ChangeExtension(path, ".json.tmp");
        try
        {
            File.WriteAllText(tmp, json);
            File.Move(tmp, path, overwrite: true);
        }
        catch (Exception ex)
        {
            try { if (File.Exists(tmp)) File.Delete(tmp); } catch { }
            throw new IOException($"Không thể lưu cấu hình: {ex.Message}", ex);
        }

        return config;
    }

    public static AppConfig SaveConfigPreservingAppLock(AppConfig incoming, string? path = null)
    {
        var target = path ?? ConfigFilePath();
        var existing = LoadConfigFrom(target);
        incoming.AppLock = existing.AppLock ?? new AppLockConfig();
        return SaveConfigTo(target, incoming);
    }

    public static AppConfig ResetConfigPreservingAppLock(string? path = null)
    {
        var target = path ?? ConfigFilePath();
        var existing = LoadConfigFrom(target);
        var fresh = new AppConfig
        {
            AppLock = existing.AppLock ?? new AppLockConfig(),
        };
        return SaveConfigTo(target, fresh);
    }

    public static WindowBoundsState? LoadWindowState(string? path = null)
    {
        var target = path ?? WindowStatePath();
        try
        {
            if (!File.Exists(target))
                return null;
            var raw = File.ReadAllText(target);
            return JsonSerializer.Deserialize<WindowBoundsState>(raw, JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    public static void SaveWindowState(WindowBoundsState state, string? path = null)
    {
        var target = path ?? WindowStatePath();
        try
        {
            var parent = Path.GetDirectoryName(target);
            if (!string.IsNullOrEmpty(parent))
                Directory.CreateDirectory(parent);
            var json = JsonSerializer.Serialize(state, JsonOptions);
            var tmp = Path.ChangeExtension(target, ".json.tmp");
            File.WriteAllText(tmp, json);
            File.Move(tmp, target, overwrite: true);
        }
        catch
        {
            // Ignore non-fatal bounds save errors on shutdown
        }
    }

    private static void Normalize(AppConfig cfg)
    {
        cfg.CatalogOverrides ??= new Dictionary<string, CatalogItemOverride>();
        cfg.ItemOrder ??= new Dictionary<string, List<string>>();
        cfg.RecentIds ??= new List<string>();
        cfg.UsageCounts ??= new Dictionary<string, int>();
        cfg.CustomLinks ??= new List<CustomLink>();
        cfg.LastOpenTabs ??= new List<SavedTab>();
        cfg.Preferences ??= new UserPreferences();
        cfg.Auth ??= new AuthSettings();
        cfg.Auth.LastSignedInAt ??= new Dictionary<string, string>();
        cfg.AppLock ??= new AppLockConfig();

        // One-time migration from schema v1 (100% default web zoom) to schema v2 (90% default web zoom).
        // Leaves explicit custom zoom overrides (e.g. 0.8 or 1.2) and post-v2 user choices untouched.
        if (cfg.SchemaVersion < 2)
        {
            if (Math.Abs(cfg.Preferences.DefaultZoom - 1.0) < 0.001)
                cfg.Preferences.DefaultZoom = 0.9;
            foreach (var ov in cfg.CatalogOverrides.Values)
            {
                if (ov.ZoomFactor is double z && Math.Abs(z - 1.0) < 0.001)
                    ov.ZoomFactor = null;
            }
        }
        cfg.SchemaVersion = CurrentSchemaVersion;

        cfg.Preferences.MaxLiveViews = Math.Clamp(cfg.Preferences.MaxLiveViews, 2, 12);
        cfg.Preferences.DefaultZoom = Math.Clamp(cfg.Preferences.DefaultZoom, 0.7, 1.5);
        cfg.Preferences.Theme = string.IsNullOrWhiteSpace(cfg.Preferences.Theme) ? "system" : cfg.Preferences.Theme;
        cfg.Preferences.ViewMode = string.IsNullOrWhiteSpace(cfg.Preferences.ViewMode) ? "icons" : cfg.Preferences.ViewMode;
        cfg.Preferences.SortMode = string.IsNullOrWhiteSpace(cfg.Preferences.SortMode) ? "manual" : cfg.Preferences.SortMode;
        cfg.Preferences.DownloadDir ??= string.Empty;
        cfg.Auth.PreferredMethod = string.IsNullOrWhiteSpace(cfg.Auth.PreferredMethod) ? "default" : cfg.Auth.PreferredMethod;
        cfg.Auth.AccountLabel ??= string.Empty;
        cfg.AppLock.SaltHex ??= string.Empty;
        cfg.AppLock.HashHex ??= string.Empty;
        if (cfg.AppLock.Iterations <= 0)
            cfg.AppLock.Iterations = AppLockService.Pbkdf2Iterations;
    }

    private static void BackupCorrupted(string path)
    {
        try
        {
            var bak = Path.ChangeExtension(path, ".json.bak");
            File.Copy(path, bak, overwrite: true);
        }
        catch
        {
            // Ignore backup failure
        }
    }
}
