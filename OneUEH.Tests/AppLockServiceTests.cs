using System.Text;
using OneUEH.Core;

namespace OneUEH.Tests;

public sealed class AppLockServiceTests
{
    [Fact]
    public void Pbkdf2ConsistencyAndVerify()
    {
        var cfg = AppLockService.CreateLockConfig("ueh@2026!");
        Assert.True(cfg.Enabled);
        Assert.Equal(32, cfg.SaltHex.Length);
        Assert.Equal(64, cfg.HashHex.Length);
        Assert.Equal(AppLockService.Pbkdf2Iterations, cfg.Iterations);
        Assert.True(AppLockService.VerifyPassword("ueh@2026!", cfg));
        Assert.False(AppLockService.VerifyPassword("wrongpass", cfg));
        Assert.False(AppLockService.VerifyPassword("", cfg));
    }

    [Fact]
    public void HmacSha256MatchesRfc4231Vector1()
    {
        var key = Enumerable.Repeat((byte)0x0b, 20).ToArray();
        var mac = AppLockService.HmacSha256(key, Encoding.ASCII.GetBytes("Hi There"));
        Assert.Equal(
            "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7",
            Convert.ToHexStringLower(mac));
    }

    [Fact]
    public void LockStateStartsLockedWhenEnabled()
    {
        var cfg = AppLockService.CreateLockConfig("1234");
        var svc = new AppLockService(cfg);
        Assert.False(svc.IsUnlocked);
        svc.SetUnlocked(true);
        Assert.True(svc.IsUnlocked);
    }

    [Fact]
    public void VerifyCooldownTriggeredAfterFiveFailures()
    {
        var dir = Path.Combine(Path.GetTempPath(), $"oneueh_lock_{Guid.NewGuid():N}");
        Directory.CreateDirectory(dir);
        try
        {
            var path = Path.Combine(dir, "config.json");
            var cfg = new AppConfig { AppLock = AppLockService.CreateLockConfig("secret1") };
            ConfigStore.SaveConfigTo(path, cfg);
            var svc = new AppLockService(cfg.AppLock, path);

            for (var i = 0; i < 4; i++)
            {
                var ex = Assert.Throws<InvalidOperationException>(() => svc.VerifyAndUnlock("bad"));
                Assert.Contains("không đúng", ex.Message);
            }

            var coolEx = Assert.Throws<InvalidOperationException>(() => svc.VerifyAndUnlock("bad"));
            Assert.Contains("15 giây", coolEx.Message);
            Assert.True(svc.GetStatus().CooldownSecs > 0);
        }
        finally
        {
            Directory.Delete(dir, recursive: true);
        }
    }
}
