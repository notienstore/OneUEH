using OneUEH.Core;

namespace OneUEH.Tests;

public sealed class ConfigStoreTests
{
    private static string TempDir(string prefix)
    {
        var dir = Path.Combine(Path.GetTempPath(), $"{prefix}_{Guid.NewGuid():N}");
        Directory.CreateDirectory(dir);
        return dir;
    }

    [Fact]
    public void RoundtripAndAtomicSave_ClampsBounds()
    {
        var dir = TempDir("oneueh_cfg");
        try
        {
            var path = Path.Combine(dir, "config.json");
            var cfg = new AppConfig
            {
                PinnedIds = ["student", "gmail"],
            };
            cfg.Preferences.MaxLiveViews = 99;
            cfg.Preferences.DefaultZoom = 0.1;

            var saved = ConfigStore.SaveConfigTo(path, cfg);
            Assert.Equal(12, saved.Preferences.MaxLiveViews);
            Assert.Equal(0.7, saved.Preferences.DefaultZoom, 3);

            var loaded = ConfigStore.LoadConfigFrom(path);
            Assert.Equal(["student", "gmail"], loaded.PinnedIds);
            Assert.Equal(ConfigStore.CurrentSchemaVersion, loaded.SchemaVersion);

            // Verify camelCase JSON compatibility with existing Tauri config.json
            var raw = File.ReadAllText(path);
            Assert.Contains("\"schemaVersion\": 2", raw);
            Assert.Contains("\"pinnedIds\":", raw);
            Assert.Contains("\"maxLiveViews\": 12", raw);
            Assert.Contains("\"appLock\":", raw);
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }

    [Fact]
    public void RecoversFromCorruptedJsonWithBackup()
    {
        var dir = TempDir("oneueh_bak");
        try
        {
            var path = Path.Combine(dir, "config.json");
            File.WriteAllText(path, "{broken json!!!");
            var loaded = ConfigStore.LoadConfigFrom(path);
            Assert.Equal(ConfigStore.CurrentSchemaVersion, loaded.SchemaVersion);
            Assert.True(File.Exists(Path.ChangeExtension(path, ".json.bak")));
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }

    [Fact]
    public void MigratesV10ConfigMissingNewFields()
    {
        var dir = TempDir("oneueh_v10");
        try
        {
            var path = Path.Combine(dir, "config.json");
            File.WriteAllText(path, """{"schemaVersion":1,"preferences":{"theme":"dark","adaptiveLayout":true}}""");
            var loaded = ConfigStore.LoadConfigFrom(path);
            Assert.Equal("dark", loaded.Preferences.Theme);
            Assert.Equal("icons", loaded.Preferences.ViewMode);
            Assert.Equal("manual", loaded.Preferences.SortMode);
            Assert.True(loaded.Preferences.RailExpanded);
            Assert.True(loaded.Preferences.ShowCardAccentStrip);
            Assert.Empty(loaded.UsageCounts);
            Assert.Equal("default", loaded.Auth.PreferredMethod);
            Assert.True(loaded.Auth.AutoDetectBanner);
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }

    [Fact]
    public void MigratesSchemaV1DefaultZoomTo90PercentAndPreservesCustomOverrides()
    {
        var dir = TempDir("oneueh_zoom_mig");
        try
        {
            var path = Path.Combine(dir, "config.json");
            File.WriteAllText(path, """
                {
                  "schemaVersion": 1,
                  "preferences": { "defaultZoom": 1.0 },
                  "catalogOverrides": {
                    "student": { "zoomFactor": 1.0 },
                    "lms": { "zoomFactor": 1.2 }
                  }
                }
                """);
            var loaded = ConfigStore.LoadConfigFrom(path);
            Assert.Equal(2, loaded.SchemaVersion);
            Assert.Equal(0.9, loaded.Preferences.DefaultZoom, 3);
            Assert.Null(loaded.CatalogOverrides["student"].ZoomFactor);
            Assert.Equal(1.2, loaded.CatalogOverrides["lms"].ZoomFactor!.Value, 3);

            // Once on schema v2, an explicit user choice of 100% is preserved.
            loaded.Preferences.DefaultZoom = 1.0;
            loaded.CatalogOverrides["student"].ZoomFactor = 1.0;
            ConfigStore.SaveConfigTo(path, loaded);
            var reloaded = ConfigStore.LoadConfigFrom(path);
            Assert.Equal(1.0, reloaded.Preferences.DefaultZoom, 3);
            Assert.Equal(1.0, reloaded.CatalogOverrides["student"].ZoomFactor!.Value, 3);
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }

    [Fact]
    public void SaveAndResetPreserveAppLockOnDisk()
    {
        var dir = TempDir("oneueh_lock_keep");
        try
        {
            var path = Path.Combine(dir, "config.json");
            var initial = new AppConfig
            {
                AppLock = AppLockService.CreateLockConfig("ueh@2026!"),
            };
            ConfigStore.SaveConfigTo(path, initial);

            var incoming = new AppConfig { AppLock = new AppLockConfig() };
            var saved = ConfigStore.SaveConfigPreservingAppLock(incoming, path);
            Assert.True(saved.AppLock.Enabled);
            Assert.Equal(initial.AppLock.HashHex, saved.AppLock.HashHex);

            var reset = ConfigStore.ResetConfigPreservingAppLock(path);
            Assert.True(reset.AppLock.Enabled);
            Assert.Equal(initial.AppLock.HashHex, reset.AppLock.HashHex);
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }
}
