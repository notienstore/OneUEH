using OneUEH.Core;

namespace OneUEH.Tests;

public class UpdateServiceTests
{
    [Fact]
    public void BuildUpdateSplashScript_LightMode_ContainsUehSplashPhasesAndEscapedPaths()
    {
        var script = UpdateService.BuildUpdateSplashScript(
            installerPath: @"C:\Users\O'Brien\Temp\OneUEH_2.0.5_x64-setup.exe",
            currentExePath: @"C:\Users\O'Brien\AppData\Local\OneUEH\OneUEH.exe",
            version: "2.0.5-beta!",
            currentPid: 12345,
            scriptPath: @"C:\Users\O'Brien\Temp\oneueh_update_splash_2.0.5beta.ps1",
            isDark: false);

        Assert.Contains("System.Windows.Forms", script);
        Assert.Contains("Đang cập nhật OneUEH v$version", script);
        Assert.Contains("C:\\Users\\O''Brien\\Temp\\OneUEH_2.0.5_x64-setup.exe", script);
        Assert.Contains("2.0.5beta", script);
        Assert.DoesNotContain("2.0.5-beta!", script);
        Assert.Contains("0, 92, 103", script);    // UEH teal #005C67
        Assert.Contains("214, 164, 41", script);  // UEH gold #D6A429
        Assert.Contains("\"wait_exit\"", script);
        Assert.Contains("\"installing\"", script);
        Assert.Contains("\"pre_relaunch\"", script);
        Assert.Contains("\"relaunching\"", script);
        Assert.Contains("vn.edu.oneueh.desktop", script);
        Assert.Contains("OneUEH.exe", script);
        Assert.Contains("WorkingDirectory", script);
        Assert.Contains("Get-Process -Name $procName", script);
        Assert.Contains("Remove-Item -LiteralPath $installer", script);
        Assert.Contains("ShowDialog()", script);
    }

    [Fact]
    public void BuildUpdateSplashScript_DarkMode_UsesDarkUehPalette()
    {
        var script = UpdateService.BuildUpdateSplashScript(
            @"C:\Temp\OneUEH_2.0.5_x64-setup.exe",
            @"C:\App\OneUEH.exe",
            "2.0.5",
            999,
            @"C:\Temp\splash.ps1",
            isDark: true);

        Assert.Contains("21, 48, 54", script);    // #153036 card surface
        Assert.Contains("39, 166, 180", script);  // #27A6B4 dark teal accent
        Assert.Contains("242, 201, 76", script);  // #F2C94C dark gold accent
    }
}
