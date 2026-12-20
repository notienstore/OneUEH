using System.Security.Cryptography;
using System.Text;

namespace OneUEH.Core;

public sealed class AppLockService
{
    public const int Pbkdf2Iterations = 120_000;
    private const int MaxFailedAttempts = 5;
    private const int CooldownSeconds = 15;

    private readonly object _gate = new();
    private readonly string _configPath;
    private bool _unlocked;
    private int _failedCount;
    private DateTimeOffset? _cooldownUntil;

    public AppLockService(AppLockConfig initialConfig, string? configPath = null)
    {
        _configPath = configPath ?? ConfigStore.ConfigFilePath();
        var lockedAtStart = initialConfig.Enabled
                            && !string.IsNullOrEmpty(initialConfig.HashHex)
                            && !string.IsNullOrEmpty(initialConfig.SaltHex);
        _unlocked = !lockedAtStart;
    }

    public bool IsUnlocked
    {
        get
        {
            lock (_gate) return _unlocked;
        }
    }

    public void SetUnlocked(bool value)
    {
        lock (_gate) _unlocked = value;
    }

    private long RemainingCooldownSecs()
    {
        lock (_gate)
        {
            if (_cooldownUntil is null)
                return 0;
            var remaining = _cooldownUntil.Value - DateTimeOffset.UtcNow;
            if (remaining <= TimeSpan.Zero)
                return 0;
            return Math.Max(1, (long)Math.Ceiling(remaining.TotalSeconds));
        }
    }

    private long RecordFailure()
    {
        lock (_gate)
        {
            _failedCount += 1;
            if (_failedCount >= MaxFailedAttempts)
            {
                _failedCount = 0;
                _cooldownUntil = DateTimeOffset.UtcNow.AddSeconds(CooldownSeconds);
                return CooldownSeconds;
            }
            return 0;
        }
    }

    private void ClearFailures()
    {
        lock (_gate)
        {
            _failedCount = 0;
            _cooldownUntil = null;
        }
    }

    public AppLockStatus GetStatus(AppLockConfig? cfg = null)
    {
        cfg ??= ConfigStore.LoadConfigFrom(_configPath).AppLock;
        var hasPassword = !string.IsNullOrEmpty(cfg.HashHex) && !string.IsNullOrEmpty(cfg.SaltHex);
        var enabled = cfg.Enabled && hasPassword;
        var unlocked = !enabled || IsUnlocked;
        return new AppLockStatus
        {
            Enabled = enabled,
            Unlocked = unlocked,
            HasPassword = hasPassword,
            CooldownSecs = RemainingCooldownSecs(),
        };
    }

    public AppLockStatus VerifyAndUnlock(string password)
    {
        var wait = RemainingCooldownSecs();
        if (wait > 0)
            throw new InvalidOperationException($"Thử sai quá nhiều lần. Vui lòng đợi {wait} giây.");

        var cfg = ConfigStore.LoadConfigFrom(_configPath);
        if (!cfg.AppLock.Enabled || string.IsNullOrEmpty(cfg.AppLock.HashHex))
        {
            SetUnlocked(true);
            return GetStatus(cfg.AppLock);
        }

        if (VerifyPassword(password, cfg.AppLock))
        {
            ClearFailures();
            SetUnlocked(true);
            return GetStatus(cfg.AppLock);
        }

        var cooldown = RecordFailure();
        if (cooldown > 0)
            throw new InvalidOperationException($"Mật khẩu không đúng. Đã tạm khóa nhập trong {cooldown} giây.");
        throw new InvalidOperationException("Mật khẩu không đúng. Vui lòng thử lại.");
    }

    public AppLockStatus SetPassword(string? current, string newPassword)
    {
        var cfg = ConfigStore.LoadConfigFrom(_configPath);
        var hasExisting = cfg.AppLock.Enabled && !string.IsNullOrEmpty(cfg.AppLock.HashHex);
        if (hasExisting)
        {
            var wait = RemainingCooldownSecs();
            if (wait > 0)
                throw new InvalidOperationException($"Vui lòng đợi {wait} giây trước khi thử lại.");

            if (!VerifyPassword(current ?? string.Empty, cfg.AppLock))
            {
                var cooldown = RecordFailure();
                throw new InvalidOperationException(
                    cooldown > 0
                        ? $"Mật khẩu hiện tại không đúng. Đợi {cooldown} giây."
                        : "Mật khẩu hiện tại không đúng.");
            }
            ClearFailures();
        }

        var charCount = newPassword.EnumerateRunes().Count();
        if (charCount < 4)
            throw new InvalidOperationException("Mật khẩu phải có ít nhất 4 ký tự.");
        if (charCount > 128)
            throw new InvalidOperationException("Mật khẩu quá dài (tối đa 128 ký tự).");

        cfg.AppLock = CreateLockConfig(newPassword);
        var saved = ConfigStore.SaveConfigTo(_configPath, cfg);
        SetUnlocked(true);
        return GetStatus(saved.AppLock);
    }

    public AppLockStatus Disable(string current)
    {
        var cfg = ConfigStore.LoadConfigFrom(_configPath);
        if (cfg.AppLock.Enabled && !string.IsNullOrEmpty(cfg.AppLock.HashHex))
        {
            var wait = RemainingCooldownSecs();
            if (wait > 0)
                throw new InvalidOperationException($"Vui lòng đợi {wait} giây trước khi thử lại.");

            if (!VerifyPassword(current, cfg.AppLock))
            {
                var cooldown = RecordFailure();
                throw new InvalidOperationException(
                    cooldown > 0
                        ? $"Mật khẩu không đúng. Đợi {cooldown} giây."
                        : "Mật khẩu không đúng.");
            }
            ClearFailures();
        }

        cfg.AppLock = new AppLockConfig();
        var saved = ConfigStore.SaveConfigTo(_configPath, cfg);
        SetUnlocked(true);
        return GetStatus(saved.AppLock);
    }

    public static AppLockConfig CreateLockConfig(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var dk = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            salt,
            Pbkdf2Iterations,
            HashAlgorithmName.SHA256,
            32);

        return new AppLockConfig
        {
            Enabled = true,
            SaltHex = Convert.ToHexStringLower(salt),
            HashHex = Convert.ToHexStringLower(dk),
            Iterations = Pbkdf2Iterations,
        };
    }

    public static bool VerifyPassword(string password, AppLockConfig cfg)
    {
        if (cfg.Iterations <= 0)
            return false;

        var salt = FromHex(cfg.SaltHex);
        var expected = FromHex(cfg.HashHex);
        if (salt is null || expected is null || expected.Length != 32)
            return false;

        var derived = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            salt,
            cfg.Iterations,
            HashAlgorithmName.SHA256,
            32);

        return CryptographicOperations.FixedTimeEquals(derived, expected);
    }

    public static byte[] HmacSha256(byte[] key, byte[] data)
    {
        return HMACSHA256.HashData(key, data);
    }

    private static byte[]? FromHex(string hex)
    {
        if (string.IsNullOrEmpty(hex) || hex.Length % 2 != 0)
            return null;
        try
        {
            return Convert.FromHexString(hex);
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
