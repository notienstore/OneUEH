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
            Message = $"Đang tải OneUEH v{cleanVer}…",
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

    public static string BuildUpdateSplashScript(
        string installerPath,
        string currentExePath,
        string version,
        int currentPid,
        string scriptPath,
        bool isDark = false)
    {
        var cleanVer = SanitizeVersion(version);
        var escInstaller = installerPath.Replace("'", "''");
        var escExe = currentExePath.Replace("'", "''");
        var escScript = scriptPath.Replace("'", "''");
        var escVer = cleanVer.Replace("'", "''");

        // Palette synced 1:1 with UEH brand theme (globals.css / NotionLight.xaml / NotionDark.xaml).
        var bgRgb = isDark ? "21, 48, 54" : "255, 255, 255";         // #153036 | #FFFFFF
        var borderRgb = isDark ? "43, 78, 86" : "210, 221, 224";     // #2B4E56 | #D2DDE0
        var accentRgb = isDark ? "39, 166, 180" : "0, 92, 103";      // #27A6B4 | #005C67
        var goldRgb = isDark ? "242, 201, 76" : "214, 164, 41";      // #F2C94C | #D6A429
        var titleRgb = isDark ? "242, 247, 248" : "16, 42, 46";      // #F2F7F8 | #102A2E
        var subRgb = isDark ? "167, 193, 197" : "69, 98, 103";       // #A7C1C5 | #456267

        return $$"""
            Add-Type -AssemblyName System.Windows.Forms
            Add-Type -AssemblyName System.Drawing
            [System.Windows.Forms.Application]::EnableVisualStyles()

            $installer  = '{{escInstaller}}'
            $exePath    = '{{escExe}}'
            $version    = '{{escVer}}'
            $oldPid     = {{currentPid}}
            $scriptSelf = '{{escScript}}'
            $procName   = [System.IO.Path]::GetFileNameWithoutExtension($exePath)
            if (-not $procName) { $procName = 'OneUEH' }
            $appDir     = [System.IO.Path]::GetDirectoryName($exePath)
            $launchExe  = if ($appDir) {
                $canonical = Join-Path $appDir 'OneUEH.exe'
                if (Test-Path -LiteralPath $canonical) { $canonical } else { $exePath }
            } else { $exePath }

            $bgColor      = [System.Drawing.Color]::FromArgb({{bgRgb}})
            $borderColor  = [System.Drawing.Color]::FromArgb({{borderRgb}})
            $accentColor  = [System.Drawing.Color]::FromArgb({{accentRgb}})
            $goldColor    = [System.Drawing.Color]::FromArgb({{goldRgb}})
            $titleColor   = [System.Drawing.Color]::FromArgb({{titleRgb}})
            $subColor     = [System.Drawing.Color]::FromArgb({{subRgb}})

            # Load logo bytes strictly into RAM before NSIS overwrites $INSTDIR
            $logoBmp = $null
            try {
                $pngPath = if ($appDir) { Join-Path $appDir 'assets\icon.png' } else { '' }
                if ($pngPath -and (Test-Path -LiteralPath $pngPath)) {
                    $bytes = [System.IO.File]::ReadAllBytes($pngPath)
                    $ms = New-Object System.IO.MemoryStream(,$bytes)
                    $img = [System.Drawing.Image]::FromStream($ms)
                    $logoBmp = New-Object System.Drawing.Bitmap($img)
                    $img.Dispose()
                    $ms.Dispose()
                }
            } catch {}
            if (-not $logoBmp) {
                try {
                    $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($exePath)
                    if ($ico) {
                        $logoBmp = $ico.ToBitmap()
                        $ico.Dispose()
                    }
                } catch {}
            }

            $form = New-Object System.Windows.Forms.Form
            $form.Text = "Đang cập nhật OneUEH"
            $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
            $form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
            $form.ClientSize = New-Object System.Drawing.Size(420, 214)
            $form.BackColor = $bgColor
            $form.TopMost = $true
            $form.ShowInTaskbar = $true
            $form.GetType().GetProperty("DoubleBuffered", [System.Reflection.BindingFlags]"Instance,NonPublic").SetValue($form, $true, $null)

            $radius = 12
            $winPath = New-Object System.Drawing.Drawing2D.GraphicsPath
            $d = $radius * 2
            $winPath.AddArc(0, 0, $d, $d, 180, 90)
            $winPath.AddArc($form.ClientSize.Width - $d, 0, $d, $d, 270, 90)
            $winPath.AddArc($form.ClientSize.Width - $d, $form.ClientSize.Height - $d, $d, $d, 0, 90)
            $winPath.AddArc(0, $form.ClientSize.Height - $d, $d, $d, 90, 90)
            $winPath.CloseFigure()
            $form.Region = New-Object System.Drawing.Region($winPath)

            $script:phase = "wait_exit"
            $script:tick = 0
            $script:waitTicks = 0
            $script:installerProc = $null
            $script:relaunchTicks = 0
            $script:showDots = $true

            $form.Add_Paint({
                param($sender, $e)
                $g = $e.Graphics
                $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
                $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

                $accent = New-Object System.Drawing.SolidBrush($accentColor)
                $g.FillRectangle($accent, 0, 0, $sender.ClientSize.Width, 4)
                $accent.Dispose()

                # Anti-aliased squircle-clipped logo
                if ($logoBmp) {
                    $lx = 188; $ly = 22; $ls = 44; $lr = 18
                    $lp = New-Object System.Drawing.Drawing2D.GraphicsPath
                    $lp.AddArc($lx, $ly, $lr, $lr, 180, 90)
                    $lp.AddArc($lx + $ls - $lr, $ly, $lr, $lr, 270, 90)
                    $lp.AddArc($lx + $ls - $lr, $ly + $ls - $lr, $lr, $lr, 0, 90)
                    $lp.AddArc($lx, $ly + $ls - $lr, $lr, $lr, 90, 90)
                    $lp.CloseFigure()
                    $state = $g.Save()
                    $g.SetClip($lp)
                    $g.DrawImage($logoBmp, $lx, $ly, $ls, $ls)
                    $g.Restore($state)
                    $lpen = New-Object System.Drawing.Pen($borderColor, 1)
                    $g.DrawPath($lpen, $lp)
                    $lpen.Dispose()
                    $lp.Dispose()
                }

                # Smooth anti-aliased 3-dot pulsing indicator (no jagged Panel.Region)
                if ($script:showDots) {
                    $active = $script:tick % 3
                    for ($i = 0; $i -lt 3; $i++) {
                        $dc = if ($i -eq $active) { $goldColor } else { $accentColor }
                        $db = New-Object System.Drawing.SolidBrush($dc)
                        $g.FillEllipse($db, (189 + ($i * 16)), 166, 10, 10)
                        $db.Dispose()
                    }
                }

                $pen = New-Object System.Drawing.Pen($borderColor, 1)
                $bp = New-Object System.Drawing.Drawing2D.GraphicsPath
                $r2 = ($radius * 2) - 1
                $w1 = $sender.ClientSize.Width - 1
                $h1 = $sender.ClientSize.Height - 1
                $bp.AddArc(0, 0, $r2, $r2, 180, 90)
                $bp.AddArc($w1 - $r2, 0, $r2, $r2, 270, 90)
                $bp.AddArc($w1 - $r2, $h1 - $r2, $r2, $r2, 0, 90)
                $bp.AddArc(0, $h1 - $r2, $r2, $r2, 90, 90)
                $bp.CloseFigure()
                $g.DrawPath($pen, $bp)
                $bp.Dispose()
                $pen.Dispose()
            })

            $title = New-Object System.Windows.Forms.Label
            $title.Text = "Đang cập nhật OneUEH v$version"
            $title.Font = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
            $title.ForeColor = $titleColor
            $title.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
            $title.Size = New-Object System.Drawing.Size(380, 28)
            $title.Location = New-Object System.Drawing.Point(20, 76)
            $form.Controls.Add($title)

            $subtitle = New-Object System.Windows.Forms.Label
            $subtitle.Text = "Vui lòng chờ giây lát và đừng mở lại ứng dụng.`r`nOneUEH sẽ tự khởi chạy ngay khi hoàn tất."
            $subtitle.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
            $subtitle.ForeColor = $subColor
            $subtitle.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
            $subtitle.Size = New-Object System.Drawing.Size(376, 42)
            $subtitle.Location = New-Object System.Drawing.Point(22, 108)
            $form.Controls.Add($subtitle)

            $closeBtn = New-Object System.Windows.Forms.Button
            $closeBtn.Text = "Đóng"
            $closeBtn.Font = New-Object System.Drawing.Font("Segoe UI", 9, [System.Drawing.FontStyle]::Bold)
            $closeBtn.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
            $closeBtn.BackColor = $accentColor
            $closeBtn.ForeColor = [System.Drawing.Color]::White
            $closeBtn.FlatAppearance.BorderSize = 0
            $closeBtn.Size = New-Object System.Drawing.Size(96, 30)
            $closeBtn.Location = New-Object System.Drawing.Point(162, 160)
            $closeBtn.Visible = $false
            $closeBtn.Add_Click({ $form.Close() })
            $form.Controls.Add($closeBtn)

            $timer = New-Object System.Windows.Forms.Timer
            $timer.Interval = 180
            $timer.Add_Tick({
                $script:tick++
                $form.Invalidate((New-Object System.Drawing.Rectangle(184, 162, 54, 18)))

                if ($script:phase -eq "wait_exit") {
                    $script:waitTicks++
                    $oldAlive = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
                    $wvAlive = if (-not $oldAlive -and ($script:waitTicks % 3 -eq 1)) {
                        Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction SilentlyContinue |
                            Where-Object { $_.CommandLine -like '*vn.edu.oneueh.desktop*' } |
                            Select-Object -First 1
                    } else { if (-not $oldAlive) { $true } else { $null } }
                    if ((-not $oldAlive -and -not $wvAlive) -or $script:waitTicks -ge 65) {
                        try {
                            $psi = New-Object System.Diagnostics.ProcessStartInfo
                            $psi.FileName = $installer
                            $psi.Arguments = "/S"
                            $psi.UseShellExecute = $true
                            $script:installerProc = [System.Diagnostics.Process]::Start($psi)
                            if (-not $script:installerProc) {
                                throw "Không thể khởi chạy tệp cài đặt."
                            }
                            $subtitle.Text = "Đang cài đặt phiên bản mới v$version…`r`nVui lòng không mở lại ứng dụng trong lúc này."
                            $script:phase = "installing"
                        } catch {
                            $title.Text = "Không khởi chạy được bộ cài"
                            $subtitle.Text = $_.Exception.Message
                            $script:showDots = $false
                            $form.Invalidate()
                            $closeBtn.Visible = $true
                            $timer.Stop()
                        }
                    }
                } elseif ($script:phase -eq "installing") {
                    if ($script:installerProc -and $script:installerProc.HasExited) {
                        if ($script:installerProc.ExitCode -eq 0) {
                            $title.Text = "Cài đặt hoàn tất!"
                            $subtitle.Text = "Đang mở lại OneUEH v$version…"
                            $script:phase = "pre_relaunch"
                            $script:relaunchTicks = 0
                        } else {
                            $title.Text = "Cài đặt chưa hoàn tất"
                            $subtitle.Text = "Mã lỗi: $($script:installerProc.ExitCode). Vui lòng thử cập nhật lại."
                            $script:showDots = $false
                            $form.Invalidate()
                            $closeBtn.Visible = $true
                            $timer.Stop()
                        }
                    }
                } elseif ($script:phase -eq "pre_relaunch") {
                    # Wait briefly for file handles/AV and any lingering WebView2 lockfile to clear before relaunch.
                    $script:relaunchTicks++
                    $wvStill = if ($script:relaunchTicks -ge 4 -and ($script:relaunchTicks % 3 -eq 1)) {
                        Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction SilentlyContinue |
                            Where-Object { $_.CommandLine -like '*vn.edu.oneueh.desktop*' } |
                            Select-Object -First 1
                    } else { $true }
                    if (($script:relaunchTicks -ge 4 -and -not $wvStill) -or $script:relaunchTicks -ge 20) {
                        try {
                            $targetDir = [System.IO.Path]::GetDirectoryName($launchExe)
                            $canonicalExe = if ($targetDir) { Join-Path $targetDir 'OneUEH.exe' } else { $launchExe }
                            if (Test-Path -LiteralPath $canonicalExe) { $launchExe = $canonicalExe }
                            Start-Process -FilePath $launchExe -WorkingDirectory $targetDir | Out-Null
                        } catch {}
                        $script:phase = "relaunching"
                        $script:relaunchTicks = 0
                    }
                } elseif ($script:phase -eq "relaunching") {
                    $script:relaunchTicks++
                    $newProc = Get-Process -Name $procName -ErrorAction SilentlyContinue | Where-Object { $_.Id -ne $oldPid -and $_.MainWindowHandle -ne 0 }
                    if ($newProc -or $script:relaunchTicks -ge 80) {
                        $timer.Stop()
                        try { Remove-Item -LiteralPath $installer -Force -ErrorAction SilentlyContinue } catch {}
                        try { Remove-Item -LiteralPath $scriptSelf -Force -ErrorAction SilentlyContinue } catch {}
                        $form.Close()
                    }
                }
            })

            $form.Add_Shown({ $timer.Start() })
            $form.Add_FormClosed({
                $timer.Stop()
                $timer.Dispose()
                if ($logoBmp) { $logoBmp.Dispose() }
                $winPath.Dispose()
            })
            [void]$form.ShowDialog()
            """;
    }

    public static void LaunchInstallerAndScheduleRelaunch(
        string installerPath,
        string currentExePath,
        string version,
        int currentPid,
        bool isDark = false)
    {
        var cleanVer = SanitizeVersion(version);
        var scriptPath = Path.Combine(Path.GetTempPath(), $"oneueh_update_splash_{cleanVer}.ps1");
        var script = BuildUpdateSplashScript(installerPath, currentExePath, cleanVer, currentPid, scriptPath, isDark);

        File.WriteAllText(scriptPath, script, new UTF8Encoding(encoderShouldEmitUTF8Identifier: true));

        Process.Start(new ProcessStartInfo
        {
            FileName = "powershell.exe",
            Arguments = $"-NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{scriptPath}\"",
            CreateNoWindow = true,
            UseShellExecute = false,
        });
    }
}
