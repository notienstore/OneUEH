using System.Diagnostics;
using System.Text;

namespace OneUEH.Core;

public static class UpdateService
{
    private static readonly HttpClient Http = new()
    {
        Timeout = TimeSpan.FromMinutes(5),
    };

    public static string SanitizeVersion(string version)
    {
        var sb = new StringBuilder(version.Length);
        foreach (var c in version)
        {
            if (char.IsAsciiLetterOrDigit(c) || c == '.')
                sb.Append(c);
        }
        return sb.ToString();
    }

    public static async Task<string> DownloadInstallerAsync(
        string version,
        string downloadUrl,
        Action<UpdateProgressEvent>? onProgress = null,
        CancellationToken ct = default)
    {
        if (!UrlGuard.IsAllowedUpdateUrl(downloadUrl))
            throw new InvalidOperationException("Liên kết cập nhật không hợp lệ (chỉ cho phép HTTPS từ GitHub Releases).");

        var cleanVer = SanitizeVersion(version);
        if (string.IsNullOrEmpty(cleanVer))
            throw new InvalidOperationException("Số phiên bản cập nhật không hợp lệ.");

        onProgress?.Invoke(new UpdateProgressEvent
        {
            Stage = "downloading",
            Message = $"Đang tải OneUEH v{cleanVer}...",
        });

        var tempPath = Path.Combine(Path.GetTempPath(), $"OneUEH_{cleanVer}_x64-setup.exe");
        using var req = new HttpRequestMessage(HttpMethod.Get, downloadUrl);
        req.Headers.UserAgent.ParseAdd("OneUEH-Desktop/2.0");

        using var resp = await Http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, ct);
        if (!resp.IsSuccessStatusCode)
            throw new InvalidOperationException($"Tải bản cập nhật thất bại (HTTP {(int)resp.StatusCode}).");

        await using (var remote = await resp.Content.ReadAsStreamAsync(ct))
        await using (var local = File.Create(tempPath))
        {
            await remote.CopyToAsync(local, ct);
        }

        var len = new FileInfo(tempPath).Length;
        if (len < 100_000)
        {
            try { File.Delete(tempPath); } catch { }
            throw new InvalidOperationException("Tệp cập nhật tải về không đầy đủ.");
        }

        return tempPath;
    }

    public static void LaunchInstallerAndScheduleRelaunch(
        string installerPath,
        string currentExePath,
        string version,
        int currentPid)
    {
        var cleanVer = SanitizeVersion(version);
        var scriptPath = Path.Combine(Path.GetTempPath(), $"oneueh_update_{cleanVer}.ps1");
        var escInstaller = installerPath.Replace("'", "''");
        var escExe = currentExePath.Replace("'", "''");
        var escScript = scriptPath.Replace("'", "''");

        // Wait cleanly for current process to exit, run silent installer, then relaunch OneUEH.
        var script = $$"""
            $ErrorActionPreference = 'SilentlyContinue'
            $installer = '{{escInstaller}}'
            $exePath   = '{{escExe}}'
            $oldPid    = {{currentPid}}
            $self      = '{{escScript}}'

            for ($i = 0; $i -lt 40; $i++) {
                if (-not (Get-Process -Id $oldPid)) { break }
                Start-Sleep -Milliseconds 200
            }

            $proc = Start-Process -FilePath $installer -ArgumentList '/S' -Wait -PassThru
            if ($proc -and $proc.ExitCode -eq 0 -and (Test-Path $exePath)) {
                Start-Process -FilePath $exePath | Out-Null
            }
            Remove-Item -Path $installer -Force
            Remove-Item -Path $self -Force
            """;

        File.WriteAllText(scriptPath, script, new UTF8Encoding(encoderShouldEmitUTF8Identifier: true));

        Process.Start(new ProcessStartInfo
        {
            FileName = "powershell.exe",
            Arguments = $"-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{scriptPath}\"",
            CreateNoWindow = true,
            UseShellExecute = false,
        });
    }
}
